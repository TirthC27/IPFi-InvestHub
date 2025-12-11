// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

interface ICrewNFT {
    function getParentTokenIds(uint256 tokenId) external view returns (uint256[] memory);
    function isRemix(uint256 tokenId) external view returns (bool);
    function paymentSplitters(uint256 tokenId) external view returns (address);
    function creators(uint256 tokenId) external view returns (address);
}

interface IPaymentSplitter {
    function addPayee(address wallet, uint256 shareBps, uint8 payeeType) external;
}

/**
 * @title RemixLinker
 * @dev Manages remix relationships and revenue routing between parent and derivative IPs
 */
contract RemixLinker is Ownable, ReentrancyGuard {
    // NFT contract reference
    ICrewNFT public crewNFT;
    
    // Remix relationship struct
    struct RemixRelation {
        uint256 childTokenId;
        uint256 parentTokenId;
        uint256 parentShareBps; // Share that goes to parent
        bool active;
        uint256 timestamp;
    }
    
    // Mapping from child token ID to parent relationships
    mapping(uint256 => RemixRelation[]) public childToParents;
    
    // Mapping from parent token ID to children
    mapping(uint256 => uint256[]) public parentToChildren;
    
    // Mapping from token ID pair to relationship exists
    mapping(uint256 => mapping(uint256 => bool)) public relationshipExists;
    
    // Total remix count
    uint256 public totalRemixes;
    
    // Default parent share in basis points
    uint256 public defaultParentShareBps = 1500; // 15%
    
    // Story Protocol IP Asset mappings
    mapping(uint256 => bytes32) public tokenToIPAsset;
    mapping(bytes32 => uint256) public ipAssetToToken;
    
    // Events
    event RemixRegistered(
        uint256 indexed childTokenId,
        uint256 indexed parentTokenId,
        uint256 parentShareBps,
        address indexed creator
    );
    
    event RemixRelationDeactivated(uint256 indexed childTokenId, uint256 indexed parentTokenId);
    event DefaultShareUpdated(uint256 oldShare, uint256 newShare);
    event IPAssetLinked(uint256 indexed tokenId, bytes32 ipAssetId);
    event RevenueRouted(uint256 indexed fromTokenId, uint256 indexed toTokenId, uint256 amount);
    
    constructor(address _crewNFT) Ownable(msg.sender) {
        crewNFT = ICrewNFT(_crewNFT);
    }
    
    /**
     * @dev Update NFT contract reference
     */
    function setCrewNFT(address _crewNFT) external onlyOwner {
        require(_crewNFT != address(0), "Invalid address");
        crewNFT = ICrewNFT(_crewNFT);
    }
    
    /**
     * @dev Set default parent share
     */
    function setDefaultParentShare(uint256 _shareBps) external onlyOwner {
        require(_shareBps <= 5000, "Share too high"); // Max 50%
        uint256 oldShare = defaultParentShareBps;
        defaultParentShareBps = _shareBps;
        emit DefaultShareUpdated(oldShare, _shareBps);
    }
    
    /**
     * @dev Register a remix relationship
     */
    function registerRemix(
        uint256 childTokenId,
        uint256 parentTokenId,
        uint256 parentShareBps
    ) external {
        require(!relationshipExists[childTokenId][parentTokenId], "Relationship exists");
        require(childTokenId != parentTokenId, "Cannot remix self");
        require(parentShareBps <= 5000, "Share too high"); // Max 50%
        
        // Use default if not specified
        if (parentShareBps == 0) {
            parentShareBps = defaultParentShareBps;
        }
        
        // Create relationship
        RemixRelation memory relation = RemixRelation({
            childTokenId: childTokenId,
            parentTokenId: parentTokenId,
            parentShareBps: parentShareBps,
            active: true,
            timestamp: block.timestamp
        });
        
        childToParents[childTokenId].push(relation);
        parentToChildren[parentTokenId].push(childTokenId);
        relationshipExists[childTokenId][parentTokenId] = true;
        totalRemixes++;
        
        emit RemixRegistered(childTokenId, parentTokenId, parentShareBps, msg.sender);
    }
    
    /**
     * @dev Register multiple remix relationships at once
     */
    function registerRemixBatch(
        uint256 childTokenId,
        uint256[] calldata parentTokenIds,
        uint256[] calldata parentSharesBps
    ) external {
        require(parentTokenIds.length == parentSharesBps.length, "Length mismatch");
        
        for (uint256 i = 0; i < parentTokenIds.length; i++) {
            if (!relationshipExists[childTokenId][parentTokenIds[i]] && childTokenId != parentTokenIds[i]) {
                uint256 shareBps = parentSharesBps[i] == 0 ? defaultParentShareBps : parentSharesBps[i];
                require(shareBps <= 5000, "Share too high");
                
                RemixRelation memory relation = RemixRelation({
                    childTokenId: childTokenId,
                    parentTokenId: parentTokenIds[i],
                    parentShareBps: shareBps,
                    active: true,
                    timestamp: block.timestamp
                });
                
                childToParents[childTokenId].push(relation);
                parentToChildren[parentTokenIds[i]].push(childTokenId);
                relationshipExists[childTokenId][parentTokenIds[i]] = true;
                totalRemixes++;
                
                emit RemixRegistered(childTokenId, parentTokenIds[i], shareBps, msg.sender);
            }
        }
    }
    
    /**
     * @dev Deactivate a remix relationship (only owner)
     */
    function deactivateRelation(uint256 childTokenId, uint256 parentTokenId) external onlyOwner {
        require(relationshipExists[childTokenId][parentTokenId], "Relationship doesn't exist");
        
        RemixRelation[] storage relations = childToParents[childTokenId];
        for (uint256 i = 0; i < relations.length; i++) {
            if (relations[i].parentTokenId == parentTokenId) {
                relations[i].active = false;
                emit RemixRelationDeactivated(childTokenId, parentTokenId);
                break;
            }
        }
    }
    
    /**
     * @dev Link a token to a Story Protocol IP Asset
     */
    function linkIPAsset(uint256 tokenId, bytes32 ipAssetId) external onlyOwner {
        tokenToIPAsset[tokenId] = ipAssetId;
        ipAssetToToken[ipAssetId] = tokenId;
        emit IPAssetLinked(tokenId, ipAssetId);
    }
    
    /**
     * @dev Route revenue to parent IPs
     */
    function routeRevenue(uint256 childTokenId) external payable nonReentrant {
        require(msg.value > 0, "No value sent");
        
        RemixRelation[] storage relations = childToParents[childTokenId];
        require(relations.length > 0, "No parent relationships");
        
        uint256 totalDistributed = 0;
        
        for (uint256 i = 0; i < relations.length; i++) {
            if (relations[i].active) {
                uint256 parentShare = (msg.value * relations[i].parentShareBps) / 10000;
                
                address parentSplitter = crewNFT.paymentSplitters(relations[i].parentTokenId);
                
                if (parentSplitter != address(0) && parentShare > 0) {
                    (bool success, ) = parentSplitter.call{value: parentShare}("");
                    if (success) {
                        totalDistributed += parentShare;
                        emit RevenueRouted(childTokenId, relations[i].parentTokenId, parentShare);
                    }
                }
            }
        }
        
        // Return any undistributed amount
        if (msg.value > totalDistributed) {
            (bool refundSuccess, ) = msg.sender.call{value: msg.value - totalDistributed}("");
            require(refundSuccess, "Refund failed");
        }
    }
    
    /**
     * @dev Get parent relationships for a child token
     */
    function getParentRelations(uint256 childTokenId) external view returns (RemixRelation[] memory) {
        return childToParents[childTokenId];
    }
    
    /**
     * @dev Get children for a parent token
     */
    function getChildren(uint256 parentTokenId) external view returns (uint256[] memory) {
        return parentToChildren[parentTokenId];
    }
    
    /**
     * @dev Get active parent count for a child
     */
    function getActiveParentCount(uint256 childTokenId) external view returns (uint256) {
        RemixRelation[] storage relations = childToParents[childTokenId];
        uint256 count = 0;
        for (uint256 i = 0; i < relations.length; i++) {
            if (relations[i].active) {
                count++;
            }
        }
        return count;
    }
    
    /**
     * @dev Calculate total parent share for a child token
     */
    function getTotalParentShare(uint256 childTokenId) external view returns (uint256) {
        RemixRelation[] storage relations = childToParents[childTokenId];
        uint256 totalShare = 0;
        for (uint256 i = 0; i < relations.length; i++) {
            if (relations[i].active) {
                totalShare += relations[i].parentShareBps;
            }
        }
        return totalShare;
    }
    
    /**
     * @dev Check if token is a remix
     */
    function isTokenRemix(uint256 tokenId) external view returns (bool) {
        return childToParents[tokenId].length > 0;
    }
    
    /**
     * @dev Get IP Asset for a token
     */
    function getIPAsset(uint256 tokenId) external view returns (bytes32) {
        return tokenToIPAsset[tokenId];
    }
    
    /**
     * @dev Get token for an IP Asset
     */
    function getTokenForIPAsset(bytes32 ipAssetId) external view returns (uint256) {
        return ipAssetToToken[ipAssetId];
    }
    
    /**
     * @dev Get full remix tree for a token (up to depth)
     */
    function getRemixTree(uint256 tokenId, uint256 maxDepth) external view returns (
        uint256[] memory ancestors,
        uint256[] memory descendants
    ) {
        // Get ancestors (parents, grandparents, etc.)
        uint256[] memory tempAncestors = new uint256[](100);
        uint256 ancestorCount = 0;
        
        uint256[] memory currentLevel = new uint256[](1);
        currentLevel[0] = tokenId;
        
        for (uint256 depth = 0; depth < maxDepth && currentLevel.length > 0; depth++) {
            uint256[] memory nextLevel = new uint256[](100);
            uint256 nextCount = 0;
            
            for (uint256 i = 0; i < currentLevel.length; i++) {
                RemixRelation[] storage relations = childToParents[currentLevel[i]];
                for (uint256 j = 0; j < relations.length; j++) {
                    if (relations[j].active && ancestorCount < 100) {
                        tempAncestors[ancestorCount++] = relations[j].parentTokenId;
                        if (nextCount < 100) {
                            nextLevel[nextCount++] = relations[j].parentTokenId;
                        }
                    }
                }
            }
            
            // Resize current level for next iteration
            currentLevel = new uint256[](nextCount);
            for (uint256 i = 0; i < nextCount; i++) {
                currentLevel[i] = nextLevel[i];
            }
        }
        
        // Get descendants (children, grandchildren, etc.)
        uint256[] memory tempDescendants = new uint256[](100);
        uint256 descendantCount = 0;
        
        currentLevel = new uint256[](1);
        currentLevel[0] = tokenId;
        
        for (uint256 depth = 0; depth < maxDepth && currentLevel.length > 0; depth++) {
            uint256[] memory nextLevel = new uint256[](100);
            uint256 nextCount = 0;
            
            for (uint256 i = 0; i < currentLevel.length; i++) {
                uint256[] storage children = parentToChildren[currentLevel[i]];
                for (uint256 j = 0; j < children.length; j++) {
                    if (descendantCount < 100) {
                        tempDescendants[descendantCount++] = children[j];
                        if (nextCount < 100) {
                            nextLevel[nextCount++] = children[j];
                        }
                    }
                }
            }
            
            currentLevel = new uint256[](nextCount);
            for (uint256 i = 0; i < nextCount; i++) {
                currentLevel[i] = nextLevel[i];
            }
        }
        
        // Create properly sized return arrays
        ancestors = new uint256[](ancestorCount);
        for (uint256 i = 0; i < ancestorCount; i++) {
            ancestors[i] = tempAncestors[i];
        }
        
        descendants = new uint256[](descendantCount);
        for (uint256 i = 0; i < descendantCount; i++) {
            descendants[i] = tempDescendants[i];
        }
        
        return (ancestors, descendants);
    }
}
