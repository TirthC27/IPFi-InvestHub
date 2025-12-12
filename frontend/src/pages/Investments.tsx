import { useState, useEffect } from 'react';
import { useAccount } from 'wagmi';
import { 
  Wallet, 
  TrendingUp, 
  DollarSign, 
  PieChart,
  ExternalLink,
  ArrowUpRight,
  Coins
} from 'lucide-react';
import { ConnectButton } from '@rainbow-me/rainbowkit';
import { Link } from 'react-router-dom';
import MainLayout from '../components/layout/MainLayout';
import { api } from '../utils/api';
import { shortenAddress } from '../utils/contracts';

interface TokenInvestment {
  assetId: number;
  tokenAddress: string;
  assetName: string;
  tokenBalance: string;
  investedAmount: string;
  ownershipPercent: string;
  ownershipBps: number;
}

export default function InvestmentsPage() {
  const { address, isConnected } = useAccount();
  const loading = false;

  // Dummy investment data
  const dummyInvestments: TokenInvestment[] = [
    {
      assetId: 1,
      tokenAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
      assetName: 'Creative Music Album NFT',
      tokenBalance: '1000',
      investedAmount: '1.0',
      ownershipPercent: '10.5',
      ownershipBps: 1050,
    },
    {
      assetId: 2,
      tokenAddress: '0x8a90cab2b38dba80c64b7734e58ee1db38b8992e',
      assetName: 'Digital Art Collection',
      tokenBalance: '500',
      investedAmount: '1.0',
      ownershipPercent: '5.2',
      ownershipBps: 520,
    },
  ];

  const investments = dummyInvestments;
  const totalInvested = '2.0';
  const totalTokens = '1500';

  if (!isConnected) {
    return (
      <MainLayout>
        <div className="rounded-2xl p-12 text-center max-w-md mx-auto bg-white/5 border border-white/10">
          <div className="w-20 h-20 rounded-full bg-gradient-to-br from-[#f59e0b] to-[#d97706] flex items-center justify-center mx-auto mb-6">
            <Wallet className="w-10 h-10 text-white" />
          </div>
          <h2 className="text-2xl font-bold text-white mb-4">Connect Wallet</h2>
          <p className="text-gray-400 mb-6">
            Connect your wallet to view your investment portfolio.
          </p>
          <ConnectButton />
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="max-w-7xl mx-auto px-8 py-6 space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-4xl font-bold text-white">My Investments</h1>
            <p className="text-gray-400 mt-2">Track your IP asset investments</p>
          </div>
          <Link
            to="/"
            className="py-3 px-6 bg-gradient-to-r from-[#f59e0b] to-[#d97706] text-white font-semibold rounded-lg hover:shadow-xl hover:shadow-[#f59e0b]/20 transition-all inline-flex items-center"
          >
            <TrendingUp className="w-5 h-5 mr-2" />
            Explore Assets
          </Link>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="rounded-2xl p-6 bg-white/5 border border-white/10">
            <div className="flex items-center justify-between mb-4">
              <div className="w-14 h-14 rounded-xl bg-[#f59e0b]/20 flex items-center justify-center">
                <DollarSign className="w-7 h-7 text-[#f59e0b]" />
              </div>
              <span className="text-green-400 text-sm flex items-center font-medium">
                <ArrowUpRight className="w-4 h-4 mr-1" />
                Active
              </span>
            </div>
            <p className="text-gray-400 text-sm mb-1">Total Invested</p>
            <p className="text-3xl font-bold text-white">{totalInvested} IP</p>
          </div>

          <div className="rounded-2xl p-6 bg-white/5 border border-white/10">
            <div className="flex items-center justify-between mb-4">
              <div className="w-14 h-14 rounded-xl bg-[#f59e0b]/20 flex items-center justify-center">
                <Coins className="w-7 h-7 text-[#f59e0b]" />
              </div>
            </div>
            <p className="text-gray-400 text-sm mb-1">Total Tokens Held</p>
            <p className="text-3xl font-bold text-white">{totalTokens}</p>
          </div>

          <div className="rounded-2xl p-6 bg-white/5 border border-white/10">
            <div className="flex items-center justify-between mb-4">
              <div className="w-14 h-14 rounded-xl bg-green-500/20 flex items-center justify-center">
                <PieChart className="w-7 h-7 text-green-400" />
              </div>
            </div>
            <p className="text-gray-400 text-sm mb-1">Assets Invested</p>
            <p className="text-3xl font-bold text-white">{investments.length}</p>
          </div>
        </div>

        {/* Investments List */}
        <div className="rounded-2xl overflow-hidden bg-white/5 border border-white/10">
          <div className="p-6 border-b border-white/10">
            <h2 className="text-2xl font-bold text-white">Token Portfolio</h2>
            <p className="text-gray-400 mt-1">Your fractional ownership in IP assets</p>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="w-12 h-12 border-4 border-[#f59e0b] border-t-transparent rounded-full animate-spin"></div>
            </div>
          ) : investments.length > 0 ? (
            <div className="divide-y divide-white/10">
              {investments.map((investment) => (
                <div key={investment.assetId} className="p-6 hover:bg-white/5 transition-colors">
                  <div className="flex items-center gap-4">
                    {/* Asset Icon */}
                    <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-[#f59e0b]/20 to-[#d97706]/20 flex items-center justify-center overflow-hidden flex-shrink-0">
                      <Coins className="w-8 h-8 text-[#f59e0b]" />
                    </div>

                    {/* Asset Info */}
                    <div className="flex-1 min-w-0">
                      <h3 className="text-white font-semibold text-lg truncate">
                        {investment.assetName}
                      </h3>
                      <p className="text-gray-400 text-sm truncate">
                        Token: {shortenAddress(investment.tokenAddress)}
                      </p>
                      <p className="text-[#f59e0b] text-sm mt-1 font-semibold">
                        {investment.ownershipPercent}% ownership
                      </p>
                    </div>

                    {/* Token Balance */}
                    <div className="text-right">
                      <p className="text-white font-bold text-lg">
                        {parseFloat(investment.tokenBalance).toLocaleString()} tokens
                      </p>
                      <p className="text-gray-400 text-sm">
                        Invested: {investment.investedAmount} IP
                      </p>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2">
                      <a
                        href={`https://aeneid.storyscan.xyz/address/${investment.tokenAddress}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-3 rounded-lg bg-white/5 hover:bg-white/10 text-gray-400 hover:text-[#f59e0b] transition-all border border-white/10"
                        title="View Token Contract"
                      >
                        <ExternalLink className="w-5 h-5" />
                      </a>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-12 text-center">
              <Wallet className="w-16 h-16 text-gray-500 mx-auto mb-4" />
              <h3 className="text-2xl font-bold text-white mb-2">No Investments Yet</h3>
              <p className="text-gray-400 mb-6">
                Start investing in IP assets to build your token portfolio.
              </p>
              <Link to="/" className="py-3 px-6 bg-gradient-to-r from-[#f59e0b] to-[#d97706] text-white font-semibold rounded-lg hover:shadow-xl hover:shadow-[#f59e0b]/20 transition-all inline-block">
                Explore IP Assets
              </Link>
            </div>
          )}
        </div>
      </div>
    </MainLayout>
  );
}
