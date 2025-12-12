// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Burnable.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Permit.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title FractionToken
 * @dev ERC20 token representing fractional ownership in an IP asset
 * Total supply is fixed at 1,000,000 tokens per asset for granularity
 * 1 token = 0.0001% of the fractional share
 * Includes EIP-2612 permit for gasless approvals
 */
contract FractionToken is ERC20, ERC20Burnable, ERC20Permit, Ownable, ReentrancyGuard {
    // Asset Token ID of the associated NFT
    uint256 public assetTokenId;
    
    // Asset name for identification
    string public assetName;
    
    // NFT contract address
    address public nftContract;
    
    // Payment splitter address
    address public paymentSplitter;
    
    // Total supply - fixed at 1,000,000 for all assets
    uint256 public constant TOTAL_SUPPLY = 1_000_000;
    
    // Price per token in wei
    uint256 public pricePerToken;
    
    // Whether sales are active
    bool public salesActive;
    
    // Creator address (receives proceeds from initial sale)
    address public creator;
    
    // Percentage of IP revenue owned by fraction holders (in basis points)
    uint256 public fractionShareBps;
    
    // Total raised from sales
    uint256 public totalRaised;
    
    // Mapping of dividend claims
    mapping(address => uint256) public lastClaimedDividendIndex;
    
    // Cumulative dividends per token (scaled by 1e18)
    uint256 public cumulativeDividendsPerToken;
    
    // Events
    event TokensPurchased(address indexed buyer, uint256 amount, uint256 cost);
    event TokensSold(address indexed seller, uint256 amount, uint256 proceeds);
    event SalesStatusChanged(bool active);
    event PriceUpdated(uint256 oldPrice, uint256 newPrice);
    event DividendReceived(uint256 amount);
    event DividendClaimed(address indexed holder, uint256 amount);
    event CreatorWithdrawal(address indexed creator, uint256 amount);
    event RevenueReceived(uint256 indexed assetTokenId, address indexed from, uint256 amount);
    event ClaimReleased(uint256 indexed assetTokenId, address indexed holder, uint256 amount);
    
    constructor(
        string memory name,
        string memory symbol,
        uint256 _assetTokenId,
        string memory _assetName,
        address _nftContract,
        address _creator,
        uint256 _pricePerToken,
        uint256 _fractionShareBps
    ) ERC20(name, symbol) ERC20Permit(name) Ownable(msg.sender) {
        require(_creator != address(0), "Invalid creator");
        require(bytes(_assetName).length > 0, "Asset name required");
        require(_fractionShareBps <= 10000, "Share cannot exceed 100%");
        
        assetTokenId = _assetTokenId;
        assetName = _assetName;
        nftContract = _nftContract;
        creator = _creator;
        pricePerToken = _pricePerToken;
        fractionShareBps = _fractionShareBps;
        
        // Mint total supply to creator (will be transferred to FractionSale)
        _mint(_creator, TOTAL_SUPPLY);
    }
    
    /**
     * @dev Set the payment splitter address
     */
    function setPaymentSplitter(address _paymentSplitter) external onlyOwner {
        require(_paymentSplitter != address(0), "Invalid splitter");
        paymentSplitter = _paymentSplitter;
    }
    
    /**
     * @dev Toggle sales active status
     */
    function setSalesActive(bool _active) external onlyOwner {
        salesActive = _active;
        emit SalesStatusChanged(_active);
    }
    
    /**
     * @dev Update token price
     */
    function setPrice(uint256 _newPrice) external onlyOwner {
        uint256 oldPrice = pricePerToken;
        pricePerToken = _newPrice;
        emit PriceUpdated(oldPrice, _newPrice);
    }
    
    /**
     * @dev Buy fraction tokens - DEPRECATED: Use FractionSale contract instead
     */
    function buyTokens(uint256 amount) external payable nonReentrant {
        require(salesActive, "Sales not active");
        require(amount > 0, "Amount must be positive");
        
        uint256 cost = amount * pricePerToken;
        require(msg.value >= cost, "Insufficient payment");
        
        // Transfer tokens from creator to buyer
        require(balanceOf(creator) >= amount, "Insufficient creator balance");
        _transfer(creator, msg.sender, amount);
        totalRaised += cost;
        
        // Refund excess
        if (msg.value > cost) {
            (bool refundSuccess, ) = msg.sender.call{value: msg.value - cost}("");
            require(refundSuccess, "Refund failed");
        }
        
        emit TokensPurchased(msg.sender, amount, cost);
    }
    
    /**
     * @dev Receive dividends/revenue from payment splitter
     */
    function receiveDividend() external payable {
        require(msg.value > 0, "No dividend sent");
        require(totalSupply() > 0, "No tokens exist");
        
        cumulativeDividendsPerToken += (msg.value * 1e18) / totalSupply();
        emit DividendReceived(msg.value);
        emit RevenueReceived(assetTokenId, msg.sender, msg.value);
    }
    
    /**
     * @dev Claim accumulated dividends
     */
    function claimDividend() external nonReentrant {
        uint256 balance = balanceOf(msg.sender);
        require(balance > 0, "No tokens held");
        
        uint256 owed = (balance * (cumulativeDividendsPerToken - lastClaimedDividendIndex[msg.sender])) / 1e18;
        require(owed > 0, "No dividends to claim");
        
        lastClaimedDividendIndex[msg.sender] = cumulativeDividendsPerToken;
        
        (bool success, ) = msg.sender.call{value: owed}("");
        require(success, "Transfer failed");
        
        emit DividendClaimed(msg.sender, owed);
        emit ClaimReleased(assetTokenId, msg.sender, owed);
    }
    
    /**
     * @dev Get claimable dividends for an address
     */
    function getClaimableDividend(address holder) external view returns (uint256) {
        uint256 balance = balanceOf(holder);
        if (balance == 0) return 0;
        
        return (balance * (cumulativeDividendsPerToken - lastClaimedDividendIndex[holder])) / 1e18;
    }
    
    /**
     * @dev Creator withdraws raised funds
     */
    function creatorWithdraw() external nonReentrant {
        require(msg.sender == creator, "Not creator");
        
        uint256 balance = totalRaised;
        require(balance > 0, "No funds to withdraw");
        
        totalRaised = 0;
        
        (bool success, ) = creator.call{value: balance}("");
        require(success, "Transfer failed");
        
        emit CreatorWithdrawal(creator, balance);
    }
    
    /**
     * @dev Get token info
     */
    function getTokenInfo() external view returns (
        uint256 _assetTokenId,
        string memory _assetName,
        address _nftContract,
        address _creator,
        uint256 _totalSupply,
        uint256 _pricePerToken,
        uint256 _fractionShareBps,
        bool _salesActive,
        uint256 _totalRaised
    ) {
        return (
            assetTokenId,
            assetName,
            nftContract,
            creator,
            TOTAL_SUPPLY,
            pricePerToken,
            fractionShareBps,
            salesActive,
            totalRaised
        );
    }
    
    /**
     * @dev Get asset info for external reference
     */
    function getAssetInfo() external view returns (
        uint256 _assetTokenId,
        string memory _assetName
    ) {
        return (assetTokenId, assetName);
    }
    
    /**
     * @dev Override transfer to update dividend tracking
     */
    function _update(
        address from,
        address to,
        uint256 value
    ) internal override {
        // Settle dividends for sender before transfer
        if (from != address(0) && balanceOf(from) > 0) {
            uint256 fromOwed = (balanceOf(from) * (cumulativeDividendsPerToken - lastClaimedDividendIndex[from])) / 1e18;
            if (fromOwed > 0) {
                lastClaimedDividendIndex[from] = cumulativeDividendsPerToken;
                (bool success, ) = from.call{value: fromOwed}("");
                if (success) {
                    emit DividendClaimed(from, fromOwed);
                }
            }
        }
        
        // Update recipient's dividend index
        if (to != address(0)) {
            lastClaimedDividendIndex[to] = cumulativeDividendsPerToken;
        }
        
        super._update(from, to, value);
    }
    
    /**
     * @dev Receive ether
     */
    receive() external payable {
        if (totalSupply() > 0) {
            cumulativeDividendsPerToken += (msg.value * 1e18) / totalSupply();
            emit DividendReceived(msg.value);
        }
    }
}
