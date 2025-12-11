// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";
import "./FractionToken.sol";

/**
 * @title FractionFactory
 * @dev Factory contract for creating FractionToken instances
 */
contract FractionFactory is Ownable {
    // NFT contract address
    address public nftContract;
    
    // Mapping from token ID to fraction token
    mapping(uint256 => address) public fractionTokens;
    
    // Array of all created fraction tokens
    address[] public allFractionTokens;
    
    // Default fraction parameters
    uint256 public defaultMaxSupply = 10000 * 1e18; // 10,000 tokens
    uint256 public defaultPricePerToken = 0.001 ether;
    
    // Events
    event FractionTokenCreated(
        uint256 indexed tokenId,
        address indexed fractionToken,
        address indexed creator,
        uint256 maxSupply,
        uint256 pricePerToken,
        uint256 fractionShareBps
    );
    
    event DefaultParametersUpdated(uint256 maxSupply, uint256 pricePerToken);
    
    constructor() Ownable(msg.sender) {}
    
    /**
     * @dev Set the NFT contract address
     */
    function setNFTContract(address _nftContract) external onlyOwner {
        require(_nftContract != address(0), "Invalid NFT contract");
        nftContract = _nftContract;
    }
    
    /**
     * @dev Update default parameters
     */
    function setDefaultParameters(
        uint256 _maxSupply,
        uint256 _pricePerToken
    ) external onlyOwner {
        defaultMaxSupply = _maxSupply;
        defaultPricePerToken = _pricePerToken;
        emit DefaultParametersUpdated(_maxSupply, _pricePerToken);
    }
    
    /**
     * @dev Create a new fraction token for a token ID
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
        
        // Use defaults if not specified
        if (maxSupply == 0) maxSupply = defaultMaxSupply;
        if (pricePerToken == 0) pricePerToken = defaultPricePerToken;
        
        // Create new fraction token
        FractionToken fractionToken = new FractionToken(
            name,
            symbol,
            tokenId,
            nftContract,
            creator,
            maxSupply,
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
            maxSupply,
            pricePerToken,
            fractionShareBps
        );
        
        return tokenAddress;
    }
    
    /**
     * @dev Create fraction token with default parameters
     */
    function createFractionTokenWithDefaults(
        uint256 tokenId,
        string calldata name,
        string calldata symbol,
        address creator,
        uint256 fractionShareBps
    ) external returns (address) {
        require(fractionTokens[tokenId] == address(0), "Fraction token already exists");
        require(creator != address(0), "Invalid creator");
        require(fractionShareBps <= 10000, "Share cannot exceed 100%");
        
        // Create new fraction token with defaults
        FractionToken fractionToken = new FractionToken(
            name,
            symbol,
            tokenId,
            nftContract,
            creator,
            defaultMaxSupply,
            defaultPricePerToken,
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
            defaultMaxSupply,
            defaultPricePerToken,
            fractionShareBps
        );
        
        return tokenAddress;
    }
    
    /**
     * @dev Get fraction token for a token ID
     */
    function getFractionToken(uint256 tokenId) external view returns (address) {
        return fractionTokens[tokenId];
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
}
