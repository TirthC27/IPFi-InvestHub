// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";

/**
 * @title FractionSale
 * @dev Handles buying fractions with native Aenaid token
 * Investors pay native tokens and receive ERC-20 fractional tokens
 */
contract FractionSale is ReentrancyGuard, Ownable {
    // Fraction token being sold
    IERC20 public fractionToken;
    
    // Asset token ID this sale is for
    uint256 public assetTokenId;
    
    // Asset name for identification
    string public assetName;
    
    // Price per token in native wei
    uint256 public pricePerTokenWei;
    
    // Seller/owner who receives funds
    address public seller;
    
    // Total tokens available for sale
    uint256 public saleSupply;
    
    // Tokens sold so far
    uint256 public tokensSold;
    
    // Total native tokens raised
    uint256 public totalRaised;
    
    // Whether sale is active
    bool public saleActive;
    
    // Funding goal in native wei
    uint256 public fundingGoalWei;
    
    // Payment splitter for distributing revenue
    address public paymentSplitter;
    
    // Investor tracking
    struct Investor {
        uint256 tokensBought;
        uint256 nativeSpent;
        uint256 purchaseCount;
    }
    mapping(address => Investor) public investors;
    address[] public investorList;
    
    // Events
    event FractionsPurchased(
        address indexed buyer,
        uint256 amountTokens,
        uint256 amountNativeWei,
        bytes32 indexed saleId
    );
    event SaleStatusChanged(bool active);
    event PriceUpdated(uint256 oldPrice, uint256 newPrice);
    event FundsWithdrawn(address indexed to, uint256 amount);
    event PaymentSplitterSet(address indexed splitter);
    
    constructor(
        address _fractionToken,
        uint256 _assetTokenId,
        string memory _assetName,
        uint256 _pricePerTokenWei,
        address _seller,
        uint256 _saleSupply,
        uint256 _fundingGoalWei
    ) Ownable(msg.sender) {
        require(_fractionToken != address(0), "Invalid fraction token");
        require(_seller != address(0), "Invalid seller");
        require(_pricePerTokenWei > 0, "Price must be positive");
        require(_saleSupply > 0, "Sale supply must be positive");
        
        fractionToken = IERC20(_fractionToken);
        assetTokenId = _assetTokenId;
        assetName = _assetName;
        pricePerTokenWei = _pricePerTokenWei;
        seller = _seller;
        saleSupply = _saleSupply;
        fundingGoalWei = _fundingGoalWei;
        saleActive = true;
    }
    
    /**
     * @dev Buy fraction tokens with native Aenaid token
     * @param amountTokens Number of tokens to buy
     */
    function buy(uint256 amountTokens) external payable nonReentrant {
        require(saleActive, "Sale not active");
        require(amountTokens > 0, "Amount must be positive");
        require(tokensSold + amountTokens <= saleSupply, "Exceeds sale supply");
        
        uint256 requiredValue = pricePerTokenWei * amountTokens;
        require(msg.value >= requiredValue, "Insufficient payment");
        
        // Track investor
        if (investors[msg.sender].tokensBought == 0) {
            investorList.push(msg.sender);
        }
        investors[msg.sender].tokensBought += amountTokens;
        investors[msg.sender].nativeSpent += requiredValue;
        investors[msg.sender].purchaseCount++;
        
        // Update totals
        tokensSold += amountTokens;
        totalRaised += requiredValue;
        
        // Transfer tokens to buyer
        require(
            fractionToken.transfer(msg.sender, amountTokens),
            "Token transfer failed"
        );
        
        // Refund excess payment
        if (msg.value > requiredValue) {
            (bool refundSuccess, ) = msg.sender.call{value: msg.value - requiredValue}("");
            require(refundSuccess, "Refund failed");
        }
        
        // Generate unique sale ID from tx hash components
        bytes32 saleId = keccak256(abi.encodePacked(
            block.timestamp,
            msg.sender,
            amountTokens,
            tokensSold
        ));
        
        emit FractionsPurchased(msg.sender, amountTokens, requiredValue, saleId);
    }
    
    /**
     * @dev Buy tokens - simplified interface for frontend
     */
    function buyTokens(uint256 amountTokens) external payable {
        this.buy{value: msg.value}(amountTokens);
    }
    
    /**
     * @dev Set payment splitter for revenue routing
     */
    function setPaymentSplitter(address _splitter) external onlyOwner {
        require(_splitter != address(0), "Invalid splitter");
        paymentSplitter = _splitter;
        emit PaymentSplitterSet(_splitter);
    }
    
    /**
     * @dev Toggle sale status
     */
    function setSaleActive(bool _active) external onlyOwner {
        saleActive = _active;
        emit SaleStatusChanged(_active);
    }
    
    /**
     * @dev Update price per token
     */
    function setPrice(uint256 _newPrice) external onlyOwner {
        require(_newPrice > 0, "Price must be positive");
        uint256 oldPrice = pricePerTokenWei;
        pricePerTokenWei = _newPrice;
        emit PriceUpdated(oldPrice, _newPrice);
    }
    
    /**
     * @dev Withdraw funds to seller or payment splitter
     */
    function withdrawFunds() external nonReentrant {
        require(msg.sender == seller || msg.sender == owner(), "Not authorized");
        
        uint256 balance = address(this).balance;
        require(balance > 0, "No funds to withdraw");
        
        address recipient = paymentSplitter != address(0) ? paymentSplitter : seller;
        
        (bool success, ) = recipient.call{value: balance}("");
        require(success, "Transfer failed");
        
        emit FundsWithdrawn(recipient, balance);
    }
    
    /**
     * @dev Get sale info
     */
    function getSaleInfo() external view returns (
        address _fractionToken,
        uint256 _assetTokenId,
        string memory _assetName,
        uint256 _pricePerTokenWei,
        address _seller,
        uint256 _saleSupply,
        uint256 _tokensSold,
        uint256 _totalRaised,
        bool _saleActive,
        uint256 _fundingGoalWei,
        uint256 _remainingTokens
    ) {
        return (
            address(fractionToken),
            assetTokenId,
            assetName,
            pricePerTokenWei,
            seller,
            saleSupply,
            tokensSold,
            totalRaised,
            saleActive,
            fundingGoalWei,
            saleSupply - tokensSold
        );
    }
    
    /**
     * @dev Get investor count
     */
    function getInvestorCount() external view returns (uint256) {
        return investorList.length;
    }
    
    /**
     * @dev Get investor details
     */
    function getInvestorDetails(address investor) external view returns (
        uint256 tokensBought,
        uint256 nativeSpent,
        uint256 purchaseCount
    ) {
        Investor memory inv = investors[investor];
        return (inv.tokensBought, inv.nativeSpent, inv.purchaseCount);
    }
    
    /**
     * @dev Get all investors (paginated)
     */
    function getInvestors(uint256 start, uint256 count) external view returns (
        address[] memory addresses,
        uint256[] memory tokensBought,
        uint256[] memory nativeSpent
    ) {
        uint256 end = start + count;
        if (end > investorList.length) {
            end = investorList.length;
        }
        
        uint256 length = end - start;
        addresses = new address[](length);
        tokensBought = new uint256[](length);
        nativeSpent = new uint256[](length);
        
        for (uint256 i = 0; i < length; i++) {
            address investor = investorList[start + i];
            addresses[i] = investor;
            tokensBought[i] = investors[investor].tokensBought;
            nativeSpent[i] = investors[investor].nativeSpent;
        }
        
        return (addresses, tokensBought, nativeSpent);
    }
    
    /**
     * @dev Calculate required payment for token amount
     */
    function calculatePayment(uint256 amountTokens) external view returns (uint256) {
        return pricePerTokenWei * amountTokens;
    }
    
    /**
     * @dev Check if funding goal reached
     */
    function isFundingGoalReached() external view returns (bool) {
        return totalRaised >= fundingGoalWei;
    }
    
    /**
     * @dev Get funding progress percentage (in basis points)
     */
    function getFundingProgressBps() external view returns (uint256) {
        if (fundingGoalWei == 0) return 10000;
        return (totalRaised * 10000) / fundingGoalWei;
    }
    
    // Receive native tokens
    receive() external payable {
        emit FundsWithdrawn(address(this), msg.value);
    }
}
