import { useState, useEffect } from 'react';
import { Search, Bell, User, ChevronLeft, ChevronRight, Film } from 'lucide-react';
import { useAccount } from 'wagmi';
import { useNavigate } from 'react-router-dom';
import { ConnectButton } from '@rainbow-me/rainbowkit';
import Sidebar from '../components/layout/Sidebar';
import HeroSection from '../components/content/HeroSection';
import ContentCard from '../components/content/ContentCard';
import { api, Post } from '../utils/api';
import { getIpfsUrl } from '../utils/ipfs';
import { formatEth } from '../utils/contracts';

type ContentType = 'all' | 'movie' | 'music' | 'pic' | 'reel';
type Category = 'all' | 'trending' | 'recent' | 'invested';

const contentTypes: { label: string; value: ContentType }[] = [
  { label: 'All', value: 'all' },
  { label: 'Movies', value: 'movie' },
  { label: 'Music', value: 'music' },
  { label: 'Pictures', value: 'pic' },
  { label: 'Reels', value: 'reel' },
];

const categories: { label: string; value: Category }[] = [
  { label: 'All Content', value: 'all' },
  { label: 'Trending', value: 'trending' },
  { label: 'Recent', value: 'recent' },
  { label: 'Most Invested', value: 'invested' },
];

export default function Dashboard() {
  const { address, isConnected } = useAccount();
  const navigate = useNavigate();
  const [selectedType, setSelectedType] = useState<ContentType>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [posts, setPosts] = useState<Post[]>([]);

  useEffect(() => {
    loadPosts();
  }, []);

  const loadPosts = async () => {
    try {
      setLoading(true);
      const data = await api.getPosts({
        sortBy: 'recent',
        limit: 50,
      });
      setPosts(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to load posts:', err);
    } finally {
      setLoading(false);
    }
  };

  // Convert Post to Content format for display
  const getContentType = (post: Post): 'movie' | 'music' | 'pic' | 'reel' => {
    const fileType = post.fileType || '';
    if (fileType.startsWith('video/')) return 'reel';
    if (fileType.startsWith('audio/')) return 'music';
    if (fileType.startsWith('image/')) return 'pic';
    return 'pic';
  };

  const realContent = posts.filter((post) => {
    const contentType = getContentType(post);
    if (selectedType !== 'all' && contentType !== selectedType) return false;
    if (searchQuery && !post.title?.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    return true;
  }).map(post => {
    let displayTitle = post.title || 'Untitled IP Asset';
    if (displayTitle.startsWith('content_') || displayTitle.length > 40) {
      displayTitle = `IP Asset #${post.tokenId || 'New'}`;
    }

    const imageUrl = post.fileUrl || (post.fileCid ? getIpfsUrl(post.fileCid) : '');

    return {
      id: post.tokenId || post.id || post.fileCid,
      title: displayTitle,
      thumbnail: imageUrl,
      year: new Date().getFullYear().toString(),
      rating: post.totalInvested ? Math.min(5, Math.max(3, parseFloat(formatEth(post.totalInvested || '0')) * 10)) : 4.5,
      duration: post.totalInvested && parseFloat(formatEth(post.totalInvested)) > 0 
        ? `${parseFloat(formatEth(post.totalInvested)).toFixed(2)} IP` 
        : 'New',
      type: getContentType(post),
      genre: post.tags?.[0] || 'IP Asset',
    };
  });

  // Featured content - Welcome message
  const featuredContent = {
    title: 'Welcome to IPFi',
    description: 'Learn how to create, invest in, and earn from IP assets on Story Protocol. Watch our tutorial videos to get started with fractional ownership, remixing, and building your creative portfolio.',
    thumbnail: 'https://images.unsplash.com/photo-1611162617474-5b21e879e113?w=1920&h=600&fit=crop',
    genres: ['Tutorial', 'Getting Started', 'Platform Guide'],
    rating: '5.0',
    duration: 'Quick Start Guide',
    year: '2025',
  };

  return (
    <div className="min-h-screen bg-[#1a2634] flex">
      {/* Sidebar */}
      <Sidebar />

      {/* Main Content */}
      <div className="flex-1 ml-64">
        {/* Top Navigation */}
        <header className="sticky top-0 z-30 bg-[#1a2634]/95 backdrop-blur-md border-b border-white/5">
          <div className="flex items-center justify-between px-8 py-4">
            {/* Search */}
            <div className="flex-1 max-w-xl">
              <div className="relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="text"
                  placeholder="Movies, series, shows..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-12 pr-4 py-2.5 bg-[#2a3f54] border border-white/10 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:border-[#f59e0b] transition-colors"
                />
              </div>
            </div>

            {/* Right Actions */}
            <div className="flex items-center space-x-4">
              <button className="relative w-10 h-10 rounded-lg bg-white/5 hover:bg-white/10 flex items-center justify-center text-gray-400 hover:text-white transition-colors">
                <Bell className="w-5 h-5" />
                <span className="absolute top-1 right-1 w-2 h-2 bg-[#f59e0b] rounded-full" />
              </button>

              <div className="wallet-button-wrapper">
                <ConnectButton 
                  chainStatus="icon"
                  showBalance={false}
                />
              </div>
            </div>
          </div>
        </header>

        {/* Hero Section */}
        <div className="px-8 pt-6">
          <HeroSection {...featuredContent} />
        </div>

        {/* Content Type Tabs */}
        <div className="px-8 mb-6">
          <div className="inline-flex items-center space-x-2 bg-[#2a3f54]/50 backdrop-blur-sm rounded-xl p-1">
            {contentTypes.map((type) => (
              <button
                key={type.value}
                onClick={() => setSelectedType(type.value)}
                className={`px-6 py-2.5 rounded-lg text-sm font-medium transition-all ${
                  selectedType === type.value
                    ? 'bg-white text-gray-900 shadow-lg'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                {type.label}
              </button>
            ))}
          </div>
        </div>

        {/* IP Assets Section */}
        <div className="px-8 mb-8">
          <h2 className="text-2xl font-bold text-white mb-4">IP Assets</h2>
          <p className="text-gray-400 mb-6">
            Discover and invest in creative IP assets from the community
          </p>
        </div>

        {/* Content Grid */}
        <div className="px-8 pb-12">
          {loading ? (
            <div className="flex items-center justify-center py-20">
              <div className="w-12 h-12 border-4 border-[#f59e0b] border-t-transparent rounded-full animate-spin" />
            </div>
          ) : realContent.length > 0 ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-6">
              {realContent.map((item) => (
                <ContentCard key={item.id} {...item} />
              ))}
            </div>
          ) : (
            <div className="text-center py-20">
              <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mx-auto mb-4">
                <Film className="w-8 h-8 text-gray-400" />
              </div>
              <p className="text-gray-400 text-lg mb-2">No IP assets created yet</p>
              <p className="text-gray-500 text-sm mb-6">Be the first to create an IP asset!</p>
              <button
                onClick={() => navigate('/upload')}
                className="px-8 py-3 bg-gradient-to-r from-[#f59e0b] to-[#d97706] text-white font-semibold rounded-lg hover:shadow-xl transition-all"
              >
                Create IP Asset
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
