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
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-6">
        {[...Array(12)].map((_, i) => (
          <div key={i} className="rounded-xl overflow-hidden animate-pulse">
            <div className="aspect-[2/3] bg-white/5" />
            <div className="p-3 space-y-2">
              <div className="h-4 bg-white/10 rounded w-3/4" />
              <div className="h-3 bg-white/5 rounded w-1/2" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-6">
      {posts.map((post) => (
        <PostCard key={post.tokenId || post.fileCid} post={post} />
      ))}
    </div>
  );
}
