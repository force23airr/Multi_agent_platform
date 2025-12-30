/**
 * Blockchain Utilities
 *
 * Helper functions for blockchain interactions using ethers.js
 */

const { ethers } = require('ethers');

// Provider instance (singleton)
let providerInstance = null;
let walletInstance = null;

// =============================================================================
// PROVIDER MANAGEMENT
// =============================================================================

/**
 * Get or create an ethers provider
 */
function getProvider() {
  if (providerInstance) {
    return providerInstance;
  }

  const rpcUrl = process.env.ETHEREUM_RPC_URL;

  if (rpcUrl) {
    providerInstance = new ethers.JsonRpcProvider(rpcUrl);
  } else {
    // Use default provider for development
    const network = process.env.CHAIN_ID === '1' ? 'mainnet' : 'sepolia';
    providerInstance = ethers.getDefaultProvider(network);
  }

  return providerInstance;
}

/**
 * Get or create wallet instance
 */
function getWallet() {
  if (walletInstance) {
    return walletInstance;
  }

  const privateKey = process.env.PRIVATE_KEY;
  if (!privateKey) {
    throw new Error('PRIVATE_KEY not configured');
  }

  const provider = getProvider();
  walletInstance = new ethers.Wallet(privateKey, provider);

  return walletInstance;
}

/**
 * Get network information
 */
async function getNetworkInfo() {
  const provider = getProvider();
  const network = await provider.getNetwork();

  return {
    name: network.name,
    chainId: network.chainId.toString(),
    ensAddress: network.ensAddress
  };
}

// =============================================================================
// GAS ESTIMATION
// =============================================================================

/**
 * Estimate gas for a transaction
 */
async function estimateGas(provider, transaction) {
  try {
    const gasEstimate = await provider.estimateGas(transaction);
    const feeData = await provider.getFeeData();

    return {
      gasLimit: gasEstimate,
      gasPrice: feeData.gasPrice,
      maxFeePerGas: feeData.maxFeePerGas,
      maxPriorityFeePerGas: feeData.maxPriorityFeePerGas,
      estimatedCost: gasEstimate * (feeData.gasPrice || 0n)
    };
  } catch (error) {
    console.error('Gas estimation failed:', error);
    throw error;
  }
}

/**
 * Get current gas prices
 */
async function getGasPrices() {
  const provider = getProvider();
  const feeData = await provider.getFeeData();

  return {
    gasPrice: feeData.gasPrice ? ethers.formatGwei(feeData.gasPrice) + ' gwei' : null,
    maxFeePerGas: feeData.maxFeePerGas ? ethers.formatGwei(feeData.maxFeePerGas) + ' gwei' : null,
    maxPriorityFeePerGas: feeData.maxPriorityFeePerGas ? ethers.formatGwei(feeData.maxPriorityFeePerGas) + ' gwei' : null
  };
}

// =============================================================================
// TRANSACTION HELPERS
// =============================================================================

/**
 * Wait for a transaction to be confirmed
 */
async function waitForTransaction(txHash, confirmations = 1) {
  const provider = getProvider();
  const receipt = await provider.waitForTransaction(txHash, confirmations);
  return receipt;
}

/**
 * Get transaction receipt
 */
async function getTransactionReceipt(txHash) {
  const provider = getProvider();
  return await provider.getTransactionReceipt(txHash);
}

/**
 * Get transaction by hash
 */
async function getTransaction(txHash) {
  const provider = getProvider();
  return await provider.getTransaction(txHash);
}

// =============================================================================
// ACCOUNT HELPERS
// =============================================================================

/**
 * Get ETH balance for an address
 */
async function getBalance(address) {
  const provider = getProvider();
  const balance = await provider.getBalance(address);
  return {
    wei: balance.toString(),
    ether: ethers.formatEther(balance)
  };
}

/**
 * Get token balance (ERC-20)
 */
async function getTokenBalance(tokenAddress, holderAddress) {
  const provider = getProvider();
  const abi = ['function balanceOf(address) view returns (uint256)'];
  const contract = new ethers.Contract(tokenAddress, abi, provider);
  const balance = await contract.balanceOf(holderAddress);
  return balance.toString();
}

/**
 * Check if address is a contract
 */
async function isContract(address) {
  const provider = getProvider();
  const code = await provider.getCode(address);
  return code !== '0x';
}

// =============================================================================
// CONTRACT HELPERS
// =============================================================================

/**
 * Deploy a contract
 */
async function deployContract(abi, bytecode, constructorArgs = [], options = {}) {
  const wallet = getWallet();
  const factory = new ethers.ContractFactory(abi, bytecode, wallet);

  // Estimate gas if not provided
  if (!options.gasLimit) {
    const deployTx = await factory.getDeployTransaction(...constructorArgs);
    const gasEstimate = await wallet.estimateGas(deployTx);
    options.gasLimit = gasEstimate * 120n / 100n; // Add 20% buffer
  }

  const contract = await factory.deploy(...constructorArgs, options);
  await contract.waitForDeployment();

  return {
    address: await contract.getAddress(),
    deployTransaction: contract.deploymentTransaction(),
    contract
  };
}

/**
 * Get contract instance
 */
function getContract(address, abi, signerOrProvider = null) {
  const provider = signerOrProvider || getProvider();
  return new ethers.Contract(address, abi, provider);
}

/**
 * Call a read-only contract function
 */
async function callContractFunction(contractAddress, abi, functionName, args = []) {
  const provider = getProvider();
  const contract = new ethers.Contract(contractAddress, abi, provider);
  return await contract[functionName](...args);
}

/**
 * Send a transaction to a contract
 */
async function sendContractTransaction(contractAddress, abi, functionName, args = [], options = {}) {
  const wallet = getWallet();
  const contract = new ethers.Contract(contractAddress, abi, wallet);
  const tx = await contract[functionName](...args, options);
  const receipt = await tx.wait();
  return receipt;
}

// =============================================================================
// UTILITY FUNCTIONS
// =============================================================================

/**
 * Validate Ethereum address
 */
function isValidAddress(address) {
  return ethers.isAddress(address);
}

/**
 * Format address to checksum format
 */
function toChecksumAddress(address) {
  return ethers.getAddress(address);
}

/**
 * Parse ether amount to wei
 */
function parseEther(amount) {
  return ethers.parseEther(amount.toString());
}

/**
 * Format wei amount to ether
 */
function formatEther(wei) {
  return ethers.formatEther(wei);
}

/**
 * Parse units with decimals
 */
function parseUnits(amount, decimals = 18) {
  return ethers.parseUnits(amount.toString(), decimals);
}

/**
 * Format units with decimals
 */
function formatUnits(amount, decimals = 18) {
  return ethers.formatUnits(amount, decimals);
}

/**
 * Generate keccak256 hash
 */
function keccak256(data) {
  if (typeof data === 'string') {
    return ethers.keccak256(ethers.toUtf8Bytes(data));
  }
  return ethers.keccak256(data);
}

/**
 * Encode function call data
 */
function encodeFunctionCall(abi, functionName, args) {
  const iface = new ethers.Interface(abi);
  return iface.encodeFunctionData(functionName, args);
}

/**
 * Decode function result
 */
function decodeFunctionResult(abi, functionName, data) {
  const iface = new ethers.Interface(abi);
  return iface.decodeFunctionResult(functionName, data);
}

// =============================================================================
// MULTI-CHAIN SUPPORT
// =============================================================================

const CHAIN_CONFIGS = {
  1: {
    name: 'Ethereum Mainnet',
    rpcUrl: process.env.ETHEREUM_RPC_URL,
    explorer: 'https://etherscan.io',
    currency: 'ETH'
  },
  11155111: {
    name: 'Sepolia Testnet',
    rpcUrl: process.env.ETHEREUM_RPC_URL,
    explorer: 'https://sepolia.etherscan.io',
    currency: 'ETH'
  },
  137: {
    name: 'Polygon Mainnet',
    rpcUrl: process.env.POLYGON_RPC_URL,
    explorer: 'https://polygonscan.com',
    currency: 'MATIC'
  },
  8453: {
    name: 'Base Mainnet',
    rpcUrl: process.env.BASE_RPC_URL,
    explorer: 'https://basescan.org',
    currency: 'ETH'
  }
};

/**
 * Get provider for specific chain
 */
function getProviderForChain(chainId) {
  const config = CHAIN_CONFIGS[chainId];
  if (!config || !config.rpcUrl) {
    throw new Error(`Chain ${chainId} not configured`);
  }
  return new ethers.JsonRpcProvider(config.rpcUrl);
}

/**
 * Get explorer URL for transaction
 */
function getExplorerUrl(txHash, chainId = 1) {
  const config = CHAIN_CONFIGS[chainId] || CHAIN_CONFIGS[1];
  return `${config.explorer}/tx/${txHash}`;
}

/**
 * Get explorer URL for address
 */
function getAddressExplorerUrl(address, chainId = 1) {
  const config = CHAIN_CONFIGS[chainId] || CHAIN_CONFIGS[1];
  return `${config.explorer}/address/${address}`;
}

// =============================================================================
// EXPORTS
// =============================================================================

module.exports = {
  // Provider/Wallet
  getProvider,
  getWallet,
  getNetworkInfo,
  getProviderForChain,

  // Gas
  estimateGas,
  getGasPrices,

  // Transactions
  waitForTransaction,
  getTransactionReceipt,
  getTransaction,

  // Accounts
  getBalance,
  getTokenBalance,
  isContract,

  // Contracts
  deployContract,
  getContract,
  callContractFunction,
  sendContractTransaction,

  // Utilities
  isValidAddress,
  toChecksumAddress,
  parseEther,
  formatEther,
  parseUnits,
  formatUnits,
  keccak256,
  encodeFunctionCall,
  decodeFunctionResult,

  // Multi-chain
  CHAIN_CONFIGS,
  getExplorerUrl,
  getAddressExplorerUrl
};
