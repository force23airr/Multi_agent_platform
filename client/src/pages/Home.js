import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { apiService } from '../services/apiService';

// Feature Card Component
function FeatureCard({ icon, title, description }) {
  return (
    <div className="card card-hover">
      <div className="text-4xl mb-4">{icon}</div>
      <h3 className="text-xl font-semibold text-white mb-2">{title}</h3>
      <p className="text-gray-400">{description}</p>
    </div>
  );
}

// Stats Card Component
function StatsCard({ label, value, change }) {
  return (
    <div className="card">
      <div className="text-sm text-gray-400 mb-1">{label}</div>
      <div className="text-2xl font-bold text-white">{value}</div>
      {change && (
        <div className={`text-sm mt-1 ${change >= 0 ? 'text-green-400' : 'text-red-400'}`}>
          {change >= 0 ? '↑' : '↓'} {Math.abs(change)}%
        </div>
      )}
    </div>
  );
}

// Pipeline Step Component
function PipelineStep({ number, title, description, active }) {
  return (
    <div className={`flex items-start space-x-4 ${active ? 'opacity-100' : 'opacity-50'}`}>
      <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${
        active ? 'bg-indigo-600 text-white' : 'bg-gray-700 text-gray-400'
      }`}>
        {number}
      </div>
      <div>
        <h4 className="font-semibold text-white">{title}</h4>
        <p className="text-sm text-gray-400">{description}</p>
      </div>
    </div>
  );
}

// Home Page Component
function Home() {
  const [stats, setStats] = useState({
    totalAssets: 0,
    tokenizedAssets: 0,
    totalValue: 0
  });
  const [agentStatus, setAgentStatus] = useState(null);

  useEffect(() => {
    // Fetch stats
    apiService.getAgentStatus()
      .then(data => {
        setAgentStatus(data);
        if (data.stats) {
          setStats({
            totalAssets: data.stats.totalAssets || 0,
            tokenizedAssets: data.stats.tokenizedAssets || 0,
            totalValue: 0 // Would come from actual data
          });
        }
      })
      .catch(console.error);
  }, []);

  const features = [
    {
      icon: '📊',
      title: 'AI Valuation',
      description: 'Get accurate, ML-powered valuations for real estate, art, commodities, and more using market data and comparables.'
    },
    {
      icon: '🔒',
      title: 'Automated Compliance',
      description: 'KYC/AML verification, accredited investor checks, and regulatory compliance handled automatically.'
    },
    {
      icon: '🔗',
      title: 'ERC-1400 Tokens',
      description: 'Security-compliant tokens with transfer restrictions, document management, and controller operations.'
    },
    {
      icon: '⚡',
      title: 'Multi-Chain',
      description: 'Deploy on Ethereum, Polygon, Base, or Solana. Choose the best chain for your use case.'
    },
    {
      icon: '🤖',
      title: 'Agent Orchestra',
      description: 'Multiple specialized AI agents work together: Valuation, Compliance, and Tokenizer agents.'
    },
    {
      icon: '💧',
      title: 'DeFi Ready',
      description: 'Tokenized assets can be used in DeFi protocols for lending, liquidity, and trading.'
    }
  ];

  const pipelineSteps = [
    { title: 'Asset Intake', description: 'Upload asset details and documentation' },
    { title: 'AI Valuation', description: 'Get fair market value from our valuation agent' },
    { title: 'Compliance Check', description: 'KYC/AML and regulatory verification' },
    { title: 'Tokenization', description: 'Deploy ERC-1400 security token on-chain' },
    { title: 'Distribution', description: 'Distribute tokens and list for trading' }
  ];

  return (
    <div className="space-y-16">
      {/* Hero Section */}
      <section className="text-center py-16">
        <h1 className="text-5xl font-bold mb-6">
          <span className="gradient-text">Transform Real-World Assets</span>
          <br />
          <span className="text-white">Into Digital Securities</span>
        </h1>
        <p className="text-xl text-gray-400 max-w-3xl mx-auto mb-8">
          Asset Alchemist is an autonomous multi-agent platform that scouts, valuates,
          and tokenizes real-world assets on blockchain. From real estate to art,
          commodities to receivables.
        </p>
        <div className="flex items-center justify-center space-x-4">
          <Link to="/upload" className="btn-primary text-lg px-8 py-3">
            Start Tokenizing
          </Link>
          <Link to="/dashboard" className="btn-outline text-lg px-8 py-3">
            View Dashboard
          </Link>
        </div>
      </section>

      {/* Stats Section */}
      <section className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <StatsCard label="Total Assets" value={stats.totalAssets} />
        <StatsCard label="Tokenized" value={stats.tokenizedAssets} />
        <StatsCard label="Total Value Locked" value="$0" />
        <StatsCard
          label="Agent Status"
          value={agentStatus?.status === 'operational' ? 'Online' : 'Starting...'}
        />
      </section>

      {/* Features Section */}
      <section>
        <h2 className="text-3xl font-bold text-white text-center mb-12">
          Powered by AI Agents
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((feature, index) => (
            <FeatureCard key={index} {...feature} />
          ))}
        </div>
      </section>

      {/* Pipeline Section */}
      <section className="card">
        <h2 className="text-2xl font-bold text-white mb-8 text-center">
          Tokenization Pipeline
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-5 gap-8">
          {pipelineSteps.map((step, index) => (
            <PipelineStep
              key={index}
              number={index + 1}
              title={step.title}
              description={step.description}
              active={true}
            />
          ))}
        </div>
      </section>

      {/* Agent Status Section */}
      {agentStatus && (
        <section className="card">
          <h2 className="text-2xl font-bold text-white mb-6">Agent System Status</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {Object.entries(agentStatus.agents || {}).map(([agent, status]) => (
              <div key={agent} className="bg-gray-700/50 rounded-lg p-4">
                <div className="flex items-center space-x-2 mb-2">
                  <div className={`w-3 h-3 rounded-full ${
                    status === 'ready' ? 'bg-green-500' : 'bg-yellow-500'
                  }`} />
                  <span className="text-white font-medium capitalize">{agent}</span>
                </div>
                <span className="text-sm text-gray-400 capitalize">{status}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* CTA Section */}
      <section className="text-center py-12 card bg-gradient-to-r from-indigo-900/50 to-purple-900/50 border-indigo-500/50">
        <h2 className="text-3xl font-bold text-white mb-4">
          Ready to Tokenize Your Assets?
        </h2>
        <p className="text-gray-300 mb-8 max-w-2xl mx-auto">
          Join the future of asset ownership. Our AI agents handle everything from
          valuation to compliance to blockchain deployment.
        </p>
        <Link to="/upload" className="btn-primary text-lg px-8 py-3">
          Get Started Now
        </Link>
      </section>
    </div>
  );
}

export default Home;
