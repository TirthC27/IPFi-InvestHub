// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721Enumerable.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title CrewNFT
 * @dev NFT contract for IPFi platform content - represents IP Assets
 */
contract CrewNFT is ERC721, ERC721URIStorage, ERC721Enumerable, Ownable, ReentrancyGuard {
    // Token ID counter
    uint256 private _nextTokenId;
    
    // Admin registry reference
    address public adminRegistry;
    
    // Mapping from token ID to content CID
    mapping(uint256 => string) public contentCIDs;
    
    // Mapping from token ID to license CID
    mapping(uint256 => string) public licenseCIDs;
    
    // Mapping from token ID to metadata CID
    mapping(uint256 => string) public metadataCIDs;
    
    // Mapping from token ID to Story Protocol IP Asset ID
    mapping(uint256 => bytes32) public storyIPAssetIds;
    
    // Mapping from token ID to payment splitter address
    mapping(uint256 => address) public paymentSplitters;
    
    // Mapping from token ID to fraction token address
    mapping(uint256 => address) public fractionTokens;
    
    // Mapping from token ID to creator address
    mapping(uint256 => address) public creators;
    
    // Mapping from token ID to is remix
    mapping(uint256 => bool) public isRemix;
    
    // Mapping from token ID to parent token IDs (for remixes)
    mapping(uint256 => uint256[]) public parentTokenIds;
    
    // Mapping from token ID to remix children token IDs
    mapping(uint256 => uint256[]) public remixChildren;
    
    // Team member struct
    struct TeamMember {
        address wallet;
        uint256 shareBps; // Share in basis points
    }
    
    // Mapping from token ID to team members
    mapping(uint256 => TeamMember[]) private _teamMembers;
    
    // Events
    event ContentMinted(
        uint256 indexed tokenId,
        address indexed creator,
        string contentCID,
        string licenseCID,
        string metadataCID
    );
    
    event StoryIPAssetLinked(uint256 indexed tokenId, bytes32 ipAssetId);
    event PaymentSplitterSet(uint256 indexed tokenId, address splitter);
    event FractionTokenSet(uint256 indexed tokenId, address fractionToken);
    event RemixCreated(uint256 indexed tokenId, uint256[] parentTokenIds);
    event TeamMemberAdded(uint256 indexed tokenId, address member, uint256 shareBps);
    
    constructor(
        address _adminRegistry
    ) ERC721("IPFi Crew NFT", "CREW") Ownable(msg.sender) {
        adminRegistry = _adminRegistry;
    }
    
    /**
     * @dev Mint a new content NFT
     */
    function mint(
        address to,
        string memory contentCID,
        string memory licenseCID,
        string memory metadataCID,
        string memory tokenURI_,
        TeamMember[] memory teamMembers
    ) external nonReentrant returns (uint256) {
        uint256 tokenId = _nextTokenId++;
        
        _safeMint(to, tokenId);
        _setTokenURI(tokenId, tokenURI_);
        
        contentCIDs[tokenId] = contentCID;
        licenseCIDs[tokenId] = licenseCID;
        metadataCIDs[tokenId] = metadataCID;
        creators[tokenId] = to;
        
        // Add team members
        uint256 totalShares = 0;
        for (uint256 i = 0; i < teamMembers.length; i++) {
            require(teamMembers[i].wallet != address(0), "Invalid team member");
            _teamMembers[tokenId].push(teamMembers[i]);
            totalShares += teamMembers[i].shareBps;
            emit TeamMemberAdded(tokenId, teamMembers[i].wallet, teamMembers[i].shareBps);
        }
        require(totalShares <= 10000, "Total shares exceed 100%");
        
        emit ContentMinted(tokenId, to, contentCID, licenseCID, metadataCID);
        
        return tokenId;
    }
    
    /**
     * @dev Mint a remix NFT with parent references
     */
    function mintRemix(
        address to,
        string memory contentCID,
        string memory licenseCID,
        string memory metadataCID,
        string memory tokenURI_,
        TeamMember[] memory teamMembers,
        uint256[] memory parentIds
    ) external nonReentrant returns (uint256) {
        // Verify all parent tokens exist
        for (uint256 i = 0; i < parentIds.length; i++) {
            require(_ownerOf(parentIds[i]) != address(0), "Parent token doesn't exist");
        }
        
        uint256 tokenId = _nextTokenId++;
        
        _safeMint(to, tokenId);
        _setTokenURI(tokenId, tokenURI_);
        
        contentCIDs[tokenId] = contentCID;
        licenseCIDs[tokenId] = licenseCID;
        metadataCIDs[tokenId] = metadataCID;
        creators[tokenId] = to;
        isRemix[tokenId] = true;
        parentTokenIds[tokenId] = parentIds;
        
        // Add this token to parent's remix children
        for (uint256 i = 0; i < parentIds.length; i++) {
            remixChildren[parentIds[i]].push(tokenId);
        }
        
        // Add team members
        uint256 totalShares = 0;
        for (uint256 i = 0; i < teamMembers.length; i++) {
            require(teamMembers[i].wallet != address(0), "Invalid team member");
            _teamMembers[tokenId].push(teamMembers[i]);
            totalShares += teamMembers[i].shareBps;
            emit TeamMemberAdded(tokenId, teamMembers[i].wallet, teamMembers[i].shareBps);
        }
        require(totalShares <= 10000, "Total shares exceed 100%");
        
        emit ContentMinted(tokenId, to, contentCID, licenseCID, metadataCID);
        emit RemixCreated(tokenId, parentIds);
        
        return tokenId;
    }
    
    /**
     * @dev Set Story Protocol IP Asset ID for a token
     */
    function setStoryIPAssetId(uint256 tokenId, bytes32 ipAssetId) external onlyOwner {
        require(_ownerOf(tokenId) != address(0), "Token doesn't exist");
        storyIPAssetIds[tokenId] = ipAssetId;
        emit StoryIPAssetLinked(tokenId, ipAssetId);
    }
    
    /**
     * @dev Set payment splitter address for a token
     */
    function setPaymentSplitter(uint256 tokenId, address splitter) external onlyOwner {
        require(_ownerOf(tokenId) != address(0), "Token doesn't exist");
        paymentSplitters[tokenId] = splitter;
        emit PaymentSplitterSet(tokenId, splitter);
    }
    
    /**
     * @dev Set fraction token address for a token
     */
    function setFractionToken(uint256 tokenId, address fractionToken) external onlyOwner {
        require(_ownerOf(tokenId) != address(0), "Token doesn't exist");
        fractionTokens[tokenId] = fractionToken;
        emit FractionTokenSet(tokenId, fractionToken);
    }
    
    /**
     * @dev Get team members for a token
     */
    function getTeamMembers(uint256 tokenId) external view returns (TeamMember[] memory) {
        return _teamMembers[tokenId];
    }
    
    /**
     * @dev Get parent token IDs for a remix
     */
    function getParentTokenIds(uint256 tokenId) external view returns (uint256[] memory) {
        return parentTokenIds[tokenId];
    }
    
    /**
     * @dev Get remix children for a token
     */
    function getRemixChildren(uint256 tokenId) external view returns (uint256[] memory) {
        return remixChildren[tokenId];
    }
    
    /**
     * @dev Get full token info
     */
    function getTokenInfo(uint256 tokenId) external view returns (
        address creator,
        string memory contentCID,
        string memory licenseCID,
        string memory metadataCID,
        bytes32 storyIPAssetId,
        address paymentSplitter,
        address fractionToken,
        bool isRemixToken,
        uint256[] memory parents
    ) {
        require(_ownerOf(tokenId) != address(0), "Token doesn't exist");
        
        return (
            creators[tokenId],
            contentCIDs[tokenId],
            licenseCIDs[tokenId],
            metadataCIDs[tokenId],
            storyIPAssetIds[tokenId],
            paymentSplitters[tokenId],
            fractionTokens[tokenId],
            isRemix[tokenId],
            parentTokenIds[tokenId]
        );
    }
    
    /**
     * @dev Get current token count
     */
    function totalMinted() external view returns (uint256) {
        return _nextTokenId;
    }
    
    // Required overrides
    function _update(
        address to,
        uint256 tokenId,
        address auth
    ) internal override(ERC721, ERC721Enumerable) returns (address) {
        return super._update(to, tokenId, auth);
    }
    
    function _increaseBalance(
        address account,
        uint128 value
    ) internal override(ERC721, ERC721Enumerable) {
        super._increaseBalance(account, value);
    }
    
    function tokenURI(
        uint256 tokenId
    ) public view override(ERC721, ERC721URIStorage) returns (string memory) {
        return super.tokenURI(tokenId);
    }
    
    function supportsInterface(
        bytes4 interfaceId
    ) public view override(ERC721, ERC721URIStorage, ERC721Enumerable) returns (bool) {
        return super.supportsInterface(interfaceId);
    }
}
