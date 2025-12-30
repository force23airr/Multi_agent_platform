/**
 * Valuation Agent
 *
 * Specialized AI agent for asset valuation using market data,
 * comparable analysis, and ML-powered pricing models.
 */

const { ChatOpenAI } = require('@langchain/openai');
const { HumanMessage, SystemMessage } = require('@langchain/core/messages');
const axios = require('axios');

/**
 * Valuation Agent - AI-powered asset pricing and market analysis
 */
class ValuationAgent {
  constructor() {
    this.model = null;
    this.initialized = false;
    this.pricingModels = {};
  }

  /**
   * Initialize the valuation agent
   */
  async initialize() {
    try {
      this.model = new ChatOpenAI({
        modelName: process.env.OPENAI_MODEL || 'gpt-4-turbo-preview',
        temperature: 0.2, // Lower temperature for more consistent valuations
        openAIApiKey: process.env.OPENAI_API_KEY
      });

      // Initialize pricing model configurations
      this.pricingModels = {
        real_estate: {
          factors: ['location', 'sqft', 'bedrooms', 'bathrooms', 'yearBuilt', 'condition', 'amenities'],
          comparableRadius: 5, // miles
          dataSource: 'zillow'
        },
        art: {
          factors: ['artist', 'medium', 'size', 'provenance', 'condition', 'rarity', 'period'],
          auctionHistory: true,
          dataSource: 'artnet'
        },
        commodity: {
          factors: ['type', 'purity', 'weight', 'storage', 'certification'],
          spotPricing: true,
          dataSource: 'bloomberg'
        },
        receivable: {
          factors: ['debtor', 'amount', 'dueDate', 'creditRating', 'collateral'],
          discountRate: 0.08,
          dataSource: 'internal'
        }
      };

      this.initialized = true;
      console.log('✅ Valuation Agent initialized');
      return true;
    } catch (error) {
      console.error('❌ Failed to initialize Valuation Agent:', error);
      throw error;
    }
  }

  /**
   * System prompt for valuation analysis
   */
  getSystemPrompt() {
    return `You are an expert asset valuation analyst specializing in real-world assets for tokenization.

Your expertise includes:
- Real estate appraisal using comparable sales analysis (CSA)
- Art and collectibles valuation with provenance assessment
- Commodity pricing using spot markets and futures
- Receivables and invoice factoring valuation

For each asset, you must:
1. Analyze all available data points
2. Apply appropriate valuation methodologies
3. Consider market conditions and trends
4. Account for illiquidity discounts (typically 15-30% for tokenized assets)
5. Provide confidence intervals

Output your valuation in this JSON format:
{
  "fairMarketValue": number,
  "currency": "USD",
  "methodology": "string describing approach",
  "comparables": [array of comparable assets used],
  "adjustments": [array of adjustments applied],
  "confidenceLevel": "high|medium|low",
  "confidenceInterval": { "low": number, "high": number },
  "liquidityDiscount": number,
  "tokenizedValue": number,
  "pricePerToken": number,
  "marketAnalysis": "brief market context",
  "risks": [array of valuation risks],
  "dataQuality": "assessment of input data quality"
}`;
  }

  /**
   * Valuate an asset
   */
  async valuateAsset(asset) {
    if (!this.initialized) {
      throw new Error('Valuation Agent not initialized');
    }

    console.log(`📊 Valuating asset: ${asset.name} (${asset.type})`);

    try {
      // Gather market data
      const marketData = await this.gatherMarketData(asset);

      // Get comparables
      const comparables = await this.findComparables(asset);

      // Build valuation prompt
      const valuationPrompt = this.buildValuationPrompt(asset, marketData, comparables);

      // Get AI valuation
      const messages = [
        new SystemMessage(this.getSystemPrompt()),
        new HumanMessage(valuationPrompt)
      ];

      const response = await this.model.invoke(messages);

      // Parse and validate response
      const valuation = this.parseValuationResponse(response.content, asset);

      // Add metadata
      valuation.assetId = asset.id;
      valuation.assetType = asset.type;
      valuation.valuationDate = new Date().toISOString();
      valuation.validUntil = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(); // 30 days

      console.log(`✅ Valuation complete: $${valuation.fairMarketValue.toLocaleString()}`);
      return valuation;

    } catch (error) {
      console.error('❌ Valuation error:', error);
      throw error;
    }
  }

  /**
   * Gather market data from external sources
   */
  async gatherMarketData(asset) {
    const marketData = {
      timestamp: new Date().toISOString(),
      sources: []
    };

    try {
      // Get crypto market data for baseline
      const cryptoData = await this.getCryptoMarketData();
      marketData.crypto = cryptoData;
      marketData.sources.push('coingecko');

      // Asset-specific data
      switch (asset.type) {
        case 'real_estate':
          marketData.realEstate = await this.getRealEstateData(asset);
          marketData.sources.push('property_api');
          break;
        case 'art':
          marketData.art = await this.getArtMarketData(asset);
          marketData.sources.push('art_api');
          break;
        case 'commodity':
          marketData.commodity = await this.getCommodityPrices(asset);
          marketData.sources.push('commodity_api');
          break;
      }

      return marketData;
    } catch (error) {
      console.warn('⚠️ Partial market data gathered:', error.message);
      return marketData;
    }
  }

  /**
   * Get crypto market data from CoinGecko
   */
  async getCryptoMarketData() {
    try {
      // Mock data for development - replace with actual API call
      return {
        eth: { usd: 3200, change24h: 2.5 },
        btc: { usd: 67000, change24h: 1.2 },
        usdc: { usd: 1.0, change24h: 0.01 },
        totalMarketCap: 2.5e12,
        defiTVL: 85e9
      };
    } catch (error) {
      console.warn('Failed to fetch crypto data:', error.message);
      return null;
    }
  }

  /**
   * Get real estate market data
   */
  async getRealEstateData(asset) {
    // Mock implementation - integrate with Zillow, Redfin, etc.
    return {
      medianPrice: asset.location ? 450000 : 500000,
      pricePerSqft: 350,
      daysOnMarket: 45,
      inventoryLevel: 'low',
      marketTrend: 'appreciating',
      appreciation12m: 0.08
    };
  }

  /**
   * Get art market data
   */
  async getArtMarketData(asset) {
    // Mock implementation - integrate with Artnet, Christie's, etc.
    return {
      artistMarketIndex: 1.15,
      recentAuctionResults: [],
      marketSegment: asset.artist ? 'contemporary' : 'modern',
      demandLevel: 'strong'
    };
  }

  /**
   * Get commodity prices
   */
  async getCommodityPrices(asset) {
    // Mock implementation - integrate with Bloomberg, Reuters, etc.
    return {
      goldSpot: 2350,
      silverSpot: 28.50,
      oilWTI: 78.50,
      relevantPrice: 2350
    };
  }

  /**
   * Find comparable assets for valuation
   */
  async findComparables(asset) {
    // Mock implementation - would query database or external APIs
    const comparables = [];

    switch (asset.type) {
      case 'real_estate':
        comparables.push(
          { address: '123 Similar St', price: asset.estimatedValue * 0.95, sqft: 2000, soldDate: '2024-01-15' },
          { address: '456 Nearby Ave', price: asset.estimatedValue * 1.05, sqft: 2200, soldDate: '2024-02-20' },
          { address: '789 Market Rd', price: asset.estimatedValue * 1.02, sqft: 2100, soldDate: '2024-03-10' }
        );
        break;
      case 'art':
        comparables.push(
          { title: 'Similar Work 1', artist: asset.artist || 'Unknown', price: asset.estimatedValue * 0.9, date: '2023-11' },
          { title: 'Similar Work 2', artist: asset.artist || 'Unknown', price: asset.estimatedValue * 1.1, date: '2024-01' }
        );
        break;
    }

    return comparables;
  }

  /**
   * Build the valuation prompt
   */
  buildValuationPrompt(asset, marketData, comparables) {
    return `Please provide a comprehensive valuation for the following asset:

ASSET DETAILS:
- Name: ${asset.name}
- Type: ${asset.type}
- Description: ${asset.description || 'Not provided'}
- Estimated Value (owner): $${asset.estimatedValue?.toLocaleString() || 'Not provided'}
- Location: ${asset.location || 'Not specified'}
- Additional Details: ${JSON.stringify(asset.details || {}, null, 2)}

MARKET DATA:
${JSON.stringify(marketData, null, 2)}

COMPARABLE ASSETS:
${JSON.stringify(comparables, null, 2)}

TOKENIZATION PARAMETERS:
- Target token supply: ${asset.tokenSupply || 1000000}
- Blockchain: ${asset.blockchain || 'Ethereum'}

Please analyze this asset and provide your valuation in the specified JSON format. Consider:
1. Apply appropriate methodology for ${asset.type} assets
2. Account for tokenization liquidity premium/discount
3. Factor in current market conditions
4. Provide realistic confidence intervals`;
  }

  /**
   * Parse and validate valuation response
   */
  parseValuationResponse(content, asset) {
    try {
      // Extract JSON from response
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const valuation = JSON.parse(jsonMatch[0]);

        // Validate required fields
        if (!valuation.fairMarketValue || typeof valuation.fairMarketValue !== 'number') {
          throw new Error('Invalid fairMarketValue in valuation');
        }

        // Add computed fields if missing
        if (!valuation.pricePerToken && asset.tokenSupply) {
          valuation.pricePerToken = valuation.tokenizedValue / asset.tokenSupply;
        }

        return valuation;
      }
    } catch (parseError) {
      console.warn('Failed to parse valuation JSON, using fallback:', parseError.message);
    }

    // Fallback valuation
    const estimatedValue = asset.estimatedValue || 1000000;
    const liquidityDiscount = 0.15;

    return {
      fairMarketValue: estimatedValue,
      currency: 'USD',
      methodology: 'Fallback - Owner estimate with standard adjustments',
      comparables: [],
      adjustments: ['Standard market adjustment'],
      confidenceLevel: 'low',
      confidenceInterval: {
        low: estimatedValue * 0.7,
        high: estimatedValue * 1.3
      },
      liquidityDiscount,
      tokenizedValue: estimatedValue * (1 - liquidityDiscount),
      pricePerToken: (estimatedValue * (1 - liquidityDiscount)) / (asset.tokenSupply || 1000000),
      marketAnalysis: 'Unable to perform detailed analysis - using owner estimate',
      risks: ['Limited data availability', 'No comparable analysis performed'],
      dataQuality: 'insufficient'
    };
  }

  /**
   * Quick estimate without full AI analysis
   */
  async quickEstimate(asset) {
    const baseValue = asset.estimatedValue || 100000;
    const adjustments = {
      real_estate: 1.0,
      art: 0.85,
      commodity: 0.95,
      receivable: 0.90
    };

    const adjustedValue = baseValue * (adjustments[asset.type] || 0.9);
    const liquidityDiscount = 0.15;

    return {
      quickEstimate: true,
      fairMarketValue: adjustedValue,
      tokenizedValue: adjustedValue * (1 - liquidityDiscount),
      confidenceLevel: 'low',
      note: 'Quick estimate - full valuation recommended before tokenization'
    };
  }

  /**
   * Validate an existing valuation
   */
  async validateValuation(valuation, asset) {
    const issues = [];

    // Check age of valuation
    const valuationAge = Date.now() - new Date(valuation.valuationDate).getTime();
    const maxAge = 30 * 24 * 60 * 60 * 1000; // 30 days

    if (valuationAge > maxAge) {
      issues.push({
        severity: 'high',
        issue: 'Valuation is stale',
        detail: `Valuation is ${Math.floor(valuationAge / (24 * 60 * 60 * 1000))} days old`
      });
    }

    // Check confidence level
    if (valuation.confidenceLevel === 'low') {
      issues.push({
        severity: 'medium',
        issue: 'Low confidence valuation',
        detail: 'Consider gathering more data for accurate pricing'
      });
    }

    // Check data quality
    if (valuation.dataQuality === 'insufficient') {
      issues.push({
        severity: 'high',
        issue: 'Insufficient data quality',
        detail: 'Valuation based on limited data'
      });
    }

    return {
      valid: issues.filter(i => i.severity === 'high').length === 0,
      issues,
      recommendation: issues.length > 0 ? 'Re-valuation recommended' : 'Valuation acceptable'
    };
  }
}

module.exports = { ValuationAgent };
