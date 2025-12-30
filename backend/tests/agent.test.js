/**
 * Agent Tests
 *
 * Unit and integration tests for the AI agent system.
 */

// Mock environment variables
process.env.OPENAI_API_KEY = 'test-key';
process.env.NODE_ENV = 'test';

// Import test utilities
const request = require('supertest');

// Mock LangChain
jest.mock('@langchain/openai', () => ({
  ChatOpenAI: jest.fn().mockImplementation(() => ({
    invoke: jest.fn().mockResolvedValue({
      content: JSON.stringify({
        fairMarketValue: 500000,
        tokenizedValue: 425000,
        pricePerToken: 0.425,
        confidenceLevel: 'medium',
        methodology: 'Comparable Sales Analysis'
      })
    })
  }))
}));

// =============================================================================
// VALUATION AGENT TESTS
// =============================================================================

describe('ValuationAgent', () => {
  let ValuationAgent;
  let agent;

  beforeAll(() => {
    // Import after mocking
    const { ValuationAgent: VA } = require('../src/agents/valuationAgent');
    ValuationAgent = VA;
  });

  beforeEach(async () => {
    agent = new ValuationAgent();
    await agent.initialize();
  });

  describe('initialization', () => {
    test('should initialize successfully', () => {
      expect(agent.initialized).toBe(true);
      expect(agent.model).toBeDefined();
    });

    test('should have pricing models for all asset types', () => {
      expect(agent.pricingModels.real_estate).toBeDefined();
      expect(agent.pricingModels.art).toBeDefined();
      expect(agent.pricingModels.commodity).toBeDefined();
      expect(agent.pricingModels.receivable).toBeDefined();
    });
  });

  describe('valuateAsset', () => {
    const mockAsset = {
      id: 'test-asset-1',
      name: 'Test Property',
      type: 'real_estate',
      estimatedValue: 500000,
      location: '123 Test St, Test City',
      tokenSupply: 1000000
    };

    test('should return valuation with required fields', async () => {
      const valuation = await agent.valuateAsset(mockAsset);

      expect(valuation).toHaveProperty('fairMarketValue');
      expect(valuation).toHaveProperty('tokenizedValue');
      expect(valuation).toHaveProperty('confidenceLevel');
      expect(valuation).toHaveProperty('assetId', mockAsset.id);
      expect(valuation).toHaveProperty('valuationDate');
    });

    test('should throw error if not initialized', async () => {
      const uninitializedAgent = new ValuationAgent();

      await expect(uninitializedAgent.valuateAsset(mockAsset))
        .rejects.toThrow('Valuation Agent not initialized');
    });
  });

  describe('quickEstimate', () => {
    test('should return quick estimate for real estate', async () => {
      const asset = { type: 'real_estate', estimatedValue: 100000 };
      const estimate = await agent.quickEstimate(asset);

      expect(estimate.quickEstimate).toBe(true);
      expect(estimate.fairMarketValue).toBe(100000);
      expect(estimate.confidenceLevel).toBe('low');
    });

    test('should apply adjustment for art', async () => {
      const asset = { type: 'art', estimatedValue: 100000 };
      const estimate = await agent.quickEstimate(asset);

      expect(estimate.fairMarketValue).toBe(85000); // 0.85 adjustment
    });
  });
});

// =============================================================================
// COMPLIANCE AGENT TESTS
// =============================================================================

describe('ComplianceAgent', () => {
  let ComplianceAgent;
  let agent;

  beforeAll(() => {
    const { ComplianceAgent: CA } = require('../src/agents/complianceAgent');
    ComplianceAgent = CA;
  });

  beforeEach(async () => {
    agent = new ComplianceAgent();
    await agent.initialize();
  });

  describe('initialization', () => {
    test('should initialize successfully', () => {
      expect(agent.initialized).toBe(true);
    });

    test('should have jurisdiction rules', () => {
      expect(agent.jurisdictionRules.US).toBeDefined();
      expect(agent.jurisdictionRules.EU).toBeDefined();
    });
  });

  describe('runKYCCheck', () => {
    test('should return pending status when owner not provided', async () => {
      const result = await agent.runKYCCheck(null);

      expect(result.status).toBe('pending');
      expect(result.verified).toBe(false);
      expect(result.requiredDocuments).toContain('government_id');
    });

    test('should return verified when documents provided', async () => {
      const owner = {
        documents: {
          governmentId: 'doc-123',
          proofOfAddress: 'doc-456'
        }
      };

      const result = await agent.runKYCCheck(owner);

      expect(result.status).toBe('verified');
      expect(result.verified).toBe(true);
    });
  });

  describe('checkAccreditedInvestor', () => {
    test('should verify accredited status by income', async () => {
      const owner = {
        jurisdiction: 'US',
        annualIncome: 250000
      };

      const result = await agent.checkAccreditedInvestor(owner);

      expect(result.accredited).toBe(true);
      expect(result.qualifyingCriteria).toContain('income_threshold');
    });

    test('should verify accredited status by net worth', async () => {
      const owner = {
        jurisdiction: 'US',
        netWorth: 1500000
      };

      const result = await agent.checkAccreditedInvestor(owner);

      expect(result.accredited).toBe(true);
      expect(result.qualifyingCriteria).toContain('net_worth_threshold');
    });

    test('should return not accredited for low income/net worth', async () => {
      const owner = {
        jurisdiction: 'US',
        annualIncome: 50000,
        netWorth: 100000
      };

      const result = await agent.checkAccreditedInvestor(owner);

      expect(result.accredited).toBe(false);
    });
  });

  describe('runSanctionsScreening', () => {
    test('should return clear for normal addresses', async () => {
      const owner = {
        walletAddress: '0x1234567890123456789012345678901234567890',
        email: 'test@example.com',
        jurisdiction: 'US'
      };

      const result = await agent.runSanctionsScreening(owner);

      expect(result.clear).toBe(true);
      expect(result.status).toBe('clear');
    });

    test('should flag high-risk jurisdictions', async () => {
      const owner = {
        walletAddress: '0x1234567890123456789012345678901234567890',
        jurisdiction: 'KP' // North Korea
      };

      const result = await agent.runSanctionsScreening(owner);

      expect(result.status).toBe('review');
      expect(result.highRiskJurisdiction).toBe(true);
    });
  });
});

// =============================================================================
// TOKENIZER AGENT TESTS
// =============================================================================

describe('TokenizerAgent', () => {
  let TokenizerAgent;
  let agent;

  beforeAll(() => {
    const { TokenizerAgent: TA } = require('../src/agents/tokenizerAgent');
    TokenizerAgent = TA;
  });

  beforeEach(async () => {
    agent = new TokenizerAgent();
    await agent.initialize();
  });

  describe('initialization', () => {
    test('should initialize successfully', () => {
      expect(agent.initialized).toBe(true);
    });
  });

  describe('validateTokenConfig', () => {
    test('should validate correct config', () => {
      const config = {
        tokenName: 'Test Token',
        tokenSymbol: 'TEST',
        totalSupply: 1000000
      };

      const result = agent.validateTokenConfig(config);

      expect(result.valid).toBe(true);
      expect(result.issues).toHaveLength(0);
    });

    test('should reject missing token name', () => {
      const config = {
        tokenSymbol: 'TEST',
        totalSupply: 1000000
      };

      const result = agent.validateTokenConfig(config);

      expect(result.valid).toBe(false);
      expect(result.issues).toContain('Token name is required');
    });

    test('should reject invalid symbol', () => {
      const config = {
        tokenName: 'Test Token',
        tokenSymbol: 'toolong',
        totalSupply: 1000000
      };

      const result = agent.validateTokenConfig(config);

      expect(result.valid).toBe(false);
    });
  });

  describe('simulateDeployment', () => {
    test('should return simulated deployment result', async () => {
      const config = {
        tokenName: 'Test Token',
        tokenSymbol: 'TEST',
        totalSupply: 1000000
      };

      const result = await agent.simulateDeployment(config);

      expect(result.simulated).toBe(true);
      expect(result.contractAddress).toMatch(/^0x/);
      expect(result.transactionHash).toBeDefined();
    });
  });

  describe('generateFallbackConfig', () => {
    test('should generate config for real estate', () => {
      const asset = {
        id: 'test-1',
        name: 'Test Property',
        type: 'real_estate',
        tokenSupply: 1000000
      };
      const valuation = { valuationDate: new Date().toISOString() };

      const config = agent.generateFallbackConfig(asset, valuation);

      expect(config.tokenSymbol).toMatch(/^RE/);
      expect(config.totalSupply).toBe(1000000);
      expect(config.standard).toBe('ERC-1400');
    });
  });
});

// =============================================================================
// ORCHESTRATOR AGENT TESTS
// =============================================================================

describe('OrchestratorAgent', () => {
  let OrchestratorAgent;
  let orchestrator;

  beforeAll(() => {
    const { OrchestratorAgent: OA } = require('../src/agents/orchestratorAgent');
    OrchestratorAgent = OA;
  });

  beforeEach(async () => {
    orchestrator = new OrchestratorAgent();
    await orchestrator.initialize();
  });

  describe('initialization', () => {
    test('should initialize all sub-agents', () => {
      expect(orchestrator.initialized).toBe(true);
      expect(orchestrator.valuationAgent).toBeDefined();
      expect(orchestrator.complianceAgent).toBeDefined();
      expect(orchestrator.tokenizerAgent).toBeDefined();
    });
  });

  describe('getAgentStatus', () => {
    test('should return status of all agents', () => {
      const status = orchestrator.getAgentStatus();

      expect(status.orchestrator).toBe('ready');
      expect(status.valuation).toBe('ready');
      expect(status.compliance).toBe('ready');
      expect(status.tokenizer).toBe('ready');
    });
  });

  describe('getPipelineStages', () => {
    test('should return base stages', () => {
      const stages = orchestrator.getPipelineStages('commodity');

      expect(stages.length).toBeGreaterThanOrEqual(5);
      expect(stages[0].id).toBe('intake');
      expect(stages.find(s => s.id === 'tokenization')).toBeDefined();
    });

    test('should add title verification for real estate', () => {
      const stages = orchestrator.getPipelineStages('real_estate');

      expect(stages.find(s => s.id === 'title_verification')).toBeDefined();
    });

    test('should add provenance check for art', () => {
      const stages = orchestrator.getPipelineStages('art');

      expect(stages.find(s => s.id === 'provenance')).toBeDefined();
    });
  });
});

// =============================================================================
// INTEGRATION TESTS
// =============================================================================

describe('Integration Tests', () => {
  let app;

  beforeAll(async () => {
    // Import app after mocking
    app = require('../src/index');
  });

  describe('API Endpoints', () => {
    test('GET / should return API info', async () => {
      const response = await request(app).get('/');

      expect(response.status).toBe(200);
      expect(response.body.name).toBe('Asset Alchemist API');
    });

    test('GET /health should return health status', async () => {
      const response = await request(app).get('/health');

      expect(response.status).toBe(200);
      expect(response.body.status).toBe('healthy');
    });

    test('GET /api/docs should return API documentation', async () => {
      const response = await request(app).get('/api/docs');

      expect(response.status).toBe(200);
      expect(response.body.endpoints).toBeDefined();
    });
  });
});
