// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Burnable.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Pausable.sol";
import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title RWAToken
 * @dev ERC-1400 inspired Security Token for Real-World Asset Tokenization
 *
 * Features:
 * - Role-based access control (admin, controller, issuer)
 * - Transfer restrictions with whitelist
 * - Document management for legal/compliance docs
 * - Partition support for different token classes
 * - Forced transfers for regulatory compliance
 * - Lockup periods
 * - Pausable in case of emergency
 */
contract RWAToken is ERC20, ERC20Burnable, ERC20Pausable, AccessControl, ReentrancyGuard {
    // =============================================================================
    // ROLES
    // =============================================================================
    bytes32 public constant CONTROLLER_ROLE = keccak256("CONTROLLER_ROLE");
    bytes32 public constant ISSUER_ROLE = keccak256("ISSUER_ROLE");
    bytes32 public constant COMPLIANCE_ROLE = keccak256("COMPLIANCE_ROLE");

    // =============================================================================
    // STATE VARIABLES
    // =============================================================================

    // Token metadata
    string public assetType;
    string public assetId;
    uint256 public valuationAmount;
    uint256 public valuationDate;

    // Transfer restrictions
    mapping(address => bool) public whitelist;
    mapping(address => uint256) public lockupEndTime;
    bool public transfersEnabled;
    uint256 public maxHolders;
    uint256 public currentHolders;

    // Documents (ERC-1643 inspired)
    struct Document {
        string uri;
        bytes32 documentHash;
        uint256 timestamp;
    }
    mapping(bytes32 => Document) public documents;
    bytes32[] public documentNames;

    // Partitions (simplified ERC-1400)
    bytes32 public constant DEFAULT_PARTITION = keccak256("DEFAULT");
    mapping(bytes32 => mapping(address => uint256)) public partitionBalances;
    bytes32[] public partitions;

    // Compliance
    mapping(address => bool) public isAccreditedInvestor;
    mapping(address => string) public investorJurisdiction;

    // =============================================================================
    // EVENTS
    // =============================================================================

    event Issued(address indexed operator, address indexed to, uint256 value, bytes data);
    event Redeemed(address indexed operator, address indexed from, uint256 value, bytes data);
    event DocumentUpdated(bytes32 indexed name, string uri, bytes32 documentHash);
    event DocumentRemoved(bytes32 indexed name);
    event WhitelistUpdated(address indexed account, bool status);
    event LockupSet(address indexed account, uint256 endTime);
    event TransfersEnabled(bool enabled);
    event ControllerTransfer(
        address indexed controller,
        address indexed from,
        address indexed to,
        uint256 value,
        bytes data,
        bytes operatorData
    );
    event ControllerRedemption(
        address indexed controller,
        address indexed from,
        uint256 value,
        bytes data,
        bytes operatorData
    );
    event AccreditationUpdated(address indexed account, bool status);

    // =============================================================================
    // CONSTRUCTOR
    // =============================================================================

    /**
     * @dev Constructor
     * @param name_ Token name
     * @param symbol_ Token symbol
     * @param initialSupply_ Initial token supply (in wei)
     * @param admin_ Admin address that will receive tokens and admin role
     * @param assetType_ Type of asset (real_estate, art, commodity, receivable)
     * @param assetId_ Unique identifier for the underlying asset
     */
    constructor(
        string memory name_,
        string memory symbol_,
        uint256 initialSupply_,
        address admin_,
        string memory assetType_,
        string memory assetId_
    ) ERC20(name_, symbol_) {
        require(admin_ != address(0), "Invalid admin address");
        require(initialSupply_ > 0, "Initial supply must be positive");

        // Set up roles
        _grantRole(DEFAULT_ADMIN_ROLE, admin_);
        _grantRole(CONTROLLER_ROLE, admin_);
        _grantRole(ISSUER_ROLE, admin_);
        _grantRole(COMPLIANCE_ROLE, admin_);

        // Set asset metadata
        assetType = assetType_;
        assetId = assetId_;

        // Initialize partitions
        partitions.push(DEFAULT_PARTITION);

        // Mint initial supply to admin
        _mint(admin_, initialSupply_);
        partitionBalances[DEFAULT_PARTITION][admin_] = initialSupply_;

        // Whitelist admin
        whitelist[admin_] = true;
        currentHolders = 1;

        // Enable transfers by default
        transfersEnabled = true;

        // Set reasonable max holders (can be changed)
        maxHolders = 500;

        emit Issued(admin_, admin_, initialSupply_, "");
    }

    // =============================================================================
    // ERC-1400 ISSUANCE FUNCTIONS
    // =============================================================================

    /**
     * @dev Issue new tokens to an address
     * @param tokenHolder Address to receive tokens
     * @param value Amount of tokens to issue
     * @param data Additional data
     */
    function issue(
        address tokenHolder,
        uint256 value,
        bytes calldata data
    ) external onlyRole(ISSUER_ROLE) nonReentrant {
        require(tokenHolder != address(0), "Invalid token holder");
        require(value > 0, "Value must be positive");
        require(whitelist[tokenHolder], "Recipient not whitelisted");

        // Track new holder
        if (balanceOf(tokenHolder) == 0) {
            require(currentHolders < maxHolders, "Max holders reached");
            currentHolders++;
        }

        _mint(tokenHolder, value);
        partitionBalances[DEFAULT_PARTITION][tokenHolder] += value;

        emit Issued(msg.sender, tokenHolder, value, data);
    }

    /**
     * @dev Redeem (burn) tokens
     * @param value Amount of tokens to redeem
     * @param data Additional data
     */
    function redeem(uint256 value, bytes calldata data) external nonReentrant {
        require(value > 0, "Value must be positive");
        require(balanceOf(msg.sender) >= value, "Insufficient balance");
        require(block.timestamp >= lockupEndTime[msg.sender], "Tokens locked");

        // Track holder removal
        if (balanceOf(msg.sender) == value) {
            currentHolders--;
        }

        _burn(msg.sender, value);
        partitionBalances[DEFAULT_PARTITION][msg.sender] -= value;

        emit Redeemed(msg.sender, msg.sender, value, data);
    }

    // =============================================================================
    // DOCUMENT MANAGEMENT (ERC-1643)
    // =============================================================================

    /**
     * @dev Set a document
     * @param name Document name (bytes32)
     * @param uri Document URI (IPFS, HTTPS, etc.)
     * @param documentHash Hash of the document content
     */
    function setDocument(
        bytes32 name,
        string calldata uri,
        bytes32 documentHash
    ) external onlyRole(CONTROLLER_ROLE) {
        require(bytes(uri).length > 0, "URI required");

        // Add to document names if new
        if (bytes(documents[name].uri).length == 0) {
            documentNames.push(name);
        }

        documents[name] = Document({
            uri: uri,
            documentHash: documentHash,
            timestamp: block.timestamp
        });

        emit DocumentUpdated(name, uri, documentHash);
    }

    /**
     * @dev Remove a document
     * @param name Document name to remove
     */
    function removeDocument(bytes32 name) external onlyRole(CONTROLLER_ROLE) {
        require(bytes(documents[name].uri).length > 0, "Document not found");

        delete documents[name];

        // Remove from documentNames array
        for (uint256 i = 0; i < documentNames.length; i++) {
            if (documentNames[i] == name) {
                documentNames[i] = documentNames[documentNames.length - 1];
                documentNames.pop();
                break;
            }
        }

        emit DocumentRemoved(name);
    }

    /**
     * @dev Get a document
     * @param name Document name
     * @return uri Document URI
     * @return documentHash Document hash
     * @return timestamp When the document was set
     */
    function getDocument(bytes32 name)
        external
        view
        returns (string memory uri, bytes32 documentHash, uint256 timestamp)
    {
        Document memory doc = documents[name];
        return (doc.uri, doc.documentHash, doc.timestamp);
    }

    /**
     * @dev Get all document names
     */
    function getAllDocuments() external view returns (bytes32[] memory) {
        return documentNames;
    }

    // =============================================================================
    // CONTROLLER FUNCTIONS (for regulatory compliance)
    // =============================================================================

    /**
     * @dev Force transfer tokens (for regulatory compliance)
     * @param from Address to transfer from
     * @param to Address to transfer to
     * @param value Amount to transfer
     * @param data Reason for transfer
     * @param operatorData Controller data
     */
    function controllerTransfer(
        address from,
        address to,
        uint256 value,
        bytes calldata data,
        bytes calldata operatorData
    ) external onlyRole(CONTROLLER_ROLE) nonReentrant {
        require(from != address(0) && to != address(0), "Invalid addresses");
        require(whitelist[to], "Recipient not whitelisted");

        // Track holders
        if (balanceOf(to) == 0) {
            require(currentHolders < maxHolders, "Max holders reached");
            currentHolders++;
        }
        if (balanceOf(from) == value) {
            currentHolders--;
        }

        _transfer(from, to, value);
        partitionBalances[DEFAULT_PARTITION][from] -= value;
        partitionBalances[DEFAULT_PARTITION][to] += value;

        emit ControllerTransfer(msg.sender, from, to, value, data, operatorData);
    }

    /**
     * @dev Force redemption (for regulatory compliance)
     * @param tokenHolder Address to redeem from
     * @param value Amount to redeem
     * @param data Reason for redemption
     * @param operatorData Controller data
     */
    function controllerRedeem(
        address tokenHolder,
        uint256 value,
        bytes calldata data,
        bytes calldata operatorData
    ) external onlyRole(CONTROLLER_ROLE) nonReentrant {
        require(tokenHolder != address(0), "Invalid token holder");

        // Track holder removal
        if (balanceOf(tokenHolder) == value) {
            currentHolders--;
        }

        _burn(tokenHolder, value);
        partitionBalances[DEFAULT_PARTITION][tokenHolder] -= value;

        emit ControllerRedemption(msg.sender, tokenHolder, value, data, operatorData);
    }

    // =============================================================================
    // WHITELIST MANAGEMENT
    // =============================================================================

    /**
     * @dev Add or remove address from whitelist
     * @param account Address to update
     * @param status Whitelist status
     */
    function setWhitelist(address account, bool status)
        external
        onlyRole(COMPLIANCE_ROLE)
    {
        whitelist[account] = status;
        emit WhitelistUpdated(account, status);
    }

    /**
     * @dev Batch update whitelist
     * @param accounts Addresses to update
     * @param statuses Whitelist statuses
     */
    function setWhitelistBatch(address[] calldata accounts, bool[] calldata statuses)
        external
        onlyRole(COMPLIANCE_ROLE)
    {
        require(accounts.length == statuses.length, "Length mismatch");

        for (uint256 i = 0; i < accounts.length; i++) {
            whitelist[accounts[i]] = statuses[i];
            emit WhitelistUpdated(accounts[i], statuses[i]);
        }
    }

    /**
     * @dev Set lockup period for an address
     * @param account Address to lock
     * @param endTime Lockup end timestamp
     */
    function setLockup(address account, uint256 endTime)
        external
        onlyRole(COMPLIANCE_ROLE)
    {
        lockupEndTime[account] = endTime;
        emit LockupSet(account, endTime);
    }

    /**
     * @dev Set accredited investor status
     * @param account Investor address
     * @param status Accreditation status
     */
    function setAccreditedInvestor(address account, bool status)
        external
        onlyRole(COMPLIANCE_ROLE)
    {
        isAccreditedInvestor[account] = status;
        emit AccreditationUpdated(account, status);
    }

    /**
     * @dev Set investor jurisdiction
     * @param account Investor address
     * @param jurisdiction Jurisdiction code (e.g., "US", "EU")
     */
    function setInvestorJurisdiction(address account, string calldata jurisdiction)
        external
        onlyRole(COMPLIANCE_ROLE)
    {
        investorJurisdiction[account] = jurisdiction;
    }

    // =============================================================================
    // ADMIN FUNCTIONS
    // =============================================================================

    /**
     * @dev Enable or disable transfers
     * @param enabled Transfer status
     */
    function setTransfersEnabled(bool enabled) external onlyRole(DEFAULT_ADMIN_ROLE) {
        transfersEnabled = enabled;
        emit TransfersEnabled(enabled);
    }

    /**
     * @dev Set maximum number of token holders
     * @param max Maximum holders
     */
    function setMaxHolders(uint256 max) external onlyRole(DEFAULT_ADMIN_ROLE) {
        require(max >= currentHolders, "Cannot set below current holders");
        maxHolders = max;
    }

    /**
     * @dev Update asset valuation
     * @param amount New valuation amount (in cents or smallest unit)
     */
    function updateValuation(uint256 amount) external onlyRole(CONTROLLER_ROLE) {
        valuationAmount = amount;
        valuationDate = block.timestamp;
    }

    /**
     * @dev Pause all token transfers
     */
    function pause() external onlyRole(DEFAULT_ADMIN_ROLE) {
        _pause();
    }

    /**
     * @dev Unpause token transfers
     */
    function unpause() external onlyRole(DEFAULT_ADMIN_ROLE) {
        _unpause();
    }

    // =============================================================================
    // VIEW FUNCTIONS
    // =============================================================================

    /**
     * @dev Check if transfer is allowed
     * @param from Sender address
     * @param to Recipient address
     * @param value Transfer amount
     * @return isValid Whether transfer is valid
     * @return reason Failure reason if invalid
     */
    function canTransfer(address from, address to, uint256 value)
        external
        view
        returns (bool isValid, string memory reason)
    {
        if (!transfersEnabled) return (false, "Transfers disabled");
        if (!whitelist[from]) return (false, "Sender not whitelisted");
        if (!whitelist[to]) return (false, "Recipient not whitelisted");
        if (balanceOf(from) < value) return (false, "Insufficient balance");
        if (block.timestamp < lockupEndTime[from]) return (false, "Sender locked");
        if (balanceOf(to) == 0 && currentHolders >= maxHolders) {
            return (false, "Max holders reached");
        }

        return (true, "");
    }

    /**
     * @dev Get token info
     */
    function getTokenInfo()
        external
        view
        returns (
            string memory tokenName,
            string memory tokenSymbol,
            uint256 supply,
            string memory assetType_,
            string memory assetId_,
            uint256 valuation,
            uint256 holders
        )
    {
        return (
            name(),
            symbol(),
            totalSupply(),
            assetType,
            assetId,
            valuationAmount,
            currentHolders
        );
    }

    // =============================================================================
    // OVERRIDES
    // =============================================================================

    /**
     * @dev Override _update to add transfer restrictions
     */
    function _update(address from, address to, uint256 value)
        internal
        virtual
        override(ERC20, ERC20Pausable)
    {
        // Skip checks for minting (from == address(0)) and burning (to == address(0))
        if (from != address(0) && to != address(0)) {
            require(transfersEnabled, "Transfers disabled");
            require(whitelist[from], "Sender not whitelisted");
            require(whitelist[to], "Recipient not whitelisted");
            require(block.timestamp >= lockupEndTime[from], "Sender locked");

            // Track holders for transfers
            if (balanceOf(to) == 0) {
                require(currentHolders < maxHolders, "Max holders reached");
                currentHolders++;
            }
            if (balanceOf(from) == value) {
                currentHolders--;
            }
        }

        super._update(from, to, value);
    }

    /**
     * @dev Override transfer to update partition balances
     */
    function transfer(address to, uint256 value) public virtual override returns (bool) {
        address owner = _msgSender();
        _transfer(owner, to, value);

        // Update partition balances
        partitionBalances[DEFAULT_PARTITION][owner] -= value;
        partitionBalances[DEFAULT_PARTITION][to] += value;

        return true;
    }

    /**
     * @dev Override transferFrom to update partition balances
     */
    function transferFrom(address from, address to, uint256 value)
        public
        virtual
        override
        returns (bool)
    {
        address spender = _msgSender();
        _spendAllowance(from, spender, value);
        _transfer(from, to, value);

        // Update partition balances
        partitionBalances[DEFAULT_PARTITION][from] -= value;
        partitionBalances[DEFAULT_PARTITION][to] += value;

        return true;
    }
}
