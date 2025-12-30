/**
 * Asset Model
 *
 * MongoDB schema and model for assets (if using MongoDB).
 * Also includes in-memory storage for development.
 */

// Check if mongoose is available
let mongoose;
try {
  mongoose = require('mongoose');
} catch (e) {
  console.log('MongoDB not configured - using in-memory storage');
}

// =============================================================================
// MONGOOSE SCHEMA (for production with MongoDB)
// =============================================================================

let Asset, Valuation, Tokenization;

if (mongoose) {
  // Asset Schema
  const assetSchema = new mongoose.Schema({
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200
    },
    type: {
      type: String,
      required: true,
      enum: ['real_estate', 'art', 'commodity', 'receivable']
    },
    description: {
      type: String,
      maxlength: 5000
    },
    estimatedValue: {
      type: Number,
      required: true,
      min: 0
    },
    location: {
      type: String,
      maxlength: 500
    },
    status: {
      type: String,
      enum: ['pending', 'valuated', 'compliance_approved', 'compliance_failed', 'tokenized', 'listed'],
      default: 'pending'
    },
    complianceStatus: {
      type: String,
      enum: ['not_checked', 'approved', 'failed', 'pending_review'],
      default: 'not_checked'
    },
    tokenSymbol: {
      type: String,
      uppercase: true,
      minlength: 2,
      maxlength: 5
    },
    tokenSupply: {
      type: Number,
      min: 1
    },
    tokenAddress: {
      type: String,
      match: /^0x[a-fA-F0-9]{40}$/
    },
    blockchain: {
      type: String,
      enum: ['ethereum', 'polygon', 'base', 'solana'],
      default: 'ethereum'
    },
    documents: [{
      name: String,
      type: String,
      url: String,
      hash: String,
      uploadedAt: Date
    }],
    details: {
      type: mongoose.Schema.Types.Mixed
    },
    owner: {
      id: String,
      email: String,
      walletAddress: String,
      jurisdiction: String,
      accreditedInvestor: Boolean
    },
    pipelineResult: {
      type: mongoose.Schema.Types.Mixed
    }
  }, {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  });

  // Indexes
  assetSchema.index({ type: 1 });
  assetSchema.index({ status: 1 });
  assetSchema.index({ 'owner.id': 1 });
  assetSchema.index({ tokenAddress: 1 });
  assetSchema.index({ createdAt: -1 });

  // Virtual for valuation
  assetSchema.virtual('valuation', {
    ref: 'Valuation',
    localField: '_id',
    foreignField: 'assetId',
    justOne: true
  });

  // Valuation Schema
  const valuationSchema = new mongoose.Schema({
    assetId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Asset',
      required: true
    },
    fairMarketValue: {
      type: Number,
      required: true
    },
    tokenizedValue: {
      type: Number,
      required: true
    },
    pricePerToken: {
      type: Number
    },
    currency: {
      type: String,
      default: 'USD'
    },
    methodology: String,
    confidenceLevel: {
      type: String,
      enum: ['high', 'medium', 'low']
    },
    confidenceInterval: {
      low: Number,
      high: Number
    },
    liquidityDiscount: Number,
    comparables: [mongoose.Schema.Types.Mixed],
    adjustments: [String],
    marketAnalysis: String,
    risks: [String],
    dataQuality: String,
    validUntil: Date
  }, {
    timestamps: true
  });

  valuationSchema.index({ assetId: 1 });

  // Tokenization Schema
  const tokenizationSchema = new mongoose.Schema({
    assetId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Asset',
      required: true
    },
    contractAddress: {
      type: String,
      required: true
    },
    tokenName: String,
    tokenSymbol: String,
    totalSupply: String,
    decimals: {
      type: Number,
      default: 18
    },
    blockchain: String,
    transactionHash: String,
    blockNumber: Number,
    gasUsed: String,
    deploymentMode: {
      type: String,
      enum: ['simulated', 'testnet', 'mainnet']
    },
    tokenConfig: mongoose.Schema.Types.Mixed
  }, {
    timestamps: true
  });

  tokenizationSchema.index({ assetId: 1 });
  tokenizationSchema.index({ contractAddress: 1 });

  // Create models
  Asset = mongoose.model('Asset', assetSchema);
  Valuation = mongoose.model('Valuation', valuationSchema);
  Tokenization = mongoose.model('Tokenization', tokenizationSchema);
}

// =============================================================================
// IN-MEMORY STORAGE (for development without MongoDB)
// =============================================================================

class InMemoryStorage {
  constructor() {
    this.data = new Map();
    this.counter = 0;
  }

  generateId() {
    return `mem_${++this.counter}_${Date.now()}`;
  }

  async create(doc) {
    const id = doc.id || this.generateId();
    const record = {
      ...doc,
      id,
      _id: id,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    this.data.set(id, record);
    return record;
  }

  async findById(id) {
    return this.data.get(id) || null;
  }

  async findOne(query) {
    for (const record of this.data.values()) {
      let matches = true;
      for (const [key, value] of Object.entries(query)) {
        if (record[key] !== value) {
          matches = false;
          break;
        }
      }
      if (matches) return record;
    }
    return null;
  }

  async find(query = {}) {
    const results = [];
    for (const record of this.data.values()) {
      let matches = true;
      for (const [key, value] of Object.entries(query)) {
        if (record[key] !== value) {
          matches = false;
          break;
        }
      }
      if (matches) results.push(record);
    }
    return results;
  }

  async updateById(id, updates) {
    const record = this.data.get(id);
    if (!record) return null;

    const updated = {
      ...record,
      ...updates,
      updatedAt: new Date().toISOString()
    };
    this.data.set(id, updated);
    return updated;
  }

  async deleteById(id) {
    return this.data.delete(id);
  }

  async count(query = {}) {
    return (await this.find(query)).length;
  }
}

// Export based on what's available
if (mongoose && Asset) {
  module.exports = {
    Asset,
    Valuation,
    Tokenization,
    isMongoose: true
  };
} else {
  module.exports = {
    Asset: new InMemoryStorage(),
    Valuation: new InMemoryStorage(),
    Tokenization: new InMemoryStorage(),
    isMongoose: false
  };
}

// =============================================================================
// ASSET TYPES AND CONSTANTS
// =============================================================================

module.exports.ASSET_TYPES = {
  REAL_ESTATE: 'real_estate',
  ART: 'art',
  COMMODITY: 'commodity',
  RECEIVABLE: 'receivable'
};

module.exports.ASSET_STATUS = {
  PENDING: 'pending',
  VALUATED: 'valuated',
  COMPLIANCE_APPROVED: 'compliance_approved',
  COMPLIANCE_FAILED: 'compliance_failed',
  TOKENIZED: 'tokenized',
  LISTED: 'listed'
};

module.exports.BLOCKCHAINS = {
  ETHEREUM: 'ethereum',
  POLYGON: 'polygon',
  BASE: 'base',
  SOLANA: 'solana'
};
