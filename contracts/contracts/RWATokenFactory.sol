// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./RWAToken.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title RWATokenFactory
 * @dev Factory contract for deploying new RWAToken instances
 *
 * This factory enables:
 * - Standardized token deployment
 * - Token registry tracking
 * - Fee collection for tokenization services
 * - Batch operations across tokens
 */
contract RWATokenFactory is Ownable {
    // =============================================================================
    // STATE VARIABLES
    // =============================================================================

    // Registry of all deployed tokens
    address[] public deployedTokens;
    mapping(address => bool) public isDeployedToken;
    mapping(string => address) public tokenByAssetId;

    // Fee configuration
    uint256 public deploymentFee;
    address public feeRecipient;

    // Default configurations
    uint256 public defaultMaxHolders = 500;
    uint256 public defaultLockupPeriod = 365 days;

    // =============================================================================
    // EVENTS
    // =============================================================================

    event TokenDeployed(
        address indexed tokenAddress,
        string name,
        string symbol,
        string assetId,
        string assetType,
        uint256 initialSupply,
        address indexed owner
    );

    event DeploymentFeeUpdated(uint256 newFee);
    event FeeRecipientUpdated(address newRecipient);
    event DefaultsUpdated(uint256 maxHolders, uint256 lockupPeriod);

    // =============================================================================
    // CONSTRUCTOR
    // =============================================================================

    /**
     * @dev Constructor
     * @param initialOwner Owner of the factory
     * @param _feeRecipient Address to receive deployment fees
     */
    constructor(address initialOwner, address _feeRecipient) Ownable(initialOwner) {
        feeRecipient = _feeRecipient != address(0) ? _feeRecipient : initialOwner;
        deploymentFee = 0; // Free initially, can be set later
    }

    // =============================================================================
    // DEPLOYMENT FUNCTIONS
    // =============================================================================

    /**
     * @dev Deploy a new RWA token
     * @param name Token name
     * @param symbol Token symbol
     * @param initialSupply Initial token supply (in wei, 18 decimals)
     * @param admin Admin address for the token
     * @param assetType Type of asset being tokenized
     * @param assetId Unique identifier for the asset
     * @return tokenAddress Address of the deployed token
     */
    function deployToken(
        string calldata name,
        string calldata symbol,
        uint256 initialSupply,
        address admin,
        string calldata assetType,
        string calldata assetId
    ) external payable returns (address tokenAddress) {
        // Check fee payment
        require(msg.value >= deploymentFee, "Insufficient deployment fee");

        // Validate inputs
        require(bytes(name).length > 0, "Name required");
        require(bytes(symbol).length >= 2 && bytes(symbol).length <= 5, "Symbol 2-5 chars");
        require(initialSupply > 0, "Supply must be positive");
        require(admin != address(0), "Invalid admin");
        require(bytes(assetId).length > 0, "Asset ID required");
        require(tokenByAssetId[assetId] == address(0), "Asset already tokenized");

        // Deploy new token
        RWAToken token = new RWAToken(
            name,
            symbol,
            initialSupply,
            admin,
            assetType,
            assetId
        );

        tokenAddress = address(token);

        // Register token
        deployedTokens.push(tokenAddress);
        isDeployedToken[tokenAddress] = true;
        tokenByAssetId[assetId] = tokenAddress;

        // Transfer fee to recipient
        if (msg.value > 0 && feeRecipient != address(0)) {
            (bool success, ) = feeRecipient.call{value: msg.value}("");
            require(success, "Fee transfer failed");
        }

        emit TokenDeployed(
            tokenAddress,
            name,
            symbol,
            assetId,
            assetType,
            initialSupply,
            admin
        );

        return tokenAddress;
    }

    /**
     * @dev Deploy token with additional configuration
     * @param params Deployment parameters struct
     * @return tokenAddress Address of the deployed token
     */
    struct DeployParams {
        string name;
        string symbol;
        uint256 initialSupply;
        address admin;
        string assetType;
        string assetId;
        uint256 maxHolders;
        address[] initialWhitelist;
        uint256 lockupEndTime;
    }

    function deployTokenAdvanced(DeployParams calldata params)
        external
        payable
        returns (address tokenAddress)
    {
        // Deploy base token
        tokenAddress = this.deployToken{value: msg.value}(
            params.name,
            params.symbol,
            params.initialSupply,
            params.admin,
            params.assetType,
            params.assetId
        );

        RWAToken token = RWAToken(tokenAddress);

        // Configure max holders if specified
        if (params.maxHolders > 0) {
            // Note: This would need the factory to have ADMIN_ROLE on the token
            // For now, this is handled by the admin after deployment
        }

        // Note: Additional configuration would require the factory to be granted
        // appropriate roles on the deployed token. This is typically done by
        // the admin calling the token's role management functions.

        return tokenAddress;
    }

    // =============================================================================
    // VIEW FUNCTIONS
    // =============================================================================

    /**
     * @dev Get total number of deployed tokens
     */
    function getDeployedTokenCount() external view returns (uint256) {
        return deployedTokens.length;
    }

    /**
     * @dev Get all deployed token addresses
     */
    function getAllDeployedTokens() external view returns (address[] memory) {
        return deployedTokens;
    }

    /**
     * @dev Get deployed tokens with pagination
     * @param offset Starting index
     * @param limit Maximum number of results
     */
    function getDeployedTokensPaginated(uint256 offset, uint256 limit)
        external
        view
        returns (address[] memory tokens)
    {
        uint256 total = deployedTokens.length;
        if (offset >= total) {
            return new address[](0);
        }

        uint256 end = offset + limit;
        if (end > total) {
            end = total;
        }

        tokens = new address[](end - offset);
        for (uint256 i = offset; i < end; i++) {
            tokens[i - offset] = deployedTokens[i];
        }

        return tokens;
    }

    /**
     * @dev Get token info for multiple tokens
     * @param tokenAddresses Array of token addresses
     */
    function getTokensInfo(address[] calldata tokenAddresses)
        external
        view
        returns (
            string[] memory names,
            string[] memory symbols,
            uint256[] memory supplies,
            string[] memory assetTypes
        )
    {
        uint256 length = tokenAddresses.length;
        names = new string[](length);
        symbols = new string[](length);
        supplies = new uint256[](length);
        assetTypes = new string[](length);

        for (uint256 i = 0; i < length; i++) {
            if (isDeployedToken[tokenAddresses[i]]) {
                RWAToken token = RWAToken(tokenAddresses[i]);
                (
                    names[i],
                    symbols[i],
                    supplies[i],
                    assetTypes[i],
                    ,  // assetId
                    ,  // valuation
                       // holders
                ) = token.getTokenInfo();
            }
        }

        return (names, symbols, supplies, assetTypes);
    }

    // =============================================================================
    // ADMIN FUNCTIONS
    // =============================================================================

    /**
     * @dev Update deployment fee
     * @param newFee New fee amount in wei
     */
    function setDeploymentFee(uint256 newFee) external onlyOwner {
        deploymentFee = newFee;
        emit DeploymentFeeUpdated(newFee);
    }

    /**
     * @dev Update fee recipient
     * @param newRecipient New fee recipient address
     */
    function setFeeRecipient(address newRecipient) external onlyOwner {
        require(newRecipient != address(0), "Invalid recipient");
        feeRecipient = newRecipient;
        emit FeeRecipientUpdated(newRecipient);
    }

    /**
     * @dev Update default configurations
     * @param maxHolders Default max holders for new tokens
     * @param lockupPeriod Default lockup period for new tokens
     */
    function setDefaults(uint256 maxHolders, uint256 lockupPeriod) external onlyOwner {
        defaultMaxHolders = maxHolders;
        defaultLockupPeriod = lockupPeriod;
        emit DefaultsUpdated(maxHolders, lockupPeriod);
    }

    /**
     * @dev Withdraw any ETH accidentally sent to the factory
     */
    function withdraw() external onlyOwner {
        uint256 balance = address(this).balance;
        require(balance > 0, "No balance to withdraw");

        (bool success, ) = owner().call{value: balance}("");
        require(success, "Withdrawal failed");
    }

    /**
     * @dev Emergency function to remove a token from registry
     * @param tokenAddress Token to remove
     */
    function removeFromRegistry(address tokenAddress) external onlyOwner {
        require(isDeployedToken[tokenAddress], "Token not in registry");

        isDeployedToken[tokenAddress] = false;

        // Note: This doesn't remove from the deployedTokens array to save gas
        // The isDeployedToken mapping is the source of truth
    }
}
