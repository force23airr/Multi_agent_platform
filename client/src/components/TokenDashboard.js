import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { apiService } from '../services/apiService';

// Status Badge Component
function StatusBadge({ status }) {
  const statusStyles = {
    pending: 'badge-pending',
    valuated: 'badge-info',
    compliance_approved: 'badge-success',
    compliance_failed: 'badge-danger',
    tokenized: 'badge-success',
    listed: 'badge-success'
  };

  return (
    <span className={`badge ${statusStyles[status] || 'badge-pending'}`}>
      {status?.replace('_', ' ')}
    </span>
  );
}

// Asset Card Component
function AssetCard({ asset, onAction }) {
  return (
    <div className="card card-hover">
      <div className="flex items-start justify-between mb-4">
        <div>
          <h3 className="text-lg font-semibold text-white">{asset.name}</h3>
          <p className="text-sm text-gray-400 capitalize">{asset.type?.replace('_', ' ')}</p>
        </div>
        <StatusBadge status={asset.status} />
      </div>

      <div className="space-y-2 mb-4">
        <div className="flex justify-between text-sm">
          <span className="text-gray-400">Estimated Value:</span>
          <span className="text-white">${asset.estimatedValue?.toLocaleString()}</span>
        </div>
        {asset.tokenSymbol && (
          <div className="flex justify-between text-sm">
            <span className="text-gray-400">Token:</span>
            <span className="text-indigo-400">{asset.tokenSymbol}</span>
          </div>
        )}
        {asset.tokenAddress && (
          <div className="flex justify-between text-sm">
            <span className="text-gray-400">Contract:</span>
            <span className="text-white font-mono text-xs">
              {asset.tokenAddress.slice(0, 10)}...{asset.tokenAddress.slice(-8)}
            </span>
          </div>
        )}
      </div>

      <div className="flex space-x-2">
        {asset.status === 'pending' && (
          <button
            onClick={() => onAction('valuate', asset.id)}
            className="btn-secondary flex-1 text-sm"
          >
            Valuate
          </button>
        )}
        {asset.status === 'valuated' && (
          <button
            onClick={() => onAction('compliance', asset.id)}
            className="btn-secondary flex-1 text-sm"
          >
            Verify Compliance
          </button>
        )}
        {asset.status === 'compliance_approved' && (
          <button
            onClick={() => onAction('tokenize', asset.id)}
            className="btn-primary flex-1 text-sm"
          >
            Tokenize
          </button>
        )}
        {asset.status === 'tokenized' && (
          <a
            href={`https://sepolia.etherscan.io/address/${asset.tokenAddress}`}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-outline flex-1 text-sm text-center"
          >
            View on Explorer
          </a>
        )}
        <button
          onClick={() => onAction('view', asset.id)}
          className="btn-secondary text-sm"
        >
          Details
        </button>
      </div>
    </div>
  );
}

// Asset Details Modal
function AssetDetailsModal({ asset, valuation, tokenization, onClose }) {
  if (!asset) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70" onClick={onClose} />
      <div className="relative bg-gray-800 rounded-xl max-w-2xl w-full max-h-[80vh] overflow-y-auto">
        <div className="p-6">
          <div className="flex items-start justify-between mb-6">
            <div>
              <h2 className="text-2xl font-bold text-white">{asset.name}</h2>
              <p className="text-gray-400 capitalize">{asset.type?.replace('_', ' ')}</p>
            </div>
            <button onClick={onClose} className="text-gray-400 hover:text-white">
              ✕
            </button>
          </div>

          {/* Asset Info */}
          <div className="space-y-6">
            <section>
              <h3 className="text-lg font-semibold text-white mb-3">Asset Information</h3>
              <div className="bg-gray-700/50 rounded-lg p-4 space-y-2">
                <div className="flex justify-between">
                  <span className="text-gray-400">ID:</span>
                  <span className="text-white font-mono text-sm">{asset.id}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Status:</span>
                  <StatusBadge status={asset.status} />
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Estimated Value:</span>
                  <span className="text-white">${asset.estimatedValue?.toLocaleString()}</span>
                </div>
                {asset.location && (
                  <div className="flex justify-between">
                    <span className="text-gray-400">Location:</span>
                    <span className="text-white">{asset.location}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-gray-400">Created:</span>
                  <span className="text-white">{new Date(asset.createdAt).toLocaleDateString()}</span>
                </div>
              </div>
            </section>

            {/* Valuation Info */}
            {valuation && (
              <section>
                <h3 className="text-lg font-semibold text-white mb-3">Valuation</h3>
                <div className="bg-gray-700/50 rounded-lg p-4 space-y-2">
                  <div className="flex justify-between">
                    <span className="text-gray-400">Fair Market Value:</span>
                    <span className="text-white">${valuation.fairMarketValue?.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Tokenized Value:</span>
                    <span className="text-white">${valuation.tokenizedValue?.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Price Per Token:</span>
                    <span className="text-white">${valuation.pricePerToken?.toFixed(4)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Confidence:</span>
                    <span className={`capitalize ${
                      valuation.confidenceLevel === 'high' ? 'text-green-400' :
                      valuation.confidenceLevel === 'medium' ? 'text-yellow-400' :
                      'text-red-400'
                    }`}>
                      {valuation.confidenceLevel}
                    </span>
                  </div>
                </div>
              </section>
            )}

            {/* Token Info */}
            {tokenization && (
              <section>
                <h3 className="text-lg font-semibold text-white mb-3">Token Details</h3>
                <div className="bg-gray-700/50 rounded-lg p-4 space-y-2">
                  <div className="flex justify-between">
                    <span className="text-gray-400">Symbol:</span>
                    <span className="text-indigo-400 font-bold">{tokenization.tokenSymbol}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Total Supply:</span>
                    <span className="text-white">{tokenization.totalSupply?.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Contract:</span>
                    <span className="text-white font-mono text-xs break-all">
                      {tokenization.contractAddress}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Mode:</span>
                    <span className="text-white capitalize">{tokenization.deploymentMode}</span>
                  </div>
                </div>
              </section>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// Filter Tabs Component
function FilterTabs({ activeFilter, onFilterChange }) {
  const filters = [
    { value: 'all', label: 'All Assets' },
    { value: 'pending', label: 'Pending' },
    { value: 'valuated', label: 'Valuated' },
    { value: 'tokenized', label: 'Tokenized' }
  ];

  return (
    <div className="flex space-x-2">
      {filters.map((filter) => (
        <button
          key={filter.value}
          onClick={() => onFilterChange(filter.value)}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeFilter === filter.value
              ? 'bg-indigo-600 text-white'
              : 'bg-gray-700 text-gray-400 hover:text-white'
          }`}
        >
          {filter.label}
        </button>
      ))}
    </div>
  );
}

// Main Token Dashboard Component
function TokenDashboard() {
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [selectedAsset, setSelectedAsset] = useState(null);
  const [assetDetails, setAssetDetails] = useState({ valuation: null, tokenization: null });
  const [actionLoading, setActionLoading] = useState(null);

  // Fetch assets
  useEffect(() => {
    fetchAssets();
  }, [filter]);

  const fetchAssets = async () => {
    setLoading(true);
    try {
      const params = filter !== 'all' ? { status: filter } : {};
      const response = await apiService.listAssets(params);
      setAssets(response.assets || []);
    } catch (error) {
      console.error('Failed to fetch assets:', error);
    } finally {
      setLoading(false);
    }
  };

  // Handle asset actions
  const handleAction = async (action, assetId) => {
    setActionLoading(assetId);

    try {
      switch (action) {
        case 'valuate':
          await apiService.valuateAsset(assetId);
          break;
        case 'compliance':
          await apiService.verifyCompliance(assetId);
          break;
        case 'tokenize':
          await apiService.tokenizeAsset(assetId);
          break;
        case 'view':
          const details = await apiService.getAsset(assetId);
          setSelectedAsset(details.asset);
          setAssetDetails({
            valuation: details.valuation,
            tokenization: details.tokenization
          });
          return;
        default:
          break;
      }
      // Refresh assets after action
      await fetchAssets();
    } catch (error) {
      console.error('Action failed:', error);
    } finally {
      setActionLoading(null);
    }
  };

  // Stats
  const stats = {
    total: assets.length,
    pending: assets.filter(a => a.status === 'pending').length,
    tokenized: assets.filter(a => a.status === 'tokenized').length,
    totalValue: assets.reduce((sum, a) => sum + (a.estimatedValue || 0), 0)
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white">Token Dashboard</h1>
          <p className="text-gray-400 mt-1">Manage your tokenized assets</p>
        </div>
        <Link to="/upload" className="btn-primary">
          + New Asset
        </Link>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="card">
          <div className="text-sm text-gray-400">Total Assets</div>
          <div className="text-2xl font-bold text-white">{stats.total}</div>
        </div>
        <div className="card">
          <div className="text-sm text-gray-400">Pending</div>
          <div className="text-2xl font-bold text-yellow-400">{stats.pending}</div>
        </div>
        <div className="card">
          <div className="text-sm text-gray-400">Tokenized</div>
          <div className="text-2xl font-bold text-green-400">{stats.tokenized}</div>
        </div>
        <div className="card">
          <div className="text-sm text-gray-400">Total Value</div>
          <div className="text-2xl font-bold text-white">${stats.totalValue.toLocaleString()}</div>
        </div>
      </div>

      {/* Filters */}
      <FilterTabs activeFilter={filter} onFilterChange={setFilter} />

      {/* Assets Grid */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="spinner w-12 h-12 border-4" />
        </div>
      ) : assets.length === 0 ? (
        <div className="text-center py-12 card">
          <div className="text-4xl mb-4">📦</div>
          <h3 className="text-xl font-semibold text-white mb-2">No assets found</h3>
          <p className="text-gray-400 mb-6">
            {filter === 'all'
              ? "You haven't uploaded any assets yet."
              : `No assets with status "${filter}".`}
          </p>
          <Link to="/upload" className="btn-primary">
            Upload Your First Asset
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {assets.map((asset) => (
            <AssetCard
              key={asset.id}
              asset={asset}
              onAction={handleAction}
            />
          ))}
        </div>
      )}

      {/* Asset Details Modal */}
      {selectedAsset && (
        <AssetDetailsModal
          asset={selectedAsset}
          valuation={assetDetails.valuation}
          tokenization={assetDetails.tokenization}
          onClose={() => setSelectedAsset(null)}
        />
      )}
    </div>
  );
}

export default TokenDashboard;
