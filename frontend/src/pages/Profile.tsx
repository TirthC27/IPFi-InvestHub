import { useState, useEffect } from 'react';
import { useAccount } from 'wagmi';
import {
  User,
  Wallet,
  Image,
  GitBranch,
  TrendingUp,
  Copy,
  ExternalLink,
  Check,
} from 'lucide-react';
import { ConnectButton } from '@rainbow-me/rainbowkit';
import MainLayout from '../components/layout/MainLayout';
import PostGrid from '../components/posts/PostGrid';
import { api, Post, UserStats } from '../utils/api';
import { formatEth, shortenAddress } from '../utils/contracts';

type Tab = 'created' | 'invested' | 'remixes';

export default function ProfilePage() {
  const { address, isConnected } = useAccount();

  const [activeTab, setActiveTab] = useState<Tab>('created');
  const [posts, setPosts] = useState<Post[]>([]);
  const [stats, setStats] = useState<UserStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (address) {
      loadUserData();
    }
  }, [address, activeTab]);

  const loadUserData = async () => {
    if (!address) return;

    try {
      setLoading(true);

      // Load stats
      const userStats = await api.getUserStats(address);
      setStats(userStats);

      // Load posts based on tab
      let userPosts: Post[] = [];
      switch (activeTab) {
        case 'created':
          userPosts = await api.getUserPosts(address);
          break;
        case 'invested':
          userPosts = await api.getUserInvestments(address);
          break;
        case 'remixes':
          userPosts = await api.getUserRemixes(address);
          break;
      }
      setPosts(userPosts);
    } catch (err) {
      console.error('Failed to load user data:', err);
    } finally {
      setLoading(false);
    }
  };

  const copyAddress = () => {
    if (address) {
      navigator.clipboard.writeText(address);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (!isConnected) {
    return (
      <MainLayout>
        <div className="rounded-2xl p-12 text-center max-w-md mx-auto bg-white/5 border border-white/10">
          <div className="w-20 h-20 rounded-full bg-gradient-to-br from-[#f59e0b] to-[#d97706] flex items-center justify-center mx-auto mb-6">
            <User className="w-10 h-10 text-white" />
          </div>
          <h2 className="text-2xl font-bold text-white mb-4">Connect Wallet</h2>
          <p className="text-gray-400 mb-6">
            Connect your wallet to view your profile, creations, and investments.
          </p>
          <ConnectButton />
        </div>
      </MainLayout>
    );
  }

  const tabs: { value: Tab; label: string; icon: typeof Image }[] = [
    { value: 'created', label: 'Created', icon: Image },
    { value: 'invested', label: 'Invested', icon: TrendingUp },
    { value: 'remixes', label: 'Remixes', icon: GitBranch },
  ];

  return (
    <MainLayout>
      <div className="max-w-7xl mx-auto px-8 py-6 space-y-8">
        {/* Profile Header */}
        <div className="rounded-2xl p-8 relative overflow-hidden bg-white/5 border border-white/10">
          {/* Background gradient */}
          <div className="absolute inset-0 bg-gradient-to-br from-[#f59e0b]/10 to-[#d97706]/10" />
          <div className="absolute -top-24 -right-24 w-48 h-48 bg-[#f59e0b]/20 rounded-full blur-3xl" />
          
          <div className="relative z-10 flex flex-col md:flex-row items-center md:items-start gap-6">
            {/* Avatar */}
            <div className="w-24 h-24 rounded-2xl bg-gradient-to-br from-[#f59e0b] to-[#d97706] flex items-center justify-center text-3xl font-bold text-white shadow-xl shadow-[#f59e0b]/20">
              {address?.slice(2, 4).toUpperCase()}
            </div>

            {/* Info */}
            <div className="flex-1 text-center md:text-left">
              <h1 className="text-3xl font-bold text-white mb-2">
                {shortenAddress(address || '')}
              </h1>
              <div className="flex items-center justify-center md:justify-start gap-2 mb-6">
                <span className="text-gray-400 text-sm font-mono truncate max-w-[300px]">
                  {address}
                </span>
                <button
                  onClick={copyAddress}
                  className="text-gray-400 hover:text-white transition-colors"
                  title="Copy address"
                >
                  {copied ? (
                    <Check className="w-4 h-4 text-green-400" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </button>
                <a
                  href={`https://aeneid.storyscan.xyz/address/${address}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-gray-400 hover:text-[#f59e0b] transition-colors"
                  title="View on explorer"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
              </div>

              {/* Stats Cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="p-4 bg-black/30 rounded-xl text-center border border-white/5">
                  <p className="text-2xl font-bold text-white">{stats?.totalCreated || 0}</p>
                  <p className="text-xs text-gray-400 mt-1">Created</p>
                </div>
                <div className="p-4 bg-black/30 rounded-xl text-center border border-white/5">
                  <p className="text-2xl font-bold text-white">{stats?.totalInvested || 0}</p>
                  <p className="text-xs text-gray-400 mt-1">Invested In</p>
                </div>
                <div className="p-4 bg-black/30 rounded-xl text-center border border-white/5">
                  <p className="text-2xl font-bold text-white">{stats?.totalRemixes || 0}</p>
                  <p className="text-xs text-gray-400 mt-1">Remixes</p>
                </div>
                <div className="p-4 bg-black/30 rounded-xl text-center border border-white/5">
                  <p className="text-2xl font-bold text-[#f59e0b]">
                    {formatEth(stats?.totalEarnings || '0')}
                  </p>
                  <p className="text-xs text-gray-400 mt-1">IP Earned</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex items-center space-x-2 border-b border-white/10 pb-px">
          {tabs.map((tab) => (
            <button
              key={tab.value}
              onClick={() => setActiveTab(tab.value)}
              className={`flex items-center space-x-2 px-6 py-4 font-semibold transition-all duration-200 border-b-2 -mb-px ${
                activeTab === tab.value
                  ? 'text-white border-[#f59e0b]'
                  : 'text-gray-400 border-transparent hover:text-white hover:border-white/20'
              }`}
            >
              <tab.icon className="w-5 h-5" />
              <span>{tab.label}</span>
              {activeTab === tab.value && stats && (
                <span className="ml-1 px-2 py-1 bg-[#f59e0b]/20 rounded-full text-xs text-[#f59e0b] font-medium">
                  {tab.value === 'created' && stats.totalCreated}
                  {tab.value === 'invested' && stats.totalInvested}
                  {tab.value === 'remixes' && stats.totalRemixes}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Content */}
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="w-12 h-12 border-4 border-[#f59e0b] border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : posts.length > 0 ? (
          <PostGrid posts={posts} loading={false} />
        ) : (
          <div className="glass-card rounded-2xl p-12 text-center">
            {activeTab === 'created' && (
              <>
                <Image className="w-12 h-12 text-gray-500 mx-auto mb-4" />
                <h3 className="text-xl font-semibold text-white mb-2">No Creations Yet</h3>
                <p className="text-gray-400 mb-6">
                  Start creating IP assets and register them on Story Protocol.
                </p>
                <a href="/upload" className="neon-button inline-block">
                  Create IP Asset
                </a>
              </>
            )}
            {activeTab === 'invested' && (
              <>
                <Wallet className="w-12 h-12 text-gray-500 mx-auto mb-4" />
                <h3 className="text-xl font-semibold text-white mb-2">No Investments Yet</h3>
                <p className="text-gray-400 mb-6">
                  Explore IP assets and invest in fractional ownership.
                </p>
                <a href="/" className="neon-button inline-block">
                  Explore IP Assets
                </a>
              </>
            )}
            {activeTab === 'remixes' && (
              <>
                <GitBranch className="w-12 h-12 text-gray-500 mx-auto mb-4" />
                <h3 className="text-xl font-semibold text-white mb-2">No Remixes Yet</h3>
                <p className="text-gray-400 mb-6">
                  Create remixes of existing IP assets and earn from derivatives.
                </p>
                <a href="/" className="neon-button inline-block">
                  Find IP to Remix
                </a>
              </>
            )}
          </div>
        )}
      </div>
    </MainLayout>
  );
}
