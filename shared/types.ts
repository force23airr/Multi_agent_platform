/**
 * Asset Alchemist - Shared TypeScript Types
 *
 * Common type definitions used across backend, frontend, and contracts.
 */

// =============================================================================
// ENUMS
// =============================================================================

/**
 * Supported asset types for tokenization
 */
export enum AssetType {
  REAL_ESTATE = 'real_estate',
  ART = 'art',
  COMMODITY = 'commodity',
  RECEIVABLE = 'receivable'
}

/**
 * Asset lifecycle status
 */
export enum AssetStatus {
  PENDING = 'pending',
  VALUATED = 'valuated',
  COMPLIANCE_APPROVED = 'compliance_approved',
  COMPLIANCE_FAILED = 'compliance_failed',
  TOKENIZED = 'tokenized',
  LISTED = 'listed'
}

/**
 * Supported blockchain networks
 */
export enum Blockchain {
  ETHEREUM = 'ethereum',
  POLYGON = 'polygon',
  BASE = 'base',
  SOLANA = 'solana'
}

/**
 * Compliance risk levels
 */
export enum RiskLevel {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical'
}

/**
 * Valuation confidence levels
 */
export enum ConfidenceLevel {
  HIGH = 'high',
  MEDIUM = 'medium',
  LOW = 'low'
}

/**
 * Agent types in the system
 */
export enum AgentType {
  ORCHESTRATOR = 'orchestrator',
  VALUATION = 'valuation',
  COMPLIANCE = 'compliance',
  TOKENIZER = 'tokenizer'
}

// =============================================================================
// CORE INTERFACES
// =============================================================================

/**
 * Asset owner information
 */
export interface AssetOwner {
  id?: string;
  email?: string;
  walletAddress?: string;
  jurisdiction?: string;
  annualIncome?: number;
  netWorth?: number;
  sourceOfFunds?: string;
  accreditedInvestor?: boolean;
  documents?: {
    governmentId?: string;
    proofOfAddress?: string;
  };
}

/**
 * Asset document (legal, compliance, etc.)
 */
export interface AssetDocument {
  name: string;
  type: string;
  url: string;
  hash?: string;
  uploadedAt?: string;
}

/**
 * Main asset interface
 */
export interface Asset {
  id: string;
  name: string;
  type: AssetType;
  description?: string;
  estimatedValue: number;
  location?: string;
  status: AssetStatus;
  complianceStatus?: string;
  tokenSymbol?: string;
  tokenSupply?: number;
  tokenAddress?: string;
  blockchain?: Blockchain;
  documents?: AssetDocument[];
  details?: Record<string, unknown>;
  owner?: AssetOwner;
  pipelineResult?: PipelineResult;
  createdAt: string;
  updatedAt: string;
}

// =============================================================================
// VALUATION INTERFACES
// =============================================================================

/**
 * Confidence interval for valuations
 */
export interface ConfidenceInterval {
  low: number;
  high: number;
}

/**
 * Comparable asset used in valuation
 */
export interface Comparable {
  id?: string;
  address?: string;
  title?: string;
  price: number;
  sqft?: number;
  soldDate?: string;
  artist?: string;
}

/**
 * Asset valuation result
 */
export interface Valuation {
  assetId: string;
  assetType: AssetType;
  fairMarketValue: number;
  tokenizedValue: number;
  pricePerToken?: number;
  currency: string;
  methodology: string;
  comparables: Comparable[];
  adjustments: string[];
  confidenceLevel: ConfidenceLevel;
  confidenceInterval: ConfidenceInterval;
  liquidityDiscount: number;
  marketAnalysis?: string;
  risks: string[];
  dataQuality: string;
  valuationDate: string;
  validUntil: string;
}

// =============================================================================
// COMPLIANCE INTERFACES
// =============================================================================

/**
 * Individual compliance check result
 */
export interface ComplianceCheck {
  type: 'kyc' | 'aml' | 'accreditation' | 'sanctions' | 'jurisdiction';
  status: 'verified' | 'pending' | 'failed' | 'clear' | 'flagged' | 'review';
  verified?: boolean;
  details?: Record<string, unknown>;
}

/**
 * Compliance issue found during verification
 */
export interface ComplianceIssue {
  severity: 'low' | 'medium' | 'high' | 'critical';
  issue: string;
  detail?: string;
}

/**
 * Full compliance verification result
 */
export interface ComplianceResult {
  assetId: string;
  ownerId?: string;
  timestamp: string;
  approved: boolean;
  riskLevel: RiskLevel;
  checks: ComplianceCheck[];
  issues?: ComplianceIssue[];
  requirements?: string[];
  restrictions?: string[];
  reason?: string;
  requiresManualReview?: boolean;
}

// =============================================================================
// TOKENIZATION INTERFACES
// =============================================================================

/**
 * Token partition (for ERC-1400)
 */
export interface TokenPartition {
  name: string;
  bytes32: string;
}

/**
 * Token transfer restrictions
 */
export interface TransferRestrictions {
  whitelist: boolean;
  lockupPeriod: number;
  maxHolders: number;
}

/**
 * Token document reference
 */
export interface TokenDocument {
  name: string;
  uri: string;
  hash: string;
}

/**
 * Token configuration for deployment
 */
export interface TokenConfig {
  tokenName: string;
  tokenSymbol: string;
  totalSupply: number;
  decimals: number;
  standard: 'ERC-1400' | 'ERC-3643' | 'ERC-20';
  partitions: TokenPartition[];
  controllers: string[];
  transferRestrictions: TransferRestrictions;
  documents: TokenDocument[];
  metadata: {
    assetType: string;
    assetId: string;
    jurisdiction: string;
    valuationDate: string;
    valuationAmount?: number;
  };
}

/**
 * Tokenization result
 */
export interface TokenizationResult {
  success: boolean;
  contractAddress?: string;
  tokenName?: string;
  tokenSymbol?: string;
  totalSupply?: number;
  pricePerToken?: number;
  transactionHash?: string;
  blockNumber?: number;
  gasUsed?: string;
  deploymentMode?: 'simulated' | 'testnet' | 'mainnet';
  tokenConfig?: TokenConfig;
  error?: string;
  issues?: string[];
}

// =============================================================================
// PIPELINE INTERFACES
// =============================================================================

/**
 * Pipeline stage result
 */
export interface PipelineStage {
  stage: 'intake' | 'valuation' | 'compliance' | 'tokenization' | 'listing';
  status: 'pending' | 'processing' | 'completed' | 'failed';
  timestamp: string;
  data?: Valuation | ComplianceResult | TokenizationResult | Record<string, unknown>;
}

/**
 * Pipeline error
 */
export interface PipelineError {
  stage: string;
  message: string;
  issues?: string[];
  stack?: string;
}

/**
 * Full tokenization pipeline result
 */
export interface PipelineResult {
  assetId: string;
  startTime: string;
  endTime?: string;
  status: 'processing' | 'completed' | 'compliance_failed' | 'tokenization_failed' | 'error';
  stages: PipelineStage[];
  errors: PipelineError[];
  result?: {
    tokenAddress: string;
    tokenSymbol: string;
    totalSupply: number;
    valuation: number;
    transactionHash: string;
  };
}

// =============================================================================
// API INTERFACES
// =============================================================================

/**
 * Standard API response
 */
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

/**
 * Pagination parameters
 */
export interface PaginationParams {
  limit?: number;
  offset?: number;
}

/**
 * Paginated response
 */
export interface PaginatedResponse<T> {
  items: T[];
  pagination: {
    total: number;
    limit: number;
    offset: number;
    hasMore: boolean;
  };
}

/**
 * Asset upload request
 */
export interface AssetUploadRequest {
  name: string;
  type: AssetType;
  description?: string;
  estimatedValue: number;
  location?: string;
  tokenSymbol?: string;
  tokenSupply?: number;
  blockchain?: Blockchain;
  documents?: AssetDocument[];
  details?: Record<string, unknown>;
  owner?: AssetOwner;
}

/**
 * Asset upload response
 */
export interface AssetUploadResponse {
  success: boolean;
  message: string;
  asset: {
    id: string;
    name: string;
    type: AssetType;
    status: AssetStatus;
    estimatedValue: number;
  };
  nextSteps: string[];
}

/**
 * Tokenize request
 */
export interface TokenizeRequest {
  assetId: string;
  tokenSupply?: number;
  tokenSymbol?: string;
  blockchain?: Blockchain;
}

/**
 * Agent status
 */
export interface AgentStatus {
  orchestrator: 'ready' | 'not_initialized';
  valuation: 'ready' | 'not_initialized';
  compliance: 'ready' | 'not_initialized';
  tokenizer: 'ready' | 'not_initialized';
}

/**
 * System status response
 */
export interface SystemStatus {
  status: 'operational' | 'degraded' | 'not_initialized';
  agents: AgentStatus;
  stats?: {
    totalAssets: number;
    pendingAssets: number;
    tokenizedAssets: number;
  };
}

// =============================================================================
// BLOCKCHAIN INTERFACES
// =============================================================================

/**
 * Transaction receipt
 */
export interface TransactionReceipt {
  hash: string;
  blockNumber: number;
  gasUsed: string;
  status: 'success' | 'failed';
}

/**
 * Chain configuration
 */
export interface ChainConfig {
  chainId: number;
  name: string;
  rpcUrl: string;
  explorer: string;
  currency: string;
}

/**
 * Wallet connection state
 */
export interface WalletState {
  connected: boolean;
  address?: string;
  chainId?: number;
  balance?: string;
}

// =============================================================================
// UTILITY TYPES
// =============================================================================

/**
 * Make all properties optional recursively
 */
export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P];
};

/**
 * Extract the type of array elements
 */
export type ArrayElement<T> = T extends (infer U)[] ? U : never;

/**
 * Omit properties from a type
 */
export type OmitStrict<T, K extends keyof T> = Pick<T, Exclude<keyof T, K>>;

// =============================================================================
// CONSTANTS
// =============================================================================

export const SUPPORTED_CHAINS: ChainConfig[] = [
  {
    chainId: 1,
    name: 'Ethereum Mainnet',
    rpcUrl: 'https://eth.llamarpc.com',
    explorer: 'https://etherscan.io',
    currency: 'ETH'
  },
  {
    chainId: 11155111,
    name: 'Sepolia Testnet',
    rpcUrl: 'https://sepolia.infura.io/v3/',
    explorer: 'https://sepolia.etherscan.io',
    currency: 'ETH'
  },
  {
    chainId: 137,
    name: 'Polygon Mainnet',
    rpcUrl: 'https://polygon-rpc.com',
    explorer: 'https://polygonscan.com',
    currency: 'MATIC'
  },
  {
    chainId: 8453,
    name: 'Base Mainnet',
    rpcUrl: 'https://mainnet.base.org',
    explorer: 'https://basescan.org',
    currency: 'ETH'
  }
];

export const TOKEN_STANDARDS = {
  'ERC-1400': 'Security Token Standard with partitions and controllers',
  'ERC-3643': 'T-REX Token for permissioned transfers',
  'ERC-20': 'Basic fungible token standard'
} as const;

export const JURISDICTIONS = {
  US: 'United States',
  EU: 'European Union',
  UK: 'United Kingdom',
  APAC: 'Asia Pacific'
} as const;
