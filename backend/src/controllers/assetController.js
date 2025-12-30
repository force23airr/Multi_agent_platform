/**
 * Asset Controller
 *
 * Handles HTTP requests for asset management, valuation, and tokenization.
 */

const { v4: uuidv4 } = require('uuid');
const Joi = require('joi');

// In-memory storage (replace with database in production)
const assets = new Map();
const valuations = new Map();
const tokenizations = new Map();

// =============================================================================
// VALIDATION SCHEMAS
// =============================================================================

const assetUploadSchema = Joi.object({
  name: Joi.string().required().min(1).max(200),
  type: Joi.string().required().valid('real_estate', 'art', 'commodity', 'receivable'),
  description: Joi.string().max(5000),
  estimatedValue: Joi.number().positive().required(),
  location: Joi.string().max(500),
  tokenSymbol: Joi.string().alphanum().min(2).max(5).uppercase(),
  tokenSupply: Joi.number().integer().positive().max(1e15),
  blockchain: Joi.string().valid('ethereum', 'polygon', 'base', 'solana'),
  documents: Joi.array().items(Joi.object({
    name: Joi.string().required(),
    type: Joi.string().required(),
    url: Joi.string().uri()
  })),
  details: Joi.object(),
  owner: Joi.object({
    id: Joi.string(),
    email: Joi.string().email(),
    walletAddress: Joi.string().pattern(/^0x[a-fA-F0-9]{40}$/),
    jurisdiction: Joi.string(),
    annualIncome: Joi.number(),
    netWorth: Joi.number(),
    sourceOfFunds: Joi.string()
  })
});

const tokenizeSchema = Joi.object({
  assetId: Joi.string().uuid().required(),
  tokenSupply: Joi.number().integer().positive(),
  tokenSymbol: Joi.string().alphanum().min(2).max(5).uppercase(),
  blockchain: Joi.string().valid('ethereum', 'polygon', 'base', 'solana')
});

// =============================================================================
// CONTROLLER METHODS
// =============================================================================

/**
 * Upload a new asset for tokenization
 */
async function uploadAsset(req, res, next) {
  try {
    // Validate request body
    const { error, value } = assetUploadSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        error: 'Validation Error',
        details: error.details.map(d => d.message)
      });
    }

    // Create asset record
    const asset = {
      id: uuidv4(),
      ...value,
      status: 'pending',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    // Store asset
    assets.set(asset.id, asset);

    console.log(`📥 Asset uploaded: ${asset.name} (${asset.id})`);

    res.status(201).json({
      success: true,
      message: 'Asset uploaded successfully',
      asset: {
        id: asset.id,
        name: asset.name,
        type: asset.type,
        status: asset.status,
        estimatedValue: asset.estimatedValue
      },
      nextSteps: [
        'POST /api/assets/valuate - Get AI valuation',
        'POST /api/assets/compliance/verify - Run compliance check',
        'POST /api/assets/tokenize - Tokenize the asset'
      ]
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Get AI valuation for an asset
 */
async function valuateAsset(req, res, next) {
  try {
    const { assetId } = req.body;

    if (!assetId) {
      return res.status(400).json({
        error: 'Missing required field: assetId'
      });
    }

    // Get asset
    const asset = assets.get(assetId);
    if (!asset) {
      return res.status(404).json({
        error: 'Asset not found',
        assetId
      });
    }

    // Get orchestrator from app locals
    const orchestrator = req.app.locals.orchestrator;
    if (!orchestrator) {
      return res.status(503).json({
        error: 'Valuation service unavailable',
        message: 'Agent system not initialized'
      });
    }

    console.log(`📊 Valuating asset: ${asset.name}`);

    // Run valuation
    const valuation = await orchestrator.valuationAgent.valuateAsset(asset);

    // Store valuation
    valuations.set(assetId, valuation);

    // Update asset status
    asset.status = 'valuated';
    asset.updatedAt = new Date().toISOString();
    assets.set(assetId, asset);

    res.json({
      success: true,
      assetId,
      valuation: {
        fairMarketValue: valuation.fairMarketValue,
        tokenizedValue: valuation.tokenizedValue,
        pricePerToken: valuation.pricePerToken,
        confidenceLevel: valuation.confidenceLevel,
        confidenceInterval: valuation.confidenceInterval,
        methodology: valuation.methodology,
        liquidityDiscount: valuation.liquidityDiscount,
        validUntil: valuation.validUntil
      },
      marketAnalysis: valuation.marketAnalysis,
      risks: valuation.risks
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Run compliance verification
 */
async function verifyCompliance(req, res, next) {
  try {
    const { assetId, owner } = req.body;

    if (!assetId) {
      return res.status(400).json({
        error: 'Missing required field: assetId'
      });
    }

    // Get asset
    const asset = assets.get(assetId);
    if (!asset) {
      return res.status(404).json({
        error: 'Asset not found',
        assetId
      });
    }

    // Use owner from request or asset
    const ownerData = owner || asset.owner;

    // Get orchestrator
    const orchestrator = req.app.locals.orchestrator;
    if (!orchestrator) {
      return res.status(503).json({
        error: 'Compliance service unavailable'
      });
    }

    console.log(`🔍 Running compliance check for: ${asset.name}`);

    // Run compliance check
    const compliance = await orchestrator.complianceAgent.verifyCompliance(asset, ownerData);

    // Update asset status
    asset.complianceStatus = compliance.approved ? 'approved' : 'failed';
    asset.updatedAt = new Date().toISOString();
    assets.set(assetId, asset);

    res.json({
      success: true,
      assetId,
      approved: compliance.approved,
      riskLevel: compliance.riskLevel,
      checks: compliance.checks?.map(c => ({
        type: c.type,
        status: c.status,
        details: c.verified !== undefined ? { verified: c.verified } : undefined
      })),
      issues: compliance.issues,
      requirements: compliance.requirements,
      reason: compliance.reason
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Tokenize an asset
 */
async function tokenizeAsset(req, res, next) {
  try {
    const { error, value } = tokenizeSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        error: 'Validation Error',
        details: error.details.map(d => d.message)
      });
    }

    const { assetId, tokenSupply, tokenSymbol, blockchain } = value;

    // Get asset
    const asset = assets.get(assetId);
    if (!asset) {
      return res.status(404).json({
        error: 'Asset not found',
        assetId
      });
    }

    // Check if asset has been valuated
    const valuation = valuations.get(assetId);
    if (!valuation) {
      return res.status(400).json({
        error: 'Asset must be valuated before tokenization',
        suggestion: 'POST /api/assets/valuate first'
      });
    }

    // Check compliance status
    if (asset.complianceStatus !== 'approved') {
      return res.status(400).json({
        error: 'Asset must pass compliance check before tokenization',
        currentStatus: asset.complianceStatus || 'not_checked',
        suggestion: 'POST /api/assets/compliance/verify first'
      });
    }

    // Get orchestrator
    const orchestrator = req.app.locals.orchestrator;
    if (!orchestrator) {
      return res.status(503).json({
        error: 'Tokenization service unavailable'
      });
    }

    // Merge tokenization params
    const tokenizationAsset = {
      ...asset,
      tokenSupply: tokenSupply || asset.tokenSupply,
      tokenSymbol: tokenSymbol || asset.tokenSymbol,
      blockchain: blockchain || asset.blockchain || 'ethereum'
    };

    console.log(`🔗 Tokenizing asset: ${asset.name}`);

    // Run tokenization
    const result = await orchestrator.tokenizerAgent.tokenizeAsset(tokenizationAsset, valuation);

    if (!result.success) {
      return res.status(400).json({
        error: 'Tokenization failed',
        details: result.error,
        issues: result.issues
      });
    }

    // Store tokenization record
    tokenizations.set(assetId, result);

    // Update asset status
    asset.status = 'tokenized';
    asset.tokenAddress = result.contractAddress;
    asset.tokenSymbol = result.tokenSymbol;
    asset.updatedAt = new Date().toISOString();
    assets.set(assetId, asset);

    res.json({
      success: true,
      message: 'Asset tokenized successfully',
      assetId,
      token: {
        address: result.contractAddress,
        name: result.tokenName,
        symbol: result.tokenSymbol,
        totalSupply: result.totalSupply,
        pricePerToken: result.pricePerToken,
        blockchain: tokenizationAsset.blockchain
      },
      transaction: {
        hash: result.transactionHash,
        blockNumber: result.blockNumber,
        gasUsed: result.gasUsed
      },
      mode: result.deploymentMode
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Run full tokenization pipeline
 */
async function runPipeline(req, res, next) {
  try {
    const { assetId } = req.body;

    if (!assetId) {
      return res.status(400).json({
        error: 'Missing required field: assetId'
      });
    }

    const asset = assets.get(assetId);
    if (!asset) {
      return res.status(404).json({
        error: 'Asset not found',
        assetId
      });
    }

    const orchestrator = req.app.locals.orchestrator;
    if (!orchestrator) {
      return res.status(503).json({
        error: 'Pipeline service unavailable'
      });
    }

    console.log(`🚀 Running full tokenization pipeline for: ${asset.name}`);

    // Run the complete pipeline
    const pipelineResult = await orchestrator.processTokenizationRequest(asset);

    // Update asset based on pipeline result
    asset.status = pipelineResult.status;
    asset.pipelineResult = pipelineResult;
    asset.updatedAt = new Date().toISOString();

    if (pipelineResult.result) {
      asset.tokenAddress = pipelineResult.result.tokenAddress;
      asset.tokenSymbol = pipelineResult.result.tokenSymbol;
    }

    assets.set(assetId, asset);

    res.json({
      success: pipelineResult.status === 'completed',
      assetId,
      pipeline: {
        status: pipelineResult.status,
        stages: pipelineResult.stages,
        errors: pipelineResult.errors,
        result: pipelineResult.result
      }
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Get asset by ID
 */
async function getAsset(req, res, next) {
  try {
    const { id } = req.params;

    const asset = assets.get(id);
    if (!asset) {
      return res.status(404).json({
        error: 'Asset not found',
        assetId: id
      });
    }

    // Get associated data
    const valuation = valuations.get(id);
    const tokenization = tokenizations.get(id);

    res.json({
      asset,
      valuation: valuation ? {
        fairMarketValue: valuation.fairMarketValue,
        tokenizedValue: valuation.tokenizedValue,
        pricePerToken: valuation.pricePerToken,
        confidenceLevel: valuation.confidenceLevel,
        valuationDate: valuation.valuationDate
      } : null,
      tokenization: tokenization ? {
        contractAddress: tokenization.contractAddress,
        tokenSymbol: tokenization.tokenSymbol,
        totalSupply: tokenization.totalSupply,
        deploymentMode: tokenization.deploymentMode
      } : null
    });
  } catch (err) {
    next(err);
  }
}

/**
 * List all assets
 */
async function listAssets(req, res, next) {
  try {
    const { type, status, limit = 50, offset = 0 } = req.query;

    let assetList = Array.from(assets.values());

    // Filter by type
    if (type) {
      assetList = assetList.filter(a => a.type === type);
    }

    // Filter by status
    if (status) {
      assetList = assetList.filter(a => a.status === status);
    }

    // Sort by created date (newest first)
    assetList.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    // Paginate
    const total = assetList.length;
    assetList = assetList.slice(parseInt(offset), parseInt(offset) + parseInt(limit));

    res.json({
      assets: assetList.map(a => ({
        id: a.id,
        name: a.name,
        type: a.type,
        status: a.status,
        estimatedValue: a.estimatedValue,
        tokenAddress: a.tokenAddress,
        tokenSymbol: a.tokenSymbol,
        createdAt: a.createdAt
      })),
      pagination: {
        total,
        limit: parseInt(limit),
        offset: parseInt(offset),
        hasMore: parseInt(offset) + assetList.length < total
      }
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Delete an asset
 */
async function deleteAsset(req, res, next) {
  try {
    const { id } = req.params;

    const asset = assets.get(id);
    if (!asset) {
      return res.status(404).json({
        error: 'Asset not found',
        assetId: id
      });
    }

    // Check if tokenized (can't delete tokenized assets easily)
    if (asset.status === 'tokenized') {
      return res.status(400).json({
        error: 'Cannot delete tokenized asset',
        message: 'Asset has been tokenized on blockchain'
      });
    }

    // Delete asset and related data
    assets.delete(id);
    valuations.delete(id);
    tokenizations.delete(id);

    res.json({
      success: true,
      message: 'Asset deleted successfully',
      assetId: id
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Get agent status
 */
async function getAgentStatus(req, res, next) {
  try {
    const orchestrator = req.app.locals.orchestrator;

    if (!orchestrator) {
      return res.json({
        status: 'not_initialized',
        agents: {}
      });
    }

    res.json({
      status: 'operational',
      agents: orchestrator.getAgentStatus(),
      stats: {
        totalAssets: assets.size,
        pendingAssets: Array.from(assets.values()).filter(a => a.status === 'pending').length,
        tokenizedAssets: Array.from(assets.values()).filter(a => a.status === 'tokenized').length
      }
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  uploadAsset,
  valuateAsset,
  verifyCompliance,
  tokenizeAsset,
  runPipeline,
  getAsset,
  listAssets,
  deleteAsset,
  getAgentStatus
};
