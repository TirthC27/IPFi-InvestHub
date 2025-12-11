// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";
import "./PaymentSplitter.sol";

/**
 * @title PaymentSplitterFactory
 * @dev Factory contract for creating PaymentSplitter instances
 */
contract PaymentSplitterFactory is Ownable {
    // Admin registry address
    address public adminRegistry;
    
    // NFT contract address
    address public nftContract;
    
    // Mapping from token ID to payment splitter
    mapping(uint256 => address) public splitters;
    
    // Array of all created splitters
    address[] public allSplitters;
    
    // Events
    event SplitterCreated(
        uint256 indexed tokenId,
        address indexed splitter,
        address indexed creator
    );
    
    constructor(address _adminRegistry) Ownable(msg.sender) {
        adminRegistry = _adminRegistry;
    }
    
    /**
     * @dev Set the NFT contract address
     */
    function setNFTContract(address _nftContract) external onlyOwner {
        require(_nftContract != address(0), "Invalid NFT contract");
        nftContract = _nftContract;
    }
    
    /**
     * @dev Create a new payment splitter for a token
     */
    function createSplitter(
        uint256 tokenId,
        uint256 remixShareBps,
        address[] calldata teamWallets,
        uint256[] calldata teamShares
    ) external returns (address) {
        require(splitters[tokenId] == address(0), "Splitter already exists");
        require(teamWallets.length == teamShares.length, "Length mismatch");
        
        // Create new splitter
        PaymentSplitter splitter = new PaymentSplitter(
            adminRegistry,
            nftContract,
            tokenId,
            remixShareBps
        );
        
        // Add team members
        PaymentSplitter.PayeeType[] memory types = new PaymentSplitter.PayeeType[](teamWallets.length);
        for (uint256 i = 0; i < teamWallets.length; i++) {
            types[i] = PaymentSplitter.PayeeType.TeamMember;
        }
        
        if (teamWallets.length > 0) {
            splitter.addPayees(teamWallets, teamShares, types);
        }
        
        // Transfer ownership to msg.sender
        splitter.transferOwnership(msg.sender);
        
        // Store reference
        address splitterAddress = address(splitter);
        splitters[tokenId] = splitterAddress;
        allSplitters.push(splitterAddress);
        
        emit SplitterCreated(tokenId, splitterAddress, msg.sender);
        
        return splitterAddress;
    }
    
    /**
     * @dev Get splitter for a token
     */
    function getSplitter(uint256 tokenId) external view returns (address) {
        return splitters[tokenId];
    }
    
    /**
     * @dev Get all splitters count
     */
    function getSplitterCount() external view returns (uint256) {
        return allSplitters.length;
    }
    
    /**
     * @dev Get splitters in range
     */
    function getSplittersInRange(
        uint256 start,
        uint256 end
    ) external view returns (address[] memory) {
        require(start < end, "Invalid range");
        require(end <= allSplitters.length, "End out of bounds");
        
        address[] memory result = new address[](end - start);
        for (uint256 i = start; i < end; i++) {
            result[i - start] = allSplitters[i];
        }
        
        return result;
    }
}
