// SPDX-License-Identifier: MIT
pragma solidity ^0.8.23;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title AssetToken
 * @dev Simple ERC20 token representing fractional ownership in an IP asset
 * - Fixed supply of 10,000 tokens per asset
 * - All tokens minted to creator on deployment
 * - Creator sells tokens to investors in exchange for IP (native) tokens
 */
contract AssetToken is ERC20, Ownable, ReentrancyGuard {
    // Fixed supply for all asset tokens
    uint256 public constant TOTAL_SUPPLY = 10_000 * 10**18; // 10,000 tokens with 18 decimals
    
    // Asset information
    uint256 public immutable assetTokenId;
    string public assetName;
    address public immutable creator;
    
    // Valuation in wei (IP tokens) - used to calculate token price
    uint256 public assetValuation;
    
    // Price per token in wei = assetValuation / 10000
    uint256 public pricePerToken;
    
    // Investment tracking
    uint256 public totalInvested;
    uint256 public investorCount;
    
    // Track all investors
    address[] public investors;
    mapping(address => bool) public isInvestor;
    mapping(address => uint256) public investedAmount;
    
    // Investment events
    event Investment(
        address indexed investor,
        uint256 ipAmount,
        uint256 tokensReceived,
        uint256 timestamp
    );
    event ValuationUpdated(uint256 oldValuation, uint256 newValuation);
    event TokensTransferred(address indexed from, address indexed to, uint256 amount);
    
    constructor(
        string memory _name,
        string memory _symbol,
        uint256 _assetTokenId,
        string memory _assetName,
        address _creator,
        uint256 _assetValuation
    ) ERC20(_name, _symbol) Ownable(_creator) {
        require(_creator != address(0), "Invalid creator");
        require(bytes(_assetName).length > 0, "Asset name required");
        require(_assetValuation > 0, "Valuation must be positive");
        
        assetTokenId = _assetTokenId;
        assetName = _assetName;
        creator = _creator;
        assetValuation = _assetValuation;
        pricePerToken = _assetValuation / 10000; // Price for 1 token (without decimals consideration)
        
        // Mint all 10,000 tokens to creator
        _mint(_creator, TOTAL_SUPPLY);
    }
    
    /**
     * @dev Update asset valuation (only owner/creator can do this)
     */
    function setValuation(uint256 _newValuation) external onlyOwner {
        require(_newValuation > 0, "Valuation must be positive");
        uint256 oldValuation = assetValuation;
        assetValuation = _newValuation;
        pricePerToken = _newValuation / 10000;
        emit ValuationUpdated(oldValuation, _newValuation);
    }
    
    /**
     * @dev Invest IP tokens to receive asset tokens
     * Called by AssetTokenFactory when investor sends IP
     * @param investor Address of the investor
     * @param ipAmount Amount of IP tokens invested (in wei)
     */
    function invest(address investor, uint256 ipAmount) external nonReentrant returns (uint256 tokensToTransfer) {
        require(investor != address(0), "Invalid investor");
        require(ipAmount > 0, "Investment must be positive");
        
        // Calculate tokens to transfer: (ipAmount / assetValuation) * totalSupply
        // Using basis points for precision: tokensToTransfer = ipAmount * 10000 / assetValuation * (TOTAL_SUPPLY / 10000)
        // Simplified: tokensToTransfer = ipAmount * TOTAL_SUPPLY / assetValuation
        tokensToTransfer = (ipAmount * TOTAL_SUPPLY) / assetValuation;
        
        require(tokensToTransfer > 0, "Investment too small");
        require(balanceOf(creator) >= tokensToTransfer, "Not enough tokens available");
        
        // Transfer tokens from creator to investor
        _transfer(creator, investor, tokensToTransfer);
        
        // Track investment
        if (!isInvestor[investor]) {
            isInvestor[investor] = true;
            investors.push(investor);
            investorCount++;
        }
        investedAmount[investor] += ipAmount;
        totalInvested += ipAmount;
        
        emit Investment(investor, ipAmount, tokensToTransfer, block.timestamp);
        
        return tokensToTransfer;
    }
    
    /**
     * @dev Get ownership percentage for an address (in basis points, 10000 = 100%)
     */
    function getOwnershipBps(address holder) external view returns (uint256) {
        return (balanceOf(holder) * 10000) / TOTAL_SUPPLY;
    }
    
    /**
     * @dev Get ownership percentage for an address (as percentage with 2 decimals)
     */
    function getOwnershipPercent(address holder) external view returns (uint256) {
        return (balanceOf(holder) * 10000) / TOTAL_SUPPLY; // Returns 5000 for 50%
    }
    
    /**
     * @dev Get all investors
     */
    function getAllInvestors() external view returns (address[] memory) {
        return investors;
    }
    
    /**
     * @dev Get investor info
     */
    function getInvestorInfo(address investor) external view returns (
        uint256 balance,
        uint256 invested,
        uint256 ownershipBps
    ) {
        balance = balanceOf(investor);
        invested = investedAmount[investor];
        ownershipBps = (balance * 10000) / TOTAL_SUPPLY;
    }
    
    /**
     * @dev Get token info
     */
    function getTokenInfo() external view returns (
        uint256 _assetTokenId,
        string memory _assetName,
        address _creator,
        uint256 _totalSupply,
        uint256 _assetValuation,
        uint256 _pricePerToken,
        uint256 _totalInvested,
        uint256 _investorCount,
        uint256 _creatorBalance,
        uint256 _availableForSale
    ) {
        _assetTokenId = assetTokenId;
        _assetName = assetName;
        _creator = creator;
        _totalSupply = TOTAL_SUPPLY;
        _assetValuation = assetValuation;
        _pricePerToken = pricePerToken;
        _totalInvested = totalInvested;
        _investorCount = investorCount;
        _creatorBalance = balanceOf(creator);
        _availableForSale = balanceOf(creator);
    }
}
