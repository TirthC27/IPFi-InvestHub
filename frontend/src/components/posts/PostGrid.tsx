import { Loader2 } from 'lucide-react';
import PostCard from './PostCard';
import { Post } from '../../utils/api';

interface PostGridProps {
  posts: Post[];
  loading: boolean;
}

export default function PostGrid({ posts, loading }: PostGridProps) {
  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {[...Array(6)].map((_, i) => (
          <div key={i} className="glass-card rounded-2xl overflow-hidden animate-pulse">
            <div className="aspect-square bg-white/5" />
            <div className="p-4 space-y-3">
              <div className="h-5 bg-white/10 rounded w-3/4" />
              <div className="h-4 bg-white/5 rounded w-full" />
              <div className="h-4 bg-white/5 rounded w-2/3" />
              <div className="flex items-center space-x-2 pt-3 border-t border-white/5">
                <div className="w-6 h-6 rounded-full bg-white/10" />
                <div className="h-3 bg-white/5 rounded w-24" />
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
      {posts.map((post) => (
        <PostCard key={post.tokenId || post.fileCid} post={post} />
      ))}
    </div>
  );
}
