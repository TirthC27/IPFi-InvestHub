// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";
import "./FractionToken.sol";
import "./FractionSale.sol";

/**
 * @title FractionFactory
 * @dev Factory contract for creating FractionToken and FractionSale instances
 * Each asset gets a unique ERC-20 token with 1,000,000 total supply
 */
contract FractionFactory is Ownable {
    // NFT contract address
    address public nftContract;
    
    // Mapping from asset token ID to fraction token
    mapping(uint256 => address) public fractionTokens;
    
    // Mapping from asset token ID to fraction sale contract
    mapping(uint256 => address) public fractionSales;
    
    // Mapping to track unique asset names
    mapping(string => bool) public assetNameExists;
    mapping(string => uint256) public assetNameToTokenId;
    
    // Array of all created fraction tokens
    address[] public allFractionTokens;
    
    // Array of all created fraction sales
    address[] public allFractionSales;
    
    // Fixed total supply for all fraction tokens
    uint256 public constant TOTAL_SUPPLY = 1_000_000;
    
    // Events
    event FractionCreated(
        uint256 indexed assetTokenId,
        address indexed fractionToken,
        uint256 totalSupply,
        uint16 fractionBpsToSell
    );
    
    event FractionSaleCreated(
        uint256 indexed assetTokenId,
        address indexed fractionToken,
        address indexed fractionSale,
        uint256 saleSupply,
        uint256 pricePerTokenWei
    );
    
    event FractionTokenCreated(
        uint256 indexed tokenId,
        address indexed fractionToken,
        address indexed creator,
        uint256 maxSupply,
        uint256 pricePerToken,
        uint256 fractionShareBps
    );
    
    constructor() Ownable(msg.sender) {}
    
    /**
     * @dev Set the NFT contract address
     */
    function setNFTContract(address _nftContract) external onlyOwner {
        require(_nftContract != address(0), "Invalid NFT contract");
        nftContract = _nftContract;
    }
    
    /**
     * @dev Create a new fraction token and sale for an asset
     * @param assetTokenId The NFT token ID
     * @param assetName Unique name for the asset (used for token naming)
     * @param fractionBpsToSell Percentage to sell in basis points (max 10000)
     * @param pricePerTokenWei Price per fraction token in native wei
     * @param fundingGoalWei Total funding goal in native wei
     * @param creator Address of the asset creator/owner
     */
    function createFraction(
        uint256 assetTokenId,
        string calldata assetName,
        uint16 fractionBpsToSell,
        uint256 pricePerTokenWei,
        uint256 fundingGoalWei,
        address creator
    ) external returns (address fractionToken, address fractionSale) {
        require(fractionTokens[assetTokenId] == address(0), "Fraction already exists");
        require(bytes(assetName).length > 0, "Asset name required");
        require(!assetNameExists[assetName], "Asset name already exists");
        require(fractionBpsToSell > 0 && fractionBpsToSell <= 10000, "Invalid fraction percentage");
        require(pricePerTokenWei > 0, "Price must be positive");
        require(creator != address(0), "Invalid creator");
        
        // Mark asset name as used
        assetNameExists[assetName] = true;
        assetNameToTokenId[assetName] = assetTokenId;
        
        // Generate token name and symbol from asset name
        string memory tokenName = string(abi.encodePacked(assetName, " Fractions"));
        string memory tokenSymbol = string(abi.encodePacked("IPF", _uint2str(assetTokenId)));
        
        // Create fraction token - mints TOTAL_SUPPLY to creator
        FractionToken token = new FractionToken(
            tokenName,
            tokenSymbol,
            assetTokenId,
            assetName,
            nftContract,
            creator,
            pricePerTokenWei,
            fractionBpsToSell
        );
        
        fractionToken = address(token);
        fractionTokens[assetTokenId] = fractionToken;
        allFractionTokens.push(fractionToken);
        
        // Calculate sale supply based on fraction percentage
        uint256 saleSupply = (TOTAL_SUPPLY * fractionBpsToSell) / 10000;
        
        // Create fraction sale contract
        FractionSale sale = new FractionSale(
            fractionToken,
            assetTokenId,
            assetName,
            pricePerTokenWei,
            creator,
            saleSupply,
            fundingGoalWei
        );
        
        fractionSale = address(sale);
        fractionSales[assetTokenId] = fractionSale;
        allFractionSales.push(fractionSale);
        
        // Transfer ownership to creator
        token.transferOwnership(creator);
        sale.transferOwnership(creator);
        
        emit FractionCreated(assetTokenId, fractionToken, TOTAL_SUPPLY, fractionBpsToSell);
        emit FractionSaleCreated(assetTokenId, fractionToken, fractionSale, saleSupply, pricePerTokenWei);
        
        return (fractionToken, fractionSale);
    }
    
    /**
     * @dev Legacy function for backward compatibility
     */
    function createFractionToken(
        uint256 tokenId,
        string calldata name,
        string calldata symbol,
        address creator,
        uint256 maxSupply,
        uint256 pricePerToken,
        uint256 fractionShareBps
    ) external returns (address) {
        require(fractionTokens[tokenId] == address(0), "Fraction token already exists");
        require(creator != address(0), "Invalid creator");
        require(fractionShareBps <= 10000, "Share cannot exceed 100%");
        
        string memory assetName = name;
        
        // Create new fraction token with new constructor
        FractionToken fractionToken = new FractionToken(
            name,
            symbol,
            tokenId,
            assetName,
            nftContract,
            creator,
            pricePerToken,
            fractionShareBps
        );
        
        // Transfer ownership to creator
        fractionToken.transferOwnership(creator);
        
        // Store reference
        address tokenAddress = address(fractionToken);
        fractionTokens[tokenId] = tokenAddress;
        allFractionTokens.push(tokenAddress);
        
        emit FractionTokenCreated(
            tokenId,
            tokenAddress,
            creator,
            TOTAL_SUPPLY,
            pricePerToken,
            fractionShareBps
        );
        
        return tokenAddress;
    }
    
    /**
     * @dev Get fraction token for an asset token ID
     */
    function getFractionToken(uint256 assetTokenId) external view returns (address) {
        return fractionTokens[assetTokenId];
    }
    
    /**
     * @dev Get fraction sale contract for an asset token ID
     */
    function getFractionSale(uint256 assetTokenId) external view returns (address) {
        return fractionSales[assetTokenId];
    }
    
    /**
     * @dev Check if asset name is already used
     */
    function isAssetNameTaken(string calldata assetName) external view returns (bool) {
        return assetNameExists[assetName];
    }
    
    /**
     * @dev Get token ID for an asset name
     */
    function getTokenIdByAssetName(string calldata assetName) external view returns (uint256) {
        require(assetNameExists[assetName], "Asset name not found");
        return assetNameToTokenId[assetName];
    }
    
    /**
     * @dev Get all fraction tokens count
     */
    function getFractionTokenCount() external view returns (uint256) {
        return allFractionTokens.length;
    }
    
    /**
     * @dev Get fraction tokens in range
     */
    function getFractionTokensInRange(
        uint256 start,
        uint256 end
    ) external view returns (address[] memory) {
        require(start < end, "Invalid range");
        require(end <= allFractionTokens.length, "End out of bounds");
        
        address[] memory result = new address[](end - start);
        for (uint256 i = start; i < end; i++) {
            result[i - start] = allFractionTokens[i];
        }
        
        return result;
    }
    
    /**
     * @dev Check if a token ID has a fraction token
     */
    function hasFractionToken(uint256 tokenId) external view returns (bool) {
        return fractionTokens[tokenId] != address(0);
    }
    
    /**
     * @dev Helper function to convert uint to string
     */
    function _uint2str(uint256 _i) internal pure returns (string memory) {
        if (_i == 0) {
            return "0";
        }
        uint256 j = _i;
        uint256 length;
        while (j != 0) {
            length++;
            j /= 10;
        }
        bytes memory bstr = new bytes(length);
        uint256 k = length;
        while (_i != 0) {
            k = k - 1;
            uint8 temp = (48 + uint8(_i - _i / 10 * 10));
            bytes1 b1 = bytes1(temp);
            bstr[k] = b1;
            _i /= 10;
        }
        return string(bstr);
    }
}
