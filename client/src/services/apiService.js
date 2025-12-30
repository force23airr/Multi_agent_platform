/**
 * API Service
 *
 * Client-side API calls to the Asset Alchemist backend.
 */

import axios from 'axios';

// API Base URL
const API_BASE_URL = process.env.REACT_APP_API_URL || '/api';

// Create axios instance with defaults
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json'
  },
  timeout: 60000 // 60 second timeout for long operations
});

// Request interceptor
api.interceptors.request.use(
  (config) => {
    // Add auth token if available
    const token = localStorage.getItem('auth_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor
api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    // Handle specific error cases
    if (error.response) {
      const { status, data } = error.response;

      switch (status) {
        case 401:
          // Unauthorized - clear auth and redirect
          localStorage.removeItem('auth_token');
          window.location.href = '/';
          break;
        case 429:
          // Rate limited
          console.warn('Rate limited. Please wait before making more requests.');
          break;
        case 503:
          // Service unavailable
          console.error('Service temporarily unavailable');
          break;
        default:
          break;
      }

      return Promise.reject(data || error);
    }

    return Promise.reject(error);
  }
);

// =============================================================================
// API SERVICE METHODS
// =============================================================================

export const apiService = {
  // ---------------------------------------------------------------------------
  // ASSET MANAGEMENT
  // ---------------------------------------------------------------------------

  /**
   * Upload a new asset for tokenization
   */
  async uploadAsset(assetData) {
    return api.post('/assets/upload', assetData);
  },

  /**
   * Get asset by ID
   */
  async getAsset(assetId) {
    return api.get(`/assets/${assetId}`);
  },

  /**
   * List all assets with optional filters
   */
  async listAssets(params = {}) {
    return api.get('/assets', { params });
  },

  /**
   * Delete an asset
   */
  async deleteAsset(assetId) {
    return api.delete(`/assets/${assetId}`);
  },

  // ---------------------------------------------------------------------------
  // VALUATION
  // ---------------------------------------------------------------------------

  /**
   * Get AI valuation for an asset
   */
  async valuateAsset(assetId) {
    return api.post('/assets/valuate', { assetId });
  },

  // ---------------------------------------------------------------------------
  // COMPLIANCE
  // ---------------------------------------------------------------------------

  /**
   * Run compliance verification
   */
  async verifyCompliance(assetId, owner = null) {
    return api.post('/assets/compliance/verify', { assetId, owner });
  },

  // ---------------------------------------------------------------------------
  // TOKENIZATION
  // ---------------------------------------------------------------------------

  /**
   * Tokenize an asset
   */
  async tokenizeAsset(assetId, options = {}) {
    return api.post('/assets/tokenize', { assetId, ...options });
  },

  /**
   * Run full tokenization pipeline
   */
  async runPipeline(assetId) {
    return api.post('/assets/pipeline', { assetId });
  },

  // ---------------------------------------------------------------------------
  // SYSTEM
  // ---------------------------------------------------------------------------

  /**
   * Get agent system status
   */
  async getAgentStatus() {
    return api.get('/assets/status');
  },

  /**
   * Health check
   */
  async healthCheck() {
    return axios.get('/health');
  },

  /**
   * Get API documentation
   */
  async getApiDocs() {
    return api.get('/docs');
  }
};

// =============================================================================
// BLOCKCHAIN UTILITIES
// =============================================================================

export const blockchainService = {
  /**
   * Connect to MetaMask wallet
   */
  async connectWallet() {
    if (typeof window.ethereum === 'undefined') {
      throw new Error('MetaMask is not installed');
    }

    const accounts = await window.ethereum.request({
      method: 'eth_requestAccounts'
    });

    return accounts[0];
  },

  /**
   * Get connected wallet address
   */
  async getWalletAddress() {
    if (typeof window.ethereum === 'undefined') {
      return null;
    }

    const accounts = await window.ethereum.request({
      method: 'eth_accounts'
    });

    return accounts[0] || null;
  },

  /**
   * Get wallet balance
   */
  async getBalance(address) {
    if (typeof window.ethereum === 'undefined') {
      return null;
    }

    const balance = await window.ethereum.request({
      method: 'eth_getBalance',
      params: [address, 'latest']
    });

    // Convert from wei to ETH
    return parseInt(balance, 16) / 1e18;
  },

  /**
   * Get current chain ID
   */
  async getChainId() {
    if (typeof window.ethereum === 'undefined') {
      return null;
    }

    const chainId = await window.ethereum.request({
      method: 'eth_chainId'
    });

    return parseInt(chainId, 16);
  },

  /**
   * Switch to a specific chain
   */
  async switchChain(chainId) {
    if (typeof window.ethereum === 'undefined') {
      throw new Error('MetaMask is not installed');
    }

    try {
      await window.ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: `0x${chainId.toString(16)}` }]
      });
    } catch (error) {
      // Chain not added, try to add it
      if (error.code === 4902) {
        // Would add chain config here
        throw new Error('Please add this network to MetaMask');
      }
      throw error;
    }
  },

  /**
   * Sign a message
   */
  async signMessage(message) {
    if (typeof window.ethereum === 'undefined') {
      throw new Error('MetaMask is not installed');
    }

    const accounts = await window.ethereum.request({
      method: 'eth_accounts'
    });

    if (!accounts[0]) {
      throw new Error('No wallet connected');
    }

    const signature = await window.ethereum.request({
      method: 'personal_sign',
      params: [message, accounts[0]]
    });

    return signature;
  }
};

// =============================================================================
// WEBSOCKET SERVICE (for real-time updates)
// =============================================================================

export class WebSocketService {
  constructor(url) {
    this.url = url || `ws://${window.location.host}/ws`;
    this.ws = null;
    this.listeners = new Map();
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 5;
  }

  connect() {
    this.ws = new WebSocket(this.url);

    this.ws.onopen = () => {
      console.log('WebSocket connected');
      this.reconnectAttempts = 0;
    };

    this.ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        const listeners = this.listeners.get(data.type) || [];
        listeners.forEach(callback => callback(data.payload));
      } catch (e) {
        console.error('WebSocket message parse error:', e);
      }
    };

    this.ws.onclose = () => {
      console.log('WebSocket disconnected');
      this.attemptReconnect();
    };

    this.ws.onerror = (error) => {
      console.error('WebSocket error:', error);
    };
  }

  attemptReconnect() {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 30000);
      setTimeout(() => this.connect(), delay);
    }
  }

  subscribe(eventType, callback) {
    if (!this.listeners.has(eventType)) {
      this.listeners.set(eventType, []);
    }
    this.listeners.get(eventType).push(callback);
  }

  unsubscribe(eventType, callback) {
    const listeners = this.listeners.get(eventType) || [];
    const index = listeners.indexOf(callback);
    if (index > -1) {
      listeners.splice(index, 1);
    }
  }

  send(type, payload) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type, payload }));
    }
  }

  disconnect() {
    if (this.ws) {
      this.ws.close();
    }
  }
}

export default apiService;
