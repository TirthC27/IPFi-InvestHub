// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

interface IAdminRegistry {
    function platformFeeBps() external view returns (uint256);
    function platformFeeRecipient() external view returns (address);
    function calculatePlatformFee(uint256 amount) external view returns (uint256);
}

/**
 * @title PaymentSplitter
 * @dev Splits incoming payments among team members, remix parents, and investors
 */
contract PaymentSplitter is ReentrancyGuard, Ownable {
    // Admin registry reference
    IAdminRegistry public adminRegistry;
    
    // Token ID this splitter is associated with
    uint256 public tokenId;
    
    // NFT contract address
    address public nftContract;
    
    // Payee struct
    struct Payee {
        address wallet;
        uint256 shareBps; // Share in basis points
        PayeeType payeeType;
    }
    
    // Payee types
    enum PayeeType {
        TeamMember,
        RemixParent,
        Investor
    }
    
    // Array of all payees
    Payee[] public payees;
    
    // Total shares allocated (excluding platform fee)
    uint256 public totalSharesBps;
    
    // Mapping from address to pending withdrawal
    mapping(address => uint256) public pendingWithdrawals;
    
    // Total revenue received
    uint256 public totalRevenue;
    
    // Total distributed
    uint256 public totalDistributed;
    
    // Remix share in basis points (from parent's license)
    uint256 public remixShareBps;
    
    // Events
    event PaymentReceived(address indexed from, uint256 amount);
    event PaymentDistributed(address indexed to, uint256 amount, PayeeType payeeType);
    event PayeeAdded(address indexed wallet, uint256 shareBps, PayeeType payeeType);
    event PayeeShareUpdated(address indexed wallet, uint256 oldShare, uint256 newShare);
    event WithdrawalClaimed(address indexed wallet, uint256 amount);
    event RevenueReceived(uint256 indexed tokenId, address indexed from, uint256 amount);
    event PaymentReleased(uint256 indexed tokenId, address indexed recipient, uint256 amount);
    
    constructor(
        address _adminRegistry,
        address _nftContract,
        uint256 _tokenId,
        uint256 _remixShareBps
    ) Ownable(msg.sender) {
        adminRegistry = IAdminRegistry(_adminRegistry);
        nftContract = _nftContract;
        tokenId = _tokenId;
        remixShareBps = _remixShareBps;
    }
    
    /**
     * @dev Add a payee to the splitter
     */
    function addPayee(
        address wallet,
        uint256 shareBps,
        PayeeType payeeType
    ) external onlyOwner {
        require(wallet != address(0), "Invalid wallet");
        require(shareBps > 0, "Share must be positive");
        require(totalSharesBps + shareBps <= 10000, "Total shares exceed 100%");
        
        payees.push(Payee({
            wallet: wallet,
            shareBps: shareBps,
            payeeType: payeeType
        }));
        
        totalSharesBps += shareBps;
        emit PayeeAdded(wallet, shareBps, payeeType);
    }
    
    /**
     * @dev Add multiple payees at once
     */
    function addPayees(
        address[] calldata wallets,
        uint256[] calldata sharesBps,
        PayeeType[] calldata payeeTypes
    ) external onlyOwner {
        require(
            wallets.length == sharesBps.length && sharesBps.length == payeeTypes.length,
            "Length mismatch"
        );
        
        uint256 newTotalShares = totalSharesBps;
        for (uint256 i = 0; i < wallets.length; i++) {
            require(wallets[i] != address(0), "Invalid wallet");
            require(sharesBps[i] > 0, "Share must be positive");
            newTotalShares += sharesBps[i];
        }
        require(newTotalShares <= 10000, "Total shares exceed 100%");
        
        for (uint256 i = 0; i < wallets.length; i++) {
            payees.push(Payee({
                wallet: wallets[i],
                shareBps: sharesBps[i],
                payeeType: payeeTypes[i]
            }));
            emit PayeeAdded(wallets[i], sharesBps[i], payeeTypes[i]);
        }
        
        totalSharesBps = newTotalShares;
    }
    
    /**
     * @dev Update a payee's share
     */
    function updatePayeeShare(uint256 index, uint256 newShareBps) external onlyOwner {
        require(index < payees.length, "Invalid index");
        
        uint256 oldShare = payees[index].shareBps;
        uint256 newTotal = totalSharesBps - oldShare + newShareBps;
        require(newTotal <= 10000, "Total shares exceed 100%");
        
        totalSharesBps = newTotal;
        payees[index].shareBps = newShareBps;
        
        emit PayeeShareUpdated(payees[index].wallet, oldShare, newShareBps);
    }
    
    /**
     * @dev Distribute received payment to all payees
     */
    function distribute() external nonReentrant {
        uint256 balance = address(this).balance;
        require(balance > 0, "No balance to distribute");
        
        // Calculate and send platform fee
        uint256 platformFee = adminRegistry.calculatePlatformFee(balance);
        address platformRecipient = adminRegistry.platformFeeRecipient();
        
        if (platformFee > 0 && platformRecipient != address(0)) {
            (bool feeSuccess, ) = platformRecipient.call{value: platformFee}("");
            require(feeSuccess, "Platform fee transfer failed");
            emit PaymentDistributed(platformRecipient, platformFee, PayeeType.TeamMember);
        }
        
        uint256 distributableAmount = balance - platformFee;
        
        // Distribute to payees based on their shares
        for (uint256 i = 0; i < payees.length; i++) {
            uint256 payeeAmount = (distributableAmount * payees[i].shareBps) / totalSharesBps;
            if (payeeAmount > 0) {
                pendingWithdrawals[payees[i].wallet] += payeeAmount;
                emit PaymentDistributed(payees[i].wallet, payeeAmount, payees[i].payeeType);
            }
        }
        
        totalDistributed += distributableAmount;
    }
    
    /**
     * @dev Claim pending withdrawal
     */
    function claim() external nonReentrant {
        uint256 amount = pendingWithdrawals[msg.sender];
        require(amount > 0, "No pending withdrawal");
        
        pendingWithdrawals[msg.sender] = 0;
        
        (bool success, ) = msg.sender.call{value: amount}("");
        require(success, "Transfer failed");
        
        emit WithdrawalClaimed(msg.sender, amount);
        emit PaymentReleased(tokenId, msg.sender, amount);
    }
    
    /**
     * @dev Release payment to specific payee (pull model)
     */
    function release(address payee) external nonReentrant {
        uint256 amount = pendingWithdrawals[payee];
        require(amount > 0, "No pending withdrawal for payee");
        
        pendingWithdrawals[payee] = 0;
        
        (bool success, ) = payee.call{value: amount}("");
        require(success, "Transfer failed");
        
        emit WithdrawalClaimed(payee, amount);
        emit PaymentReleased(tokenId, payee, amount);
    }
    
    /**
     * @dev Get all payees
     */
    function getPayees() external view returns (Payee[] memory) {
        return payees;
    }
    
    /**
     * @dev Get payee count
     */
    function getPayeeCount() external view returns (uint256) {
        return payees.length;
    }
    
    /**
     * @dev Get pending withdrawal for an address
     */
    function getPendingWithdrawal(address wallet) external view returns (uint256) {
        return pendingWithdrawals[wallet];
    }
    
    /**
     * @dev Get payees by type
     */
    function getPayeesByType(PayeeType payeeType) external view returns (Payee[] memory) {
        // First, count matching payees
        uint256 count = 0;
        for (uint256 i = 0; i < payees.length; i++) {
            if (payees[i].payeeType == payeeType) {
                count++;
            }
        }
        
        // Create result array
        Payee[] memory result = new Payee[](count);
        uint256 index = 0;
        for (uint256 i = 0; i < payees.length; i++) {
            if (payees[i].payeeType == payeeType) {
                result[index] = payees[i];
                index++;
            }
        }
        
        return result;
    }
    
    /**
     * @dev Receive payments
     */
    receive() external payable {
        totalRevenue += msg.value;
        emit PaymentReceived(msg.sender, msg.value);
        emit RevenueReceived(tokenId, msg.sender, msg.value);
    }
    
    /**
     * @dev Fallback function
     */
    fallback() external payable {
        totalRevenue += msg.value;
        emit PaymentReceived(msg.sender, msg.value);
        emit RevenueReceived(tokenId, msg.sender, msg.value);
    }
}
