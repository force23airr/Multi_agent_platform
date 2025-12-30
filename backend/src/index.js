/**
 * Asset Alchemist - Backend Server Entry Point
 *
 * Multi-agent RWA tokenization platform powered by LangChain.js
 */

require('dotenv').config({ path: './config/.env' });

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');

// Import routes
const assetRoutes = require('./routes/assetRoutes');

// Import agents for initialization
const { OrchestratorAgent } = require('./agents/orchestratorAgent');

// Create Express app
const app = express();

// =============================================================================
// MIDDLEWARE CONFIGURATION
// =============================================================================

// Security headers
app.use(helmet());

// CORS configuration
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Request logging
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Limit each IP to 100 requests per windowMs
  message: {
    error: 'Too many requests, please try again later.',
    retryAfter: '15 minutes'
  }
});
app.use('/api/', limiter);

// =============================================================================
// HEALTH CHECK & INFO ENDPOINTS
// =============================================================================

app.get('/', (req, res) => {
  res.json({
    name: 'Asset Alchemist API',
    version: '1.0.0',
    description: 'Autonomous RWA Tokenization Agent Platform',
    status: 'operational',
    endpoints: {
      health: '/health',
      api: '/api/assets',
      docs: '/api/docs'
    }
  });
});

app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || 'development',
    agents: {
      orchestrator: 'ready',
      valuation: 'ready',
      compliance: 'ready',
      tokenizer: 'ready'
    }
  });
});

// =============================================================================
// API ROUTES
// =============================================================================

// Asset management and tokenization routes
app.use('/api/assets', assetRoutes);

// API documentation endpoint
app.get('/api/docs', (req, res) => {
  res.json({
    openapi: '3.0.0',
    info: {
      title: 'Asset Alchemist API',
      version: '1.0.0',
      description: 'API for autonomous RWA tokenization'
    },
    endpoints: [
      {
        method: 'POST',
        path: '/api/assets/upload',
        description: 'Upload a new asset for tokenization',
        body: {
          name: 'string',
          type: 'real_estate | art | commodity | receivable',
          description: 'string',
          documents: 'array',
          estimatedValue: 'number'
        }
      },
      {
        method: 'POST',
        path: '/api/assets/valuate',
        description: 'Get AI-powered valuation for an asset',
        body: { assetId: 'string' }
      },
      {
        method: 'POST',
        path: '/api/assets/tokenize',
        description: 'Tokenize an approved asset on blockchain',
        body: {
          assetId: 'string',
          tokenSupply: 'number',
          tokenSymbol: 'string'
        }
      },
      {
        method: 'GET',
        path: '/api/assets/:id',
        description: 'Get asset details by ID'
      },
      {
        method: 'GET',
        path: '/api/assets',
        description: 'List all assets with optional filters'
      },
      {
        method: 'POST',
        path: '/api/assets/compliance/verify',
        description: 'Run compliance verification on an asset'
      }
    ]
  });
});

// =============================================================================
// ERROR HANDLING
// =============================================================================

// 404 handler
app.use((req, res, next) => {
  res.status(404).json({
    error: 'Not Found',
    message: `Route ${req.method} ${req.path} not found`,
    availableEndpoints: ['/', '/health', '/api/assets', '/api/docs']
  });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('Error:', err);

  // Handle specific error types
  if (err.name === 'ValidationError') {
    return res.status(400).json({
      error: 'Validation Error',
      message: err.message,
      details: err.details
    });
  }

  if (err.name === 'UnauthorizedError') {
    return res.status(401).json({
      error: 'Unauthorized',
      message: 'Invalid or missing authentication'
    });
  }

  // Default error response
  res.status(err.status || 500).json({
    error: err.name || 'Internal Server Error',
    message: process.env.NODE_ENV === 'production'
      ? 'An unexpected error occurred'
      : err.message,
    ...(process.env.NODE_ENV !== 'production' && { stack: err.stack })
  });
});

// =============================================================================
// SERVER INITIALIZATION
// =============================================================================

const PORT = process.env.PORT || 3001;

async function startServer() {
  try {
    // Initialize the orchestrator agent
    console.log('🔮 Initializing Asset Alchemist agents...');
    const orchestrator = new OrchestratorAgent();
    await orchestrator.initialize();
    console.log('✅ Agents initialized successfully');

    // Make orchestrator available to routes
    app.locals.orchestrator = orchestrator;

    // Start the server
    app.listen(PORT, () => {
      console.log(`
╔═══════════════════════════════════════════════════════════════╗
║                                                               ║
║   🔮 ASSET ALCHEMIST - RWA Tokenization Platform             ║
║                                                               ║
║   Server running on http://localhost:${PORT}                    ║
║   Environment: ${process.env.NODE_ENV || 'development'}                              ║
║                                                               ║
║   Agents Status:                                              ║
║   ├── Orchestrator: ✅ Ready                                  ║
║   ├── Valuation:    ✅ Ready                                  ║
║   ├── Compliance:   ✅ Ready                                  ║
║   └── Tokenizer:    ✅ Ready                                  ║
║                                                               ║
╚═══════════════════════════════════════════════════════════════╝
      `);
    });
  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
}

// Handle graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received. Shutting down gracefully...');
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('SIGINT received. Shutting down gracefully...');
  process.exit(0);
});

// Start the server
startServer();

module.exports = app; // Export for testing
