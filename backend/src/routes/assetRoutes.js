/**
 * Asset Routes
 *
 * Express router for asset management and tokenization endpoints.
 */

const express = require('express');
const router = express.Router();

// Import controller
const assetController = require('../controllers/assetController');

// =============================================================================
// ASSET MANAGEMENT ROUTES
// =============================================================================

/**
 * @route   POST /api/assets/upload
 * @desc    Upload a new asset for tokenization
 * @access  Public (should be authenticated in production)
 */
router.post('/upload', assetController.uploadAsset);

/**
 * @route   GET /api/assets
 * @desc    List all assets with optional filters
 * @access  Public
 * @query   type - Filter by asset type (real_estate, art, commodity, receivable)
 * @query   status - Filter by status (pending, valuated, tokenized)
 * @query   limit - Number of results (default: 50)
 * @query   offset - Pagination offset (default: 0)
 */
router.get('/', assetController.listAssets);

/**
 * @route   GET /api/assets/status
 * @desc    Get agent system status
 * @access  Public
 */
router.get('/status', assetController.getAgentStatus);

/**
 * @route   GET /api/assets/:id
 * @desc    Get asset details by ID
 * @access  Public
 */
router.get('/:id', assetController.getAsset);

/**
 * @route   DELETE /api/assets/:id
 * @desc    Delete an asset (only if not tokenized)
 * @access  Public (should be authenticated in production)
 */
router.delete('/:id', assetController.deleteAsset);

// =============================================================================
// VALUATION ROUTES
// =============================================================================

/**
 * @route   POST /api/assets/valuate
 * @desc    Get AI-powered valuation for an asset
 * @access  Public
 * @body    { assetId: string }
 */
router.post('/valuate', assetController.valuateAsset);

// =============================================================================
// COMPLIANCE ROUTES
// =============================================================================

/**
 * @route   POST /api/assets/compliance/verify
 * @desc    Run compliance verification on an asset
 * @access  Public
 * @body    { assetId: string, owner?: object }
 */
router.post('/compliance/verify', assetController.verifyCompliance);

// =============================================================================
// TOKENIZATION ROUTES
// =============================================================================

/**
 * @route   POST /api/assets/tokenize
 * @desc    Tokenize an approved asset on blockchain
 * @access  Public (should be authenticated in production)
 * @body    { assetId: string, tokenSupply?: number, tokenSymbol?: string, blockchain?: string }
 */
router.post('/tokenize', assetController.tokenizeAsset);

/**
 * @route   POST /api/assets/pipeline
 * @desc    Run full tokenization pipeline (valuation + compliance + tokenization)
 * @access  Public
 * @body    { assetId: string }
 */
router.post('/pipeline', assetController.runPipeline);

// =============================================================================
// ERROR HANDLING MIDDLEWARE
// =============================================================================

// Route-specific error handler
router.use((err, req, res, next) => {
  console.error('Asset route error:', err);

  // Handle specific error types
  if (err.name === 'CastError') {
    return res.status(400).json({
      error: 'Invalid ID format',
      message: 'The provided ID is not valid'
    });
  }

  if (err.code === 11000) {
    return res.status(409).json({
      error: 'Duplicate Entry',
      message: 'An asset with this identifier already exists'
    });
  }

  // Pass to global error handler
  next(err);
});

module.exports = router;
