import { useState, useEffect } from 'react';
import { Search, Filter, TrendingUp, Clock, Sparkles } from 'lucide-react';
import MainLayout from '../components/layout/MainLayout';
import PostGrid from '../components/posts/PostGrid';
import { api, Post } from '../utils/api';

type SortOption = 'recent' | 'trending' | 'invested';

export default function HomePage() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('recent');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadPosts();
  }, [sortBy]);

  const loadPosts = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await api.getPosts({
        sortBy,
        limit: 20,
      });
      setPosts(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to load posts:', err);
      setError('Failed to load posts. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const filteredPosts = (posts || []).filter((post) =>
    post?.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    post?.description?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const sortOptions: { value: SortOption; label: string; icon: typeof TrendingUp }[] = [
    { value: 'recent', label: 'Recent', icon: Clock },
    { value: 'trending', label: 'Trending', icon: TrendingUp },
    { value: 'invested', label: 'Most Invested', icon: Sparkles },
  ];

  return (
    <MainLayout>
      <div className="space-y-6">
        {/* Hero Section */}
        <div className="glass-card rounded-2xl p-8 relative overflow-hidden">
          {/* Background gradient */}
          <div className="absolute inset-0 bg-gradient-to-br from-neon-purple/20 to-neon-cyan/20" />
          <div className="absolute -top-24 -right-24 w-48 h-48 bg-neon-purple/30 rounded-full blur-3xl" />
          <div className="absolute -bottom-24 -left-24 w-48 h-48 bg-neon-cyan/30 rounded-full blur-3xl" />
          
          <div className="relative z-10">
            <h1 className="text-3xl md:text-4xl font-bold mb-2">
              <span className="neon-text">Explore</span> IP Assets
            </h1>
            <p className="text-gray-400 max-w-xl">
              Discover creative works, invest in fractional ownership, 
              and earn from remixes on the Story Protocol.
            </p>
          </div>
        </div>

        {/* Search and Filters */}
        <div className="flex flex-col sm:flex-row gap-4">
          {/* Search */}
          <div className="flex-1 relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
            <input
              type="text"
              placeholder="Search IP assets..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-12 pr-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-neon-purple/50 focus:ring-1 focus:ring-neon-purple/50 transition-all duration-200"
            />
          </div>

          {/* Sort Options */}
          <div className="flex items-center gap-2">
            <Filter className="w-5 h-5 text-gray-500" />
            {sortOptions.map((option) => (
              <button
                key={option.value}
                onClick={() => setSortBy(option.value)}
                className={`flex items-center space-x-2 px-4 py-2 rounded-xl transition-all duration-200 ${
                  sortBy === option.value
                    ? 'bg-gradient-to-r from-neon-purple/20 to-neon-cyan/20 text-white border border-neon-purple/30'
                    : 'bg-white/5 text-gray-400 hover:text-white hover:bg-white/10 border border-transparent'
                }`}
              >
                <option.icon className="w-4 h-4" />
                <span className="hidden sm:inline">{option.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Error State */}
        {error && (
          <div className="glass-card rounded-xl p-4 border border-red-500/30 bg-red-500/10">
            <p className="text-red-400">{error}</p>
            <button
              onClick={loadPosts}
              className="mt-2 text-sm text-neon-purple hover:underline"
            >
              Try again
            </button>
          </div>
        )}

        {/* Posts Grid */}
        <PostGrid posts={filteredPosts} loading={loading} />

        {/* Empty State */}
        {!loading && filteredPosts.length === 0 && !error && (
          <div className="glass-card rounded-2xl p-12 text-center">
            <Sparkles className="w-12 h-12 text-gray-500 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-white mb-2">No IP Assets Found</h3>
            <p className="text-gray-400 mb-6">
              {searchQuery
                ? 'Try adjusting your search query'
                : 'Be the first to create an IP asset!'}
            </p>
            <a href="/upload" className="neon-button inline-block">
              Create IP Asset
            </a>
          </div>
        )}
      </div>
    </MainLayout>
  );
}
