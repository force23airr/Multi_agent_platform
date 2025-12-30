/**
 * Tokenizer Agent
 *
 * Specialized AI agent for smart contract deployment, token minting,
 * and blockchain operations for RWA tokenization.
 */

const { ChatOpenAI } = require('@langchain/openai');
const { HumanMessage, SystemMessage } = require('@langchain/core/messages');
const { ethers } = require('ethers');

// Import blockchain utilities
const { getProvider, getWallet, estimateGas, waitForTransaction } = require('../utils/blockchainUtils');

// RWA Token ABI (simplified ERC-1400)
const RWA_TOKEN_ABI = [
  'function name() view returns (string)',
  'function symbol() view returns (string)',
  'function totalSupply() view returns (uint256)',
  'function balanceOf(address) view returns (uint256)',
  'function transfer(address to, uint256 amount) returns (bool)',
  'function issue(address tokenHolder, uint256 value, bytes data)',
  'function redeem(uint256 value, bytes data)',
  'function setDocument(bytes32 name, string uri, bytes32 documentHash)',
  'function getDocument(bytes32 name) view returns (string, bytes32, uint256)',
  'event Issued(address indexed operator, address indexed to, uint256 value, bytes data)',
  'event Redeemed(address indexed operator, address indexed from, uint256 value, bytes data)',
  'event DocumentUpdated(bytes32 indexed name, string uri, bytes32 documentHash)'
];

// Compiled contract bytecode placeholder - in production, import from artifacts
const RWA_TOKEN_BYTECODE = '0x'; // Would be actual bytecode

/**
 * Tokenizer Agent - Smart contract deployment and token management
 */
class TokenizerAgent {
  constructor() {
    this.model = null;
    this.provider = null;
    this.wallet = null;
    this.initialized = false;
    this.deployedContracts = new Map();
  }

  /**
   * Initialize the tokenizer agent
   */
  async initialize() {
    try {
      this.model = new ChatOpenAI({
        modelName: process.env.OPENAI_MODEL || 'gpt-4-turbo-preview',
        temperature: 0.1,
        openAIApiKey: process.env.OPENAI_API_KEY
      });

      // Initialize blockchain connection
      await this.initializeBlockchain();

      this.initialized = true;
      console.log('✅ Tokenizer Agent initialized');
      return true;
    } catch (error) {
      console.error('❌ Failed to initialize Tokenizer Agent:', error);
      throw error;
    }
  }

  /**
   * Initialize blockchain provider and wallet
   */
  async initializeBlockchain() {
    try {
      // Get provider from utils
      this.provider = getProvider();

      // Get wallet if private key is available
      if (process.env.PRIVATE_KEY) {
        this.wallet = getWallet();
        const address = await this.wallet.getAddress();
        const balance = await this.provider.getBalance(address);
        console.log(`💰 Wallet initialized: ${address}`);
        console.log(`   Balance: ${ethers.formatEther(balance)} ETH`);
      } else {
        console.warn('⚠️ No private key configured - tokenization will be simulated');
      }

      // Get network info
      const network = await this.provider.getNetwork();
      console.log(`🔗 Connected to network: ${network.name} (chainId: ${network.chainId})`);
    } catch (error) {
      console.warn('⚠️ Blockchain initialization failed:', error.message);
      console.warn('   Tokenizer will operate in simulation mode');
    }
  }

  /**
   * System prompt for tokenization decisions
   */
  getSystemPrompt() {
    return `You are an expert blockchain engineer specializing in security token issuance and RWA tokenization.

Your responsibilities:
1. Design token structures for real-world assets
2. Configure ERC-1400 security token parameters
3. Manage token issuance and distribution
4. Handle compliance-related token restrictions
5. Optimize gas costs and transaction efficiency

Token standards you work with:
- ERC-1400: Security Token Standard (preferred for RWAs)
- ERC-3643: T-REX for regulated tokens
- ERC-20: For simpler token needs

For each tokenization, consider:
- Token supply and fractionalization strategy
- Transfer restrictions and compliance hooks
- Document management (offering docs, legal agreements)
- Partition management for different investor classes
- Controller operations for regulatory requirements

Output tokenization configuration in this JSON format:
{
  "tokenName": "string",
  "tokenSymbol": "string (3-5 chars)",
  "totalSupply": number,
  "decimals": 18,
  "standard": "ERC-1400|ERC-3643|ERC-20",
  "partitions": [array of partition definitions],
  "controllers": [array of controller addresses],
  "transferRestrictions": {
    "whitelist": boolean,
    "lockupPeriod": number (days),
    "maxHolders": number
  },
  "documents": [array of document definitions],
  "metadata": {
    "assetType": "string",
    "jurisdiction": "string",
    "valuationDate": "ISO date"
  }
}`;
  }

  /**
   * Tokenize an asset
   */
  async tokenizeAsset(asset, valuation) {
    if (!this.initialized) {
      throw new Error('Tokenizer Agent not initialized');
    }

    console.log(`🔗 Tokenizing asset: ${asset.name}`);

    try {
      // Generate token configuration using AI
      const tokenConfig = await this.generateTokenConfig(asset, valuation);

      // Validate configuration
      const validation = this.validateTokenConfig(tokenConfig);
      if (!validation.valid) {
        return {
          success: false,
          error: 'Invalid token configuration',
          issues: validation.issues
        };
      }

      // Deploy or simulate deployment
      let deploymentResult;
      if (this.wallet && process.env.NODE_ENV !== 'development') {
        deploymentResult = await this.deployTokenContract(tokenConfig);
      } else {
        deploymentResult = await this.simulateDeployment(tokenConfig);
      }

      // Store deployment info
      this.deployedContracts.set(asset.id, {
        ...deploymentResult,
        asset,
        valuation,
        tokenConfig,
        deployedAt: new Date().toISOString()
      });

      return {
        success: true,
        contractAddress: deploymentResult.contractAddress,
        tokenName: tokenConfig.tokenName,
        tokenSymbol: tokenConfig.tokenSymbol,
        totalSupply: tokenConfig.totalSupply,
        pricePerToken: valuation.pricePerToken,
        transactionHash: deploymentResult.transactionHash,
        blockNumber: deploymentResult.blockNumber,
        gasUsed: deploymentResult.gasUsed,
        deploymentMode: deploymentResult.simulated ? 'simulated' : 'mainnet',
        tokenConfig
      };

    } catch (error) {
      console.error('❌ Tokenization error:', error);
      return {
        success: false,
        error: error.message,
        stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
      };
    }
  }

  /**
   * Generate token configuration using AI
   */
  async generateTokenConfig(asset, valuation) {
    const prompt = `Generate a token configuration for the following real-world asset:

ASSET DETAILS:
- Name: ${asset.name}
- Type: ${asset.type}
- Description: ${asset.description || 'Not provided'}

VALUATION:
- Fair Market Value: $${valuation.fairMarketValue.toLocaleString()}
- Tokenized Value: $${valuation.tokenizedValue.toLocaleString()}
- Suggested Token Supply: ${asset.tokenSupply || 1000000}
- Price Per Token: $${valuation.pricePerToken?.toFixed(4) || 'Calculate'}

OWNER PREFERENCES:
- Preferred Symbol: ${asset.tokenSymbol || 'Generate'}
- Target Blockchain: ${asset.blockchain || 'Ethereum'}
- Max Holders: ${asset.maxHolders || 'No limit'}

Generate an appropriate ERC-1400 token configuration. Ensure the symbol is memorable and the supply allows for meaningful fractionalization.`;

    const messages = [
      new SystemMessage(this.getSystemPrompt()),
      new HumanMessage(prompt)
    ];

    const response = await this.model.invoke(messages);

    try {
      const jsonMatch = response.content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }
    } catch (e) {
      console.warn('Failed to parse AI token config:', e.message);
    }

    // Fallback configuration
    return this.generateFallbackConfig(asset, valuation);
  }

  /**
   * Generate fallback token configuration
   */
  generateFallbackConfig(asset, valuation) {
    const typeAbbrev = {
      real_estate: 'RE',
      art: 'ART',
      commodity: 'COM',
      receivable: 'RCV'
    };

    const prefix = typeAbbrev[asset.type] || 'RWA';
    const symbol = asset.tokenSymbol || `${prefix}${Date.now().toString().slice(-4)}`;

    return {
      tokenName: `${asset.name} Token`,
      tokenSymbol: symbol.toUpperCase().slice(0, 5),
      totalSupply: asset.tokenSupply || 1000000,
      decimals: 18,
      standard: 'ERC-1400',
      partitions: [
        { name: 'default', bytes32: ethers.id('default').slice(0, 66) }
      ],
      controllers: [process.env.DEPLOYER_ADDRESS || '0x0000000000000000000000000000000000000000'],
      transferRestrictions: {
        whitelist: true,
        lockupPeriod: 365,
        maxHolders: 500
      },
      documents: [
        {
          name: 'offering_memorandum',
          uri: `ipfs://placeholder/${asset.id}/offering.pdf`,
          hash: ethers.id(`${asset.id}-offering`)
        }
      ],
      metadata: {
        assetType: asset.type,
        assetId: asset.id,
        jurisdiction: 'US',
        valuationDate: valuation.valuationDate,
        valuationAmount: valuation.fairMarketValue
      }
    };
  }

  /**
   * Validate token configuration
   */
  validateTokenConfig(config) {
    const issues = [];

    // Required fields
    if (!config.tokenName) issues.push('Token name is required');
    if (!config.tokenSymbol) issues.push('Token symbol is required');
    if (!config.totalSupply || config.totalSupply <= 0) {
      issues.push('Total supply must be positive');
    }

    // Symbol validation
    if (config.tokenSymbol && !/^[A-Z0-9]{2,5}$/.test(config.tokenSymbol)) {
      issues.push('Token symbol must be 2-5 uppercase alphanumeric characters');
    }

    // Supply validation
    if (config.totalSupply > 1e18) {
      issues.push('Total supply exceeds maximum allowed');
    }

    return {
      valid: issues.length === 0,
      issues
    };
  }

  /**
   * Deploy token contract (production)
   */
  async deployTokenContract(config) {
    if (!this.wallet) {
      throw new Error('Wallet not configured for deployment');
    }

    console.log('📤 Deploying token contract...');

    // Create contract factory
    const factory = new ethers.ContractFactory(
      RWA_TOKEN_ABI,
      RWA_TOKEN_BYTECODE,
      this.wallet
    );

    // Estimate gas
    const gasEstimate = await estimateGas(this.provider, {
      data: factory.bytecode
    });

    // Deploy contract
    const contract = await factory.deploy(
      config.tokenName,
      config.tokenSymbol,
      ethers.parseUnits(config.totalSupply.toString(), config.decimals),
      config.controllers[0] || this.wallet.address
    );

    // Wait for deployment
    const receipt = await waitForTransaction(contract.deploymentTransaction().hash);

    console.log(`✅ Contract deployed at: ${contract.target}`);

    return {
      contractAddress: contract.target,
      transactionHash: receipt.hash,
      blockNumber: receipt.blockNumber,
      gasUsed: receipt.gasUsed.toString(),
      simulated: false
    };
  }

  /**
   * Simulate deployment (development/testing)
   */
  async simulateDeployment(config) {
    console.log('🔄 Simulating token deployment...');

    // Generate deterministic mock address
    const mockAddress = ethers.keccak256(
      ethers.toUtf8Bytes(`${config.tokenSymbol}-${Date.now()}`)
    ).slice(0, 42);

    // Simulate some processing time
    await new Promise(resolve => setTimeout(resolve, 1000));

    console.log(`✅ Simulated deployment at: ${mockAddress}`);

    return {
      contractAddress: mockAddress,
      transactionHash: ethers.keccak256(ethers.toUtf8Bytes(`tx-${Date.now()}`)),
      blockNumber: Math.floor(Math.random() * 1000000) + 19000000,
      gasUsed: '2500000',
      simulated: true
    };
  }

  /**
   * Issue tokens to an address
   */
  async issueTokens(contractAddress, recipient, amount, data = '0x') {
    if (!this.wallet) {
      throw new Error('Wallet not configured');
    }

    const contract = new ethers.Contract(contractAddress, RWA_TOKEN_ABI, this.wallet);
    const tx = await contract.issue(recipient, ethers.parseEther(amount.toString()), data);
    const receipt = await tx.wait();

    return {
      success: true,
      transactionHash: receipt.hash,
      recipient,
      amount,
      blockNumber: receipt.blockNumber
    };
  }

  /**
   * Transfer tokens between addresses
   */
  async transferTokens(contractAddress, to, amount) {
    if (!this.wallet) {
      throw new Error('Wallet not configured');
    }

    const contract = new ethers.Contract(contractAddress, RWA_TOKEN_ABI, this.wallet);
    const tx = await contract.transfer(to, ethers.parseEther(amount.toString()));
    const receipt = await tx.wait();

    return {
      success: true,
      transactionHash: receipt.hash,
      to,
      amount,
      blockNumber: receipt.blockNumber
    };
  }

  /**
   * Get token info
   */
  async getTokenInfo(contractAddress) {
    const contract = new ethers.Contract(contractAddress, RWA_TOKEN_ABI, this.provider);

    const [name, symbol, totalSupply] = await Promise.all([
      contract.name(),
      contract.symbol(),
      contract.totalSupply()
    ]);

    return {
      address: contractAddress,
      name,
      symbol,
      totalSupply: ethers.formatEther(totalSupply),
      decimals: 18
    };
  }

  /**
   * Add document to token
   */
  async setDocument(contractAddress, docName, uri, documentHash) {
    if (!this.wallet) {
      throw new Error('Wallet not configured');
    }

    const contract = new ethers.Contract(contractAddress, RWA_TOKEN_ABI, this.wallet);
    const nameBytes32 = ethers.encodeBytes32String(docName);
    const tx = await contract.setDocument(nameBytes32, uri, documentHash);
    const receipt = await tx.wait();

    return {
      success: true,
      transactionHash: receipt.hash,
      document: { name: docName, uri, hash: documentHash }
    };
  }

  /**
   * Get deployment status
   */
  getDeploymentStatus(assetId) {
    return this.deployedContracts.get(assetId) || null;
  }

  /**
   * List all deployed contracts
   */
  listDeployedContracts() {
    return Array.from(this.deployedContracts.entries()).map(([assetId, data]) => ({
      assetId,
      contractAddress: data.contractAddress,
      tokenSymbol: data.tokenConfig.tokenSymbol,
      deployedAt: data.deployedAt,
      simulated: data.simulated
    }));
  }

  /**
   * Estimate tokenization costs
   */
  async estimateTokenizationCost(config) {
    try {
      const gasPrice = await this.provider?.getFeeData();
      const estimatedGas = 2500000n; // Approximate gas for deployment

      if (gasPrice?.gasPrice) {
        const costWei = estimatedGas * gasPrice.gasPrice;
        return {
          estimatedGas: estimatedGas.toString(),
          gasPrice: ethers.formatGwei(gasPrice.gasPrice) + ' gwei',
          estimatedCost: ethers.formatEther(costWei) + ' ETH',
          estimatedCostUSD: null // Would need oracle for USD conversion
        };
      }
    } catch (e) {
      console.warn('Failed to estimate costs:', e.message);
    }

    return {
      estimatedGas: '2500000',
      gasPrice: 'Unknown',
      estimatedCost: 'Unable to estimate',
      note: 'Connect to network for accurate estimates'
    };
  }
}

module.exports = { TokenizerAgent };
