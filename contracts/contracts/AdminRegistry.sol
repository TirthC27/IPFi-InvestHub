// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title AdminRegistry
 * @dev Central registry for platform administration, fee management, and access control
 */
contract AdminRegistry is Ownable, ReentrancyGuard {
    // Platform fee in basis points (250 = 2.5%)
    uint256 public platformFeeBps;
    
    // Platform fee recipient address
    address public platformFeeRecipient;
    
    // Mapping of authorized operators
    mapping(address => bool) public authorizedOperators;
    
    // Mapping of registered contracts
    mapping(address => bool) public registeredContracts;
    
    // Story Protocol contract addresses
    address public storyIPAssetRegistry;
    address public storyLicenseModule;
    address public storyRoyaltyModule;
    
    // Events
    event PlatformFeeUpdated(uint256 oldFee, uint256 newFee);
    event FeeRecipientUpdated(address oldRecipient, address newRecipient);
    event OperatorAuthorized(address indexed operator, bool authorized);
    event ContractRegistered(address indexed contractAddress, bool registered);
    event StoryContractsUpdated(address ipRegistry, address licenseModule, address royaltyModule);
    event FeesCollected(address indexed from, uint256 amount);
    
    constructor(
        address _platformFeeRecipient,
        uint256 _platformFeeBps
    ) Ownable(msg.sender) {
        require(_platformFeeRecipient != address(0), "Invalid fee recipient");
        require(_platformFeeBps <= 1000, "Fee too high"); // Max 10%
        
        platformFeeRecipient = _platformFeeRecipient;
        platformFeeBps = _platformFeeBps;
    }
    
    /**
     * @dev Set the platform fee in basis points
     */
    function setPlatformFee(uint256 _feeBps) external onlyOwner {
        require(_feeBps <= 1000, "Fee too high"); // Max 10%
        uint256 oldFee = platformFeeBps;
        platformFeeBps = _feeBps;
        emit PlatformFeeUpdated(oldFee, _feeBps);
    }
    
    /**
     * @dev Set the platform fee recipient address
     */
    function setFeeRecipient(address _recipient) external onlyOwner {
        require(_recipient != address(0), "Invalid recipient");
        address oldRecipient = platformFeeRecipient;
        platformFeeRecipient = _recipient;
        emit FeeRecipientUpdated(oldRecipient, _recipient);
    }
    
    /**
     * @dev Authorize or revoke an operator
     */
    function setOperator(address _operator, bool _authorized) external onlyOwner {
        authorizedOperators[_operator] = _authorized;
        emit OperatorAuthorized(_operator, _authorized);
    }
    
    /**
     * @dev Register or unregister a platform contract
     */
    function setRegisteredContract(address _contract, bool _registered) external onlyOwner {
        registeredContracts[_contract] = _registered;
        emit ContractRegistered(_contract, _registered);
    }
    
    /**
     * @dev Set Story Protocol contract addresses
     */
    function setStoryContracts(
        address _ipRegistry,
        address _licenseModule,
        address _royaltyModule
    ) external onlyOwner {
        storyIPAssetRegistry = _ipRegistry;
        storyLicenseModule = _licenseModule;
        storyRoyaltyModule = _royaltyModule;
        emit StoryContractsUpdated(_ipRegistry, _licenseModule, _royaltyModule);
    }
    
    /**
     * @dev Calculate platform fee for a given amount
     */
    function calculatePlatformFee(uint256 _amount) external view returns (uint256) {
        return (_amount * platformFeeBps) / 10000;
    }
    
    /**
     * @dev Check if an address is an authorized operator
     */
    function isAuthorizedOperator(address _operator) external view returns (bool) {
        return authorizedOperators[_operator] || _operator == owner();
    }
    
    /**
     * @dev Check if a contract is registered
     */
    function isRegisteredContract(address _contract) external view returns (bool) {
        return registeredContracts[_contract];
    }
    
    /**
     * @dev Receive platform fees
     */
    receive() external payable {
        emit FeesCollected(msg.sender, msg.value);
    }
    
    /**
     * @dev Withdraw collected fees to fee recipient
     */
    function withdrawFees() external nonReentrant {
        uint256 balance = address(this).balance;
        require(balance > 0, "No fees to withdraw");
        
        (bool success, ) = platformFeeRecipient.call{value: balance}("");
        require(success, "Transfer failed");
    }
    
    /**
     * @dev Batch authorize multiple operators
     */
    function batchSetOperators(
        address[] calldata _operators,
        bool[] calldata _authorized
    ) external onlyOwner {
        require(_operators.length == _authorized.length, "Length mismatch");
        
        for (uint256 i = 0; i < _operators.length; i++) {
            authorizedOperators[_operators[i]] = _authorized[i];
            emit OperatorAuthorized(_operators[i], _authorized[i]);
        }
    }
}
