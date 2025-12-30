/**
 * Orchestrator Agent
 *
 * The master coordinator that delegates tasks to specialized sub-agents.
 * Acts as the central hub for the multi-agent RWA tokenization system.
 */

const { ChatOpenAI } = require('@langchain/openai');
const { HumanMessage, SystemMessage, AIMessage } = require('@langchain/core/messages');
const { ValuationAgent } = require('./valuationAgent');
const { ComplianceAgent } = require('./complianceAgent');
const { TokenizerAgent } = require('./tokenizerAgent');

/**
 * Orchestrator Agent - Coordinates all sub-agents for RWA tokenization
 */
class OrchestratorAgent {
  constructor() {
    this.model = null;
    this.valuationAgent = null;
    this.complianceAgent = null;
    this.tokenizerAgent = null;
    this.initialized = false;
    this.conversationHistory = [];
  }

  /**
   * Initialize the orchestrator and all sub-agents
   */
  async initialize() {
    try {
      // Initialize the LLM
      this.model = new ChatOpenAI({
        modelName: process.env.OPENAI_MODEL || 'gpt-4-turbo-preview',
        temperature: 0.3,
        openAIApiKey: process.env.OPENAI_API_KEY
      });

      // Initialize sub-agents
      this.valuationAgent = new ValuationAgent();
      await this.valuationAgent.initialize();

      this.complianceAgent = new ComplianceAgent();
      await this.complianceAgent.initialize();

      this.tokenizerAgent = new TokenizerAgent();
      await this.tokenizerAgent.initialize();

      this.initialized = true;
      console.log('✅ Orchestrator Agent initialized with all sub-agents');
      return true;
    } catch (error) {
      console.error('❌ Failed to initialize Orchestrator Agent:', error);
      throw error;
    }
  }

  /**
   * System prompt for the orchestrator
   */
  getSystemPrompt() {
    return `You are the Asset Alchemist Orchestrator, an advanced AI coordinator for real-world asset (RWA) tokenization.

Your role is to:
1. Analyze incoming requests for asset tokenization
2. Delegate tasks to specialized sub-agents:
   - VALUATION AGENT: For asset pricing, market analysis, and fair value estimation
   - COMPLIANCE AGENT: For KYC/AML checks, regulatory compliance, and investor verification
   - TOKENIZER AGENT: For smart contract deployment, token minting, and blockchain operations

3. Coordinate the tokenization pipeline:
   a) Asset intake and documentation review
   b) Valuation and pricing
   c) Compliance verification
   d) Token creation and deployment
   e) Post-tokenization monitoring

4. Provide clear status updates and decision reasoning

You must ensure:
- All assets meet regulatory requirements before tokenization
- Valuations are based on verifiable data
- Token structures comply with security token standards (ERC-1400)
- Risk assessments are communicated clearly

Respond with structured JSON when processing requests:
{
  "action": "delegate|respond|error",
  "agent": "valuation|compliance|tokenizer|none",
  "reasoning": "explanation of decision",
  "data": {}
}`;
  }

  /**
   * Process a tokenization request end-to-end
   */
  async processTokenizationRequest(asset) {
    if (!this.initialized) {
      throw new Error('Orchestrator not initialized. Call initialize() first.');
    }

    const pipeline = {
      assetId: asset.id,
      startTime: new Date().toISOString(),
      stages: [],
      status: 'processing',
      errors: []
    };

    try {
      // Stage 1: Asset Intake
      pipeline.stages.push({
        stage: 'intake',
        status: 'completed',
        timestamp: new Date().toISOString(),
        data: { assetType: asset.type, name: asset.name }
      });

      // Stage 2: Valuation
      console.log('📊 Stage 2: Running valuation analysis...');
      const valuation = await this.valuationAgent.valuateAsset(asset);
      pipeline.stages.push({
        stage: 'valuation',
        status: 'completed',
        timestamp: new Date().toISOString(),
        data: valuation
      });

      // Stage 3: Compliance Check
      console.log('🔍 Stage 3: Running compliance verification...');
      const compliance = await this.complianceAgent.verifyCompliance(asset, asset.owner);
      pipeline.stages.push({
        stage: 'compliance',
        status: compliance.approved ? 'completed' : 'failed',
        timestamp: new Date().toISOString(),
        data: compliance
      });

      if (!compliance.approved) {
        pipeline.status = 'compliance_failed';
        pipeline.errors.push({
          stage: 'compliance',
          message: compliance.reason,
          issues: compliance.issues
        });
        return pipeline;
      }

      // Stage 4: Tokenization
      console.log('🔗 Stage 4: Executing tokenization...');
      const tokenization = await this.tokenizerAgent.tokenizeAsset(asset, valuation);
      pipeline.stages.push({
        stage: 'tokenization',
        status: tokenization.success ? 'completed' : 'failed',
        timestamp: new Date().toISOString(),
        data: tokenization
      });

      if (!tokenization.success) {
        pipeline.status = 'tokenization_failed';
        pipeline.errors.push({
          stage: 'tokenization',
          message: tokenization.error
        });
        return pipeline;
      }

      // Pipeline complete
      pipeline.status = 'completed';
      pipeline.endTime = new Date().toISOString();
      pipeline.result = {
        tokenAddress: tokenization.contractAddress,
        tokenSymbol: tokenization.tokenSymbol,
        totalSupply: tokenization.totalSupply,
        valuation: valuation.fairMarketValue,
        transactionHash: tokenization.transactionHash
      };

      console.log('✅ Tokenization pipeline completed successfully');
      return pipeline;

    } catch (error) {
      pipeline.status = 'error';
      pipeline.errors.push({
        stage: 'pipeline',
        message: error.message,
        stack: error.stack
      });
      console.error('❌ Pipeline error:', error);
      return pipeline;
    }
  }

  /**
   * Chat interface for the orchestrator
   */
  async chat(userMessage) {
    if (!this.initialized) {
      throw new Error('Orchestrator not initialized. Call initialize() first.');
    }

    // Build message history
    const messages = [
      new SystemMessage(this.getSystemPrompt()),
      ...this.conversationHistory,
      new HumanMessage(userMessage)
    ];

    try {
      const response = await this.model.invoke(messages);

      // Store conversation history
      this.conversationHistory.push(new HumanMessage(userMessage));
      this.conversationHistory.push(new AIMessage(response.content));

      // Trim history if too long
      if (this.conversationHistory.length > 20) {
        this.conversationHistory = this.conversationHistory.slice(-10);
      }

      // Parse response for delegation
      const parsed = this.parseOrchestratorResponse(response.content);

      // Handle delegation to sub-agents
      if (parsed.action === 'delegate') {
        return await this.handleDelegation(parsed);
      }

      return {
        type: 'response',
        message: response.content,
        parsed
      };
    } catch (error) {
      console.error('Chat error:', error);
      throw error;
    }
  }

  /**
   * Parse orchestrator response for structured commands
   */
  parseOrchestratorResponse(content) {
    try {
      // Try to extract JSON from response
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }
    } catch (e) {
      // Not valid JSON, return as plain text response
    }

    return {
      action: 'respond',
      agent: 'none',
      reasoning: 'Natural language response',
      data: { message: content }
    };
  }

  /**
   * Handle delegation to sub-agents
   */
  async handleDelegation(parsed) {
    const { agent, data } = parsed;

    switch (agent) {
      case 'valuation':
        const valuation = await this.valuationAgent.valuateAsset(data.asset);
        return { type: 'valuation', result: valuation, reasoning: parsed.reasoning };

      case 'compliance':
        const compliance = await this.complianceAgent.verifyCompliance(data.asset, data.owner);
        return { type: 'compliance', result: compliance, reasoning: parsed.reasoning };

      case 'tokenizer':
        const tokenization = await this.tokenizerAgent.tokenizeAsset(data.asset, data.valuation);
        return { type: 'tokenization', result: tokenization, reasoning: parsed.reasoning };

      default:
        return { type: 'unknown', reasoning: parsed.reasoning };
    }
  }

  /**
   * Get status of all sub-agents
   */
  getAgentStatus() {
    return {
      orchestrator: this.initialized ? 'ready' : 'not_initialized',
      valuation: this.valuationAgent?.initialized ? 'ready' : 'not_initialized',
      compliance: this.complianceAgent?.initialized ? 'ready' : 'not_initialized',
      tokenizer: this.tokenizerAgent?.initialized ? 'ready' : 'not_initialized'
    };
  }

  /**
   * Get pipeline stages for an asset type
   */
  getPipelineStages(assetType) {
    const baseStages = [
      { id: 'intake', name: 'Asset Intake', description: 'Document upload and initial review' },
      { id: 'valuation', name: 'Valuation', description: 'AI-powered market value assessment' },
      { id: 'compliance', name: 'Compliance Check', description: 'KYC/AML and regulatory verification' },
      { id: 'tokenization', name: 'Tokenization', description: 'Smart contract deployment and minting' },
      { id: 'listing', name: 'Listing', description: 'Token listing on exchanges or marketplaces' }
    ];

    // Add asset-type specific stages
    if (assetType === 'real_estate') {
      baseStages.splice(2, 0, {
        id: 'title_verification',
        name: 'Title Verification',
        description: 'Property title and ownership verification'
      });
    } else if (assetType === 'art') {
      baseStages.splice(2, 0, {
        id: 'provenance',
        name: 'Provenance Check',
        description: 'Authentication and ownership history verification'
      });
    }

    return baseStages;
  }
}

module.exports = { OrchestratorAgent };
