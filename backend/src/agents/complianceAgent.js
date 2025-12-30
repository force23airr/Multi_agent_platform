/**
 * Compliance Agent
 *
 * Specialized AI agent for KYC/AML verification, regulatory compliance,
 * and investor accreditation checks.
 */

const { ChatOpenAI } = require('@langchain/openai');
const { HumanMessage, SystemMessage } = require('@langchain/core/messages');
const axios = require('axios');

/**
 * Compliance Agent - KYC/AML and regulatory compliance verification
 */
class ComplianceAgent {
  constructor() {
    this.model = null;
    this.initialized = false;
    this.jurisdictionRules = {};
    this.sanctionsList = new Set();
  }

  /**
   * Initialize the compliance agent
   */
  async initialize() {
    try {
      this.model = new ChatOpenAI({
        modelName: process.env.OPENAI_MODEL || 'gpt-4-turbo-preview',
        temperature: 0.1, // Very low temperature for compliance decisions
        openAIApiKey: process.env.OPENAI_API_KEY
      });

      // Initialize jurisdiction rules
      this.jurisdictionRules = {
        US: {
          requiresAccreditation: true,
          accreditedInvestorThreshold: {
            income: 200000, // Individual income
            jointIncome: 300000,
            netWorth: 1000000
          },
          regulations: ['SEC', 'FinCEN', 'State Blue Sky Laws'],
          restrictedStates: ['NY'], // BitLicense states
          tokenStandard: 'ERC-1400',
          holdingPeriod: 365 // days for Reg D
        },
        EU: {
          requiresAccreditation: false,
          regulations: ['MiCA', 'GDPR', 'AMLD6'],
          restrictedCountries: [],
          tokenStandard: 'ERC-1400',
          prospectusThreshold: 8000000 // EUR
        },
        UK: {
          requiresAccreditation: true,
          regulations: ['FCA', 'AML'],
          tokenStandard: 'ERC-1400'
        },
        APAC: {
          regulations: ['Varies by country'],
          restrictedCountries: ['CN', 'KP'],
          tokenStandard: 'ERC-1400'
        }
      };

      // Mock sanctions list - in production, use OFAC, UN, EU lists
      this.sanctionsList = new Set([
        // Add sanctioned addresses/entities
      ]);

      this.initialized = true;
      console.log('✅ Compliance Agent initialized');
      return true;
    } catch (error) {
      console.error('❌ Failed to initialize Compliance Agent:', error);
      throw error;
    }
  }

  /**
   * System prompt for compliance analysis
   */
  getSystemPrompt() {
    return `You are an expert compliance officer specializing in tokenized securities and real-world assets.

Your responsibilities:
1. KYC (Know Your Customer) verification
2. AML (Anti-Money Laundering) screening
3. Accredited investor verification (Rule 501 of Reg D)
4. Jurisdiction-specific regulatory compliance
5. Sanctions screening (OFAC, UN, EU)
6. Transaction monitoring for suspicious activity

You must be STRICT and CONSERVATIVE in compliance decisions. When in doubt, flag for manual review.

Required checks for tokenization:
- [ ] Identity verification
- [ ] Proof of address
- [ ] Source of funds
- [ ] Accredited investor status (if required)
- [ ] Sanctions screening
- [ ] PEP (Politically Exposed Person) check
- [ ] Jurisdiction eligibility

Output your compliance decision in this JSON format:
{
  "approved": boolean,
  "riskLevel": "low|medium|high|critical",
  "kycStatus": "verified|pending|failed",
  "amlStatus": "clear|flagged|blocked",
  "accreditedInvestor": boolean | null,
  "sanctionsCheck": "clear|match|review",
  "pepStatus": "clear|match|review",
  "jurisdictionEligible": boolean,
  "issues": [array of compliance issues found],
  "requirements": [array of additional requirements],
  "restrictions": [array of trading restrictions],
  "reason": "explanation of decision",
  "expirationDate": "ISO date when verification expires",
  "nextReviewDate": "ISO date for next review"
}`;
  }

  /**
   * Verify compliance for an asset and owner
   */
  async verifyCompliance(asset, owner) {
    if (!this.initialized) {
      throw new Error('Compliance Agent not initialized');
    }

    console.log(`🔍 Running compliance check for asset: ${asset.name}`);

    try {
      const complianceResult = {
        assetId: asset.id,
        ownerId: owner?.id,
        timestamp: new Date().toISOString(),
        checks: []
      };

      // Run all compliance checks
      const [kycResult, amlResult, accreditationResult, sanctionsResult, jurisdictionResult] =
        await Promise.all([
          this.runKYCCheck(owner),
          this.runAMLCheck(owner, asset),
          this.checkAccreditedInvestor(owner),
          this.runSanctionsScreening(owner),
          this.checkJurisdictionEligibility(owner, asset)
        ]);

      complianceResult.checks = [
        { type: 'kyc', ...kycResult },
        { type: 'aml', ...amlResult },
        { type: 'accreditation', ...accreditationResult },
        { type: 'sanctions', ...sanctionsResult },
        { type: 'jurisdiction', ...jurisdictionResult }
      ];

      // Use AI to make final compliance decision
      const aiDecision = await this.getAIComplianceDecision(complianceResult, asset, owner);

      // Merge AI decision with check results
      const finalResult = {
        ...complianceResult,
        ...aiDecision,
        approved: this.determineApproval(complianceResult.checks, aiDecision)
      };

      console.log(`✅ Compliance check complete: ${finalResult.approved ? 'APPROVED' : 'REJECTED'}`);
      return finalResult;

    } catch (error) {
      console.error('❌ Compliance check error:', error);
      return {
        approved: false,
        error: error.message,
        reason: 'Compliance check failed due to system error',
        requiresManualReview: true
      };
    }
  }

  /**
   * Run KYC verification
   */
  async runKYCCheck(owner) {
    // Mock KYC check - integrate with Jumio, Onfido, SumSub, etc.
    if (!owner) {
      return {
        status: 'pending',
        verified: false,
        reason: 'Owner information not provided',
        requiredDocuments: ['government_id', 'proof_of_address', 'selfie']
      };
    }

    // Simulate KYC verification
    const hasRequiredDocs = owner.documents?.governmentId && owner.documents?.proofOfAddress;

    return {
      status: hasRequiredDocs ? 'verified' : 'pending',
      verified: hasRequiredDocs,
      verificationDate: hasRequiredDocs ? new Date().toISOString() : null,
      expirationDate: hasRequiredDocs
        ? new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString()
        : null,
      requiredDocuments: hasRequiredDocs ? [] : ['government_id', 'proof_of_address'],
      provider: 'internal',
      confidence: hasRequiredDocs ? 0.95 : 0
    };
  }

  /**
   * Run AML screening
   */
  async runAMLCheck(owner, asset) {
    // Mock AML check - integrate with Chainalysis, Elliptic, etc.
    const riskFactors = [];

    // Check transaction patterns
    if (asset.estimatedValue > 1000000) {
      riskFactors.push({
        factor: 'high_value_transaction',
        severity: 'medium',
        detail: 'Transaction exceeds $1M threshold'
      });
    }

    // Check source of funds
    if (!owner?.sourceOfFunds) {
      riskFactors.push({
        factor: 'unknown_source_of_funds',
        severity: 'high',
        detail: 'Source of funds not documented'
      });
    }

    // Determine AML status
    const highRiskFactors = riskFactors.filter(f => f.severity === 'high');
    const status = highRiskFactors.length > 0 ? 'flagged' : 'clear';

    return {
      status,
      riskLevel: highRiskFactors.length > 0 ? 'high' : riskFactors.length > 0 ? 'medium' : 'low',
      riskFactors,
      screeningDate: new Date().toISOString(),
      provider: 'internal',
      requiresEnhancedDueDiligence: highRiskFactors.length > 0
    };
  }

  /**
   * Check accredited investor status
   */
  async checkAccreditedInvestor(owner) {
    if (!owner) {
      return {
        status: 'unknown',
        accredited: null,
        reason: 'Owner information not provided'
      };
    }

    const jurisdiction = owner.jurisdiction || 'US';
    const rules = this.jurisdictionRules[jurisdiction] || this.jurisdictionRules.US;

    if (!rules.requiresAccreditation) {
      return {
        status: 'not_required',
        accredited: null,
        reason: `Accreditation not required in ${jurisdiction}`
      };
    }

    // Check accreditation criteria
    const criteria = [];

    if (owner.annualIncome >= rules.accreditedInvestorThreshold.income) {
      criteria.push('income_threshold');
    }

    if (owner.netWorth >= rules.accreditedInvestorThreshold.netWorth) {
      criteria.push('net_worth_threshold');
    }

    if (owner.professionalCertifications?.includes('Series 7') ||
        owner.professionalCertifications?.includes('Series 65')) {
      criteria.push('professional_certification');
    }

    const isAccredited = criteria.length > 0;

    return {
      status: isAccredited ? 'verified' : 'not_accredited',
      accredited: isAccredited,
      qualifyingCriteria: criteria,
      verificationMethod: 'self_certification', // Could be 'third_party_verification'
      verificationDate: new Date().toISOString(),
      expirationDate: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString() // 90 days
    };
  }

  /**
   * Run sanctions screening
   */
  async runSanctionsScreening(owner) {
    // Mock sanctions check - integrate with OFAC, UN, EU lists
    if (!owner) {
      return {
        status: 'pending',
        clear: false,
        reason: 'Cannot screen without owner information'
      };
    }

    // Check against sanctions list
    const isSanctioned = this.sanctionsList.has(owner.walletAddress) ||
                         this.sanctionsList.has(owner.email);

    // Check high-risk jurisdictions
    const highRiskJurisdictions = ['KP', 'IR', 'SY', 'CU'];
    const isHighRiskJurisdiction = highRiskJurisdictions.includes(owner.jurisdiction);

    return {
      status: isSanctioned ? 'match' : isHighRiskJurisdiction ? 'review' : 'clear',
      clear: !isSanctioned && !isHighRiskJurisdiction,
      listsChecked: ['OFAC_SDN', 'UN_Consolidated', 'EU_Sanctions'],
      screeningDate: new Date().toISOString(),
      matchDetails: isSanctioned ? ['Potential match found'] : [],
      highRiskJurisdiction: isHighRiskJurisdiction
    };
  }

  /**
   * Check jurisdiction eligibility
   */
  async checkJurisdictionEligibility(owner, asset) {
    const jurisdiction = owner?.jurisdiction || 'UNKNOWN';
    const rules = this.jurisdictionRules[jurisdiction];

    if (!rules) {
      return {
        eligible: false,
        jurisdiction,
        reason: `Unsupported jurisdiction: ${jurisdiction}`,
        supportedJurisdictions: Object.keys(this.jurisdictionRules)
      };
    }

    // Check restricted states/countries
    const isRestricted = rules.restrictedStates?.includes(owner?.state) ||
                         rules.restrictedCountries?.includes(jurisdiction);

    return {
      eligible: !isRestricted,
      jurisdiction,
      regulations: rules.regulations,
      tokenStandard: rules.tokenStandard,
      restrictions: isRestricted ? [`Restricted in ${owner?.state || jurisdiction}`] : [],
      holdingPeriod: rules.holdingPeriod || 0,
      requirements: rules.requiresAccreditation ? ['Accredited investor status required'] : []
    };
  }

  /**
   * Get AI compliance decision
   */
  async getAIComplianceDecision(complianceResult, asset, owner) {
    const prompt = `Analyze the following compliance check results and provide a final decision:

ASSET:
- Name: ${asset.name}
- Type: ${asset.type}
- Value: $${asset.estimatedValue?.toLocaleString()}

OWNER:
- Jurisdiction: ${owner?.jurisdiction || 'Unknown'}
- Wallet: ${owner?.walletAddress || 'Not provided'}

COMPLIANCE CHECKS:
${JSON.stringify(complianceResult.checks, null, 2)}

Provide your compliance decision in the specified JSON format.`;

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
      console.warn('Failed to parse AI compliance decision:', e.message);
    }

    // Fallback decision
    return {
      riskLevel: 'medium',
      reason: 'AI analysis inconclusive - manual review recommended',
      requiresManualReview: true
    };
  }

  /**
   * Determine final approval status
   */
  determineApproval(checks, aiDecision) {
    // Must pass all critical checks
    const kycCheck = checks.find(c => c.type === 'kyc');
    const sanctionsCheck = checks.find(c => c.type === 'sanctions');
    const jurisdictionCheck = checks.find(c => c.type === 'jurisdiction');

    if (!kycCheck?.verified) return false;
    if (sanctionsCheck?.status === 'match') return false;
    if (!jurisdictionCheck?.eligible) return false;

    // AI can override for edge cases
    if (aiDecision.approved === false) return false;

    // Check for high risk
    if (aiDecision.riskLevel === 'critical') return false;

    return true;
  }

  /**
   * Monitor a transaction for suspicious activity
   */
  async monitorTransaction(transaction) {
    const flags = [];

    // Check transaction patterns
    if (transaction.amount > 10000) {
      flags.push({
        type: 'large_transaction',
        severity: 'info',
        detail: 'Transaction exceeds $10,000 reporting threshold'
      });
    }

    // Check velocity
    if (transaction.transactionsLast24h > 10) {
      flags.push({
        type: 'high_velocity',
        severity: 'medium',
        detail: 'Unusual transaction frequency detected'
      });
    }

    // Check counterparty
    if (this.sanctionsList.has(transaction.counterparty)) {
      flags.push({
        type: 'sanctioned_counterparty',
        severity: 'critical',
        detail: 'Counterparty on sanctions list'
      });
    }

    return {
      transactionId: transaction.id,
      monitored: true,
      flags,
      riskLevel: flags.some(f => f.severity === 'critical') ? 'critical' :
                 flags.some(f => f.severity === 'high') ? 'high' :
                 flags.some(f => f.severity === 'medium') ? 'medium' : 'low',
      action: flags.some(f => f.severity === 'critical') ? 'block' :
              flags.some(f => f.severity === 'high') ? 'review' : 'allow'
    };
  }

  /**
   * Generate compliance report
   */
  async generateComplianceReport(assetId, complianceResult) {
    return {
      reportId: `CR-${Date.now()}`,
      assetId,
      generatedAt: new Date().toISOString(),
      summary: {
        overallStatus: complianceResult.approved ? 'COMPLIANT' : 'NON-COMPLIANT',
        riskLevel: complianceResult.riskLevel,
        checksPerformed: complianceResult.checks?.length || 0,
        issuesFound: complianceResult.issues?.length || 0
      },
      details: complianceResult,
      recommendations: this.generateRecommendations(complianceResult),
      disclaimer: 'This report is for informational purposes only and does not constitute legal advice.'
    };
  }

  /**
   * Generate recommendations based on compliance result
   */
  generateRecommendations(complianceResult) {
    const recommendations = [];

    if (!complianceResult.approved) {
      recommendations.push({
        priority: 'high',
        action: 'Address compliance issues before proceeding',
        issues: complianceResult.issues
      });
    }

    if (complianceResult.riskLevel === 'high' || complianceResult.riskLevel === 'medium') {
      recommendations.push({
        priority: 'medium',
        action: 'Implement enhanced monitoring for this asset',
        detail: 'Consider additional due diligence measures'
      });
    }

    return recommendations;
  }
}

module.exports = { ComplianceAgent };
