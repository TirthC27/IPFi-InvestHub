// SPDX-License-Identifier: MIT
pragma solidity ^0.8.23;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "./AssetToken.sol";

/**
 * @title AssetTokenFactory
 * @dev Factory for creating and managing AssetToken contracts
 * - Creates ERC20 tokens with 10,000 supply for each asset
 * - Handles investment flow: IP tokens → creator, asset tokens → investor
 */
contract AssetTokenFactory is Ownable, ReentrancyGuard {
    // Counter for asset IDs
    uint256 public nextAssetId = 1;
    
    // Mapping from asset ID to token contract
    mapping(uint256 => address) public assetTokens;
    
    // Mapping from asset name to asset ID (for uniqueness)
    mapping(string => uint256) public assetNameToId;
    mapping(uint256 => string) public assetIdToName;
    
    // Track all tokens by creator
    mapping(address => uint256[]) public creatorAssets;
    
    // Track all investments by investor
    mapping(address => uint256[]) public investorAssets;
    
    // Array of all asset tokens
    address[] public allAssetTokens;
    
    // Events
    event AssetCreated(
        uint256 indexed assetId,
        address indexed tokenAddress,
        address indexed creator,
        string assetName,
        string tokenSymbol,
        uint256 valuation
    );
    
    event InvestmentMade(
        uint256 indexed assetId,
        address indexed investor,
        uint256 ipAmount,
        uint256 tokensReceived
    );
    
    constructor() Ownable(msg.sender) {}
    
    /**
     * @dev Generate token symbol from asset name
     * Takes first 4 characters, uppercased, + "-FT" suffix
     */
    function generateSymbol(string memory assetName) public pure returns (string memory) {
        bytes memory nameBytes = bytes(assetName);
        uint256 len = nameBytes.length > 4 ? 4 : nameBytes.length;
        bytes memory symbolBytes = new bytes(len);
        
        for (uint256 i = 0; i < len; i++) {
            // Convert to uppercase if lowercase letter
            bytes1 char = nameBytes[i];
            if (char >= 0x61 && char <= 0x7A) {
                symbolBytes[i] = bytes1(uint8(char) - 32);
            } else if (char >= 0x41 && char <= 0x5A) {
                symbolBytes[i] = char;
            } else if (char >= 0x30 && char <= 0x39) {
                symbolBytes[i] = char;
            } else {
                symbolBytes[i] = "X"; // Replace special chars
            }
        }
        
        return string(abi.encodePacked(string(symbolBytes), "-FT"));
    }
    
    /**
     * @dev Create a new asset token
     * @param assetName Unique name for the asset
     * @param valuation Initial valuation in wei (IP tokens)
     * @param creator Address of the asset creator
     */
    function createAsset(
        string calldata assetName,
        uint256 valuation,
        address creator
    ) external returns (uint256 assetId, address tokenAddress) {
        require(bytes(assetName).length > 0, "Asset name required");
        require(bytes(assetName).length <= 50, "Asset name too long");
        require(assetNameToId[assetName] == 0, "Asset name already exists");
        require(valuation > 0, "Valuation must be positive");
        require(creator != address(0), "Invalid creator");
        
        assetId = nextAssetId++;
        
        // Generate token name and symbol
        string memory tokenName = string(abi.encodePacked(assetName, " Token"));
        string memory tokenSymbol = generateSymbol(assetName);
        
        // Create asset token - mints 10,000 tokens to creator
        AssetToken token = new AssetToken(
            tokenName,
            tokenSymbol,
            assetId,
            assetName,
            creator,
            valuation
        );
        
        tokenAddress = address(token);
        
        // Store mappings
        assetTokens[assetId] = tokenAddress;
        assetNameToId[assetName] = assetId;
        assetIdToName[assetId] = assetName;
        creatorAssets[creator].push(assetId);
        allAssetTokens.push(tokenAddress);
        
        emit AssetCreated(
            assetId,
            tokenAddress,
            creator,
            assetName,
            tokenSymbol,
            valuation
        );
        
        return (assetId, tokenAddress);
    }
    
    /**
     * @dev Invest in an asset - sends IP to creator, asset tokens to investor
     * @param assetId The asset ID to invest in
     */
    function invest(uint256 assetId) external payable nonReentrant returns (uint256 tokensReceived) {
        require(msg.value > 0, "Investment must be positive");
        address tokenAddress = assetTokens[assetId];
        require(tokenAddress != address(0), "Asset does not exist");
        
        AssetToken token = AssetToken(tokenAddress);
        address creator = token.creator();
        
        require(msg.sender != creator, "Creator cannot invest in own asset");
        
        // Calculate tokens to receive
        tokensReceived = token.invest(msg.sender, msg.value);
        
        // Transfer IP tokens to creator
        (bool success, ) = payable(creator).call{value: msg.value}("");
        require(success, "IP transfer to creator failed");
        
        // Track investor's assets
        bool alreadyInvested = false;
        uint256[] storage investedAssets = investorAssets[msg.sender];
        for (uint256 i = 0; i < investedAssets.length; i++) {
            if (investedAssets[i] == assetId) {
                alreadyInvested = true;
                break;
            }
        }
        if (!alreadyInvested) {
            investorAssets[msg.sender].push(assetId);
        }
        
        emit InvestmentMade(assetId, msg.sender, msg.value, tokensReceived);
        
        return tokensReceived;
    }
    
    /**
     * @dev Get all assets created by a creator
     */
    function getCreatorAssets(address creator) external view returns (uint256[] memory) {
        return creatorAssets[creator];
    }
    
    /**
     * @dev Get all assets invested in by an investor
     */
    function getInvestorAssets(address investor) external view returns (uint256[] memory) {
        return investorAssets[investor];
    }
    
    /**
     * @dev Get detailed investment info for an investor across all their assets
     */
    function getInvestorPortfolio(address investor) external view returns (
        uint256[] memory assetIds,
        address[] memory tokenAddresses,
        string[] memory assetNames,
        uint256[] memory balances,
        uint256[] memory investedAmounts,
        uint256[] memory ownershipBps
    ) {
        uint256[] storage assets = investorAssets[investor];
        uint256 count = assets.length;
        
        assetIds = new uint256[](count);
        tokenAddresses = new address[](count);
        assetNames = new string[](count);
        balances = new uint256[](count);
        investedAmounts = new uint256[](count);
        ownershipBps = new uint256[](count);
        
        for (uint256 i = 0; i < count; i++) {
            uint256 assetId = assets[i];
            address tokenAddr = assetTokens[assetId];
            AssetToken token = AssetToken(tokenAddr);
            
            assetIds[i] = assetId;
            tokenAddresses[i] = tokenAddr;
            assetNames[i] = token.assetName();
            balances[i] = token.balanceOf(investor);
            investedAmounts[i] = token.investedAmount(investor);
            ownershipBps[i] = (token.balanceOf(investor) * 10000) / token.TOTAL_SUPPLY();
        }
    }
    
    /**
     * @dev Get asset token info by ID
     */
    function getAssetInfo(uint256 assetId) external view returns (
        address tokenAddress,
        string memory assetName,
        address creator,
        uint256 totalSupply,
        uint256 valuation,
        uint256 pricePerToken,
        uint256 totalInvested,
        uint256 investorCount,
        uint256 availableForSale
    ) {
        tokenAddress = assetTokens[assetId];
        require(tokenAddress != address(0), "Asset does not exist");
        
        AssetToken token = AssetToken(tokenAddress);
        (
            ,
            assetName,
            creator,
            totalSupply,
            valuation,
            pricePerToken,
            totalInvested,
            investorCount,
            ,
            availableForSale
        ) = token.getTokenInfo();
    }
    
    /**
     * @dev Get total number of assets created
     */
    function totalAssets() external view returns (uint256) {
        return allAssetTokens.length;
    }
    
    /**
     * @dev Check if asset name is available
     */
    function isNameAvailable(string calldata name) external view returns (bool) {
        return assetNameToId[name] == 0;
    }
}
