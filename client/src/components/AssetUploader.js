import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiService } from '../services/apiService';

// Asset type options
const ASSET_TYPES = [
  { value: 'real_estate', label: 'Real Estate', icon: '🏠', description: 'Properties, land, buildings' },
  { value: 'art', label: 'Art & Collectibles', icon: '🎨', description: 'Paintings, sculptures, NFT-worthy items' },
  { value: 'commodity', label: 'Commodities', icon: '🥇', description: 'Gold, silver, precious metals' },
  { value: 'receivable', label: 'Receivables', icon: '📄', description: 'Invoices, accounts receivable' }
];

// Blockchain options
const BLOCKCHAINS = [
  { value: 'ethereum', label: 'Ethereum', icon: '⟠' },
  { value: 'polygon', label: 'Polygon', icon: '⬡' },
  { value: 'base', label: 'Base', icon: '🔵' }
];

// Form Step Component
function FormStep({ number, title, active, completed }) {
  return (
    <div className={`flex items-center space-x-3 ${active ? 'text-white' : completed ? 'text-green-400' : 'text-gray-500'}`}>
      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
        active ? 'bg-indigo-600' : completed ? 'bg-green-600' : 'bg-gray-700'
      }`}>
        {completed ? '✓' : number}
      </div>
      <span className="font-medium">{title}</span>
    </div>
  );
}

// Pipeline Progress Component
function PipelineProgress({ stages }) {
  return (
    <div className="space-y-4">
      {stages.map((stage, index) => (
        <div key={stage.stage} className="flex items-center space-x-4">
          <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
            stage.status === 'completed' ? 'bg-green-600' :
            stage.status === 'processing' ? 'bg-indigo-600 animate-pulse' :
            stage.status === 'failed' ? 'bg-red-600' :
            'bg-gray-700'
          }`}>
            {stage.status === 'completed' ? '✓' :
             stage.status === 'processing' ? '...' :
             stage.status === 'failed' ? '✗' :
             index + 1}
          </div>
          <div className="flex-1">
            <div className="flex items-center justify-between">
              <span className="text-white font-medium capitalize">{stage.stage.replace('_', ' ')}</span>
              <span className={`badge ${
                stage.status === 'completed' ? 'badge-success' :
                stage.status === 'processing' ? 'badge-info' :
                stage.status === 'failed' ? 'badge-danger' :
                'badge-pending'
              }`}>
                {stage.status}
              </span>
            </div>
            {stage.data && (
              <div className="text-sm text-gray-400 mt-1">
                {stage.stage === 'valuation' && stage.data.fairMarketValue &&
                  `Fair Market Value: $${stage.data.fairMarketValue.toLocaleString()}`}
                {stage.stage === 'compliance' && stage.data.approved !== undefined &&
                  `${stage.data.approved ? 'Approved' : 'Rejected'} - Risk: ${stage.data.riskLevel || 'N/A'}`}
                {stage.stage === 'tokenization' && stage.data.contractAddress &&
                  `Contract: ${stage.data.contractAddress.slice(0, 10)}...`}
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

// Main Asset Uploader Component
function AssetUploader() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [pipelineResult, setPipelineResult] = useState(null);

  // Form state
  const [formData, setFormData] = useState({
    name: '',
    type: '',
    description: '',
    estimatedValue: '',
    location: '',
    tokenSymbol: '',
    tokenSupply: '1000000',
    blockchain: 'ethereum',
    owner: {
      email: '',
      walletAddress: '',
      jurisdiction: 'US',
      annualIncome: '',
      netWorth: ''
    }
  });

  // Handle input changes
  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name.startsWith('owner.')) {
      const ownerField = name.replace('owner.', '');
      setFormData(prev => ({
        ...prev,
        owner: { ...prev.owner, [ownerField]: value }
      }));
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
  };

  // Handle asset type selection
  const handleTypeSelect = (type) => {
    setFormData(prev => ({ ...prev, type }));
  };

  // Validate current step
  const validateStep = () => {
    switch (step) {
      case 1:
        return formData.type !== '';
      case 2:
        return formData.name && formData.estimatedValue;
      case 3:
        return formData.owner.walletAddress || formData.owner.email;
      default:
        return true;
    }
  };

  // Handle form submission
  const handleSubmit = async () => {
    setLoading(true);
    setError(null);

    try {
      // Step 1: Upload asset
      const uploadResponse = await apiService.uploadAsset({
        name: formData.name,
        type: formData.type,
        description: formData.description,
        estimatedValue: parseFloat(formData.estimatedValue),
        location: formData.location,
        tokenSymbol: formData.tokenSymbol,
        tokenSupply: parseInt(formData.tokenSupply),
        blockchain: formData.blockchain,
        owner: {
          ...formData.owner,
          annualIncome: formData.owner.annualIncome ? parseFloat(formData.owner.annualIncome) : undefined,
          netWorth: formData.owner.netWorth ? parseFloat(formData.owner.netWorth) : undefined
        }
      });

      if (!uploadResponse.success) {
        throw new Error(uploadResponse.error || 'Failed to upload asset');
      }

      const assetId = uploadResponse.asset.id;
      setStep(4); // Move to pipeline step

      // Step 2: Run full pipeline
      const pipelineResponse = await apiService.runPipeline(assetId);
      setPipelineResult(pipelineResponse.pipeline);

      if (pipelineResponse.success) {
        setStep(5); // Success step
      } else {
        setError(pipelineResponse.pipeline?.errors?.[0]?.message || 'Pipeline failed');
      }

    } catch (err) {
      setError(err.message || 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  // Render step content
  const renderStepContent = () => {
    switch (step) {
      case 1:
        return (
          <div>
            <h2 className="text-2xl font-bold text-white mb-6">Select Asset Type</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {ASSET_TYPES.map((type) => (
                <button
                  key={type.value}
                  onClick={() => handleTypeSelect(type.value)}
                  className={`p-6 rounded-xl border-2 text-left transition-all ${
                    formData.type === type.value
                      ? 'border-indigo-500 bg-indigo-500/10'
                      : 'border-gray-700 hover:border-gray-600'
                  }`}
                >
                  <div className="text-3xl mb-2">{type.icon}</div>
                  <div className="text-lg font-semibold text-white">{type.label}</div>
                  <div className="text-sm text-gray-400">{type.description}</div>
                </button>
              ))}
            </div>
          </div>
        );

      case 2:
        return (
          <div>
            <h2 className="text-2xl font-bold text-white mb-6">Asset Details</h2>
            <div className="space-y-4">
              <div>
                <label className="input-label">Asset Name *</label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  className="input"
                  placeholder="e.g., 123 Main Street Property"
                />
              </div>
              <div>
                <label className="input-label">Description</label>
                <textarea
                  name="description"
                  value={formData.description}
                  onChange={handleChange}
                  className="input h-24"
                  placeholder="Describe the asset..."
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="input-label">Estimated Value (USD) *</label>
                  <input
                    type="number"
                    name="estimatedValue"
                    value={formData.estimatedValue}
                    onChange={handleChange}
                    className="input"
                    placeholder="500000"
                  />
                </div>
                <div>
                  <label className="input-label">Location</label>
                  <input
                    type="text"
                    name="location"
                    value={formData.location}
                    onChange={handleChange}
                    className="input"
                    placeholder="City, State, Country"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="input-label">Token Symbol</label>
                  <input
                    type="text"
                    name="tokenSymbol"
                    value={formData.tokenSymbol}
                    onChange={handleChange}
                    className="input"
                    placeholder="e.g., PROP1"
                    maxLength={5}
                  />
                </div>
                <div>
                  <label className="input-label">Token Supply</label>
                  <input
                    type="number"
                    name="tokenSupply"
                    value={formData.tokenSupply}
                    onChange={handleChange}
                    className="input"
                    placeholder="1000000"
                  />
                </div>
                <div>
                  <label className="input-label">Blockchain</label>
                  <select
                    name="blockchain"
                    value={formData.blockchain}
                    onChange={handleChange}
                    className="select"
                  >
                    {BLOCKCHAINS.map((chain) => (
                      <option key={chain.value} value={chain.value}>
                        {chain.icon} {chain.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </div>
        );

      case 3:
        return (
          <div>
            <h2 className="text-2xl font-bold text-white mb-6">Owner Information</h2>
            <p className="text-gray-400 mb-6">
              This information is required for compliance verification (KYC/AML).
            </p>
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="input-label">Email Address</label>
                  <input
                    type="email"
                    name="owner.email"
                    value={formData.owner.email}
                    onChange={handleChange}
                    className="input"
                    placeholder="owner@example.com"
                  />
                </div>
                <div>
                  <label className="input-label">Wallet Address</label>
                  <input
                    type="text"
                    name="owner.walletAddress"
                    value={formData.owner.walletAddress}
                    onChange={handleChange}
                    className="input"
                    placeholder="0x..."
                  />
                </div>
              </div>
              <div>
                <label className="input-label">Jurisdiction</label>
                <select
                  name="owner.jurisdiction"
                  value={formData.owner.jurisdiction}
                  onChange={handleChange}
                  className="select"
                >
                  <option value="US">United States</option>
                  <option value="EU">European Union</option>
                  <option value="UK">United Kingdom</option>
                  <option value="APAC">Asia Pacific</option>
                </select>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="input-label">Annual Income (USD)</label>
                  <input
                    type="number"
                    name="owner.annualIncome"
                    value={formData.owner.annualIncome}
                    onChange={handleChange}
                    className="input"
                    placeholder="For accredited investor verification"
                  />
                </div>
                <div>
                  <label className="input-label">Net Worth (USD)</label>
                  <input
                    type="number"
                    name="owner.netWorth"
                    value={formData.owner.netWorth}
                    onChange={handleChange}
                    className="input"
                    placeholder="For accredited investor verification"
                  />
                </div>
              </div>
            </div>
          </div>
        );

      case 4:
        return (
          <div>
            <h2 className="text-2xl font-bold text-white mb-6">
              {loading ? 'Processing...' : 'Pipeline Progress'}
            </h2>
            {loading && (
              <div className="flex items-center justify-center py-12">
                <div className="spinner w-12 h-12 border-4" />
              </div>
            )}
            {pipelineResult && (
              <PipelineProgress stages={pipelineResult.stages || []} />
            )}
            {error && (
              <div className="mt-6 p-4 bg-red-500/20 border border-red-500 rounded-lg text-red-400">
                {error}
              </div>
            )}
          </div>
        );

      case 5:
        return (
          <div className="text-center py-12">
            <div className="text-6xl mb-6">🎉</div>
            <h2 className="text-3xl font-bold text-white mb-4">Tokenization Complete!</h2>
            <p className="text-gray-400 mb-8 max-w-lg mx-auto">
              Your asset has been successfully tokenized on the blockchain.
              You can now view it in your dashboard.
            </p>
            {pipelineResult?.result && (
              <div className="card max-w-md mx-auto mb-8">
                <div className="space-y-3 text-left">
                  <div className="flex justify-between">
                    <span className="text-gray-400">Token Address:</span>
                    <span className="text-white font-mono text-sm">
                      {pipelineResult.result.tokenAddress?.slice(0, 16)}...
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Symbol:</span>
                    <span className="text-white">{pipelineResult.result.tokenSymbol}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Total Supply:</span>
                    <span className="text-white">{pipelineResult.result.totalSupply?.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Valuation:</span>
                    <span className="text-white">${pipelineResult.result.valuation?.toLocaleString()}</span>
                  </div>
                </div>
              </div>
            )}
            <button
              onClick={() => navigate('/dashboard')}
              className="btn-primary px-8 py-3"
            >
              View Dashboard
            </button>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="max-w-3xl mx-auto">
      {/* Progress Steps */}
      {step < 5 && (
        <div className="flex items-center justify-between mb-12">
          <FormStep number={1} title="Asset Type" active={step === 1} completed={step > 1} />
          <div className="flex-1 h-px bg-gray-700 mx-4" />
          <FormStep number={2} title="Details" active={step === 2} completed={step > 2} />
          <div className="flex-1 h-px bg-gray-700 mx-4" />
          <FormStep number={3} title="Owner" active={step === 3} completed={step > 3} />
          <div className="flex-1 h-px bg-gray-700 mx-4" />
          <FormStep number={4} title="Tokenize" active={step === 4} completed={step > 4} />
        </div>
      )}

      {/* Step Content */}
      <div className="card">
        {renderStepContent()}

        {/* Navigation Buttons */}
        {step < 4 && (
          <div className="flex justify-between mt-8 pt-6 border-t border-gray-700">
            <button
              onClick={() => setStep(s => Math.max(1, s - 1))}
              className="btn-secondary"
              disabled={step === 1}
            >
              Back
            </button>
            {step < 3 ? (
              <button
                onClick={() => setStep(s => s + 1)}
                className="btn-primary"
                disabled={!validateStep()}
              >
                Continue
              </button>
            ) : (
              <button
                onClick={handleSubmit}
                className="btn-primary"
                disabled={!validateStep() || loading}
              >
                {loading ? 'Processing...' : 'Start Tokenization'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default AssetUploader;
