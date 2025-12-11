import { useNavigate } from 'react-router-dom';
import { Heart, GitBranch, TrendingUp } from 'lucide-react';
import { Post } from '../../utils/api';
import { getIpfsUrl } from '../../utils/ipfs';
import { formatEth, shortenAddress } from '../../utils/contracts';

interface PostCardProps {
  post: Post;
}

export default function PostCard({ post }: PostCardProps) {
  const navigate = useNavigate();

  const handleClick = () => {
    const id = post.tokenId || post.id || post.fileCid;
    navigate(`/post/${id}`);
  };

  // Determine file type - default to image if not specified but has image mime type patterns
  const fileType = post.fileType || 'image/png';
  const isImage = fileType.startsWith('image/') || fileType.includes('image');
  const isVideo = fileType.startsWith('video/');
  
  // Get the image URL - prefer fileUrl, then construct from fileCid
  const imageUrl = post.fileUrl || getIpfsUrl(post.fileCid);

  return (
    <div
      onClick={handleClick}
      className="glass-card rounded-2xl overflow-hidden cursor-pointer group hover:border-neon-purple/30 transition-all duration-300"
    >
      {/* Media Preview */}
      <div className="relative aspect-square overflow-hidden bg-black/50">
        {isImage && (
          <img
            src={imageUrl}
            alt={post.title || 'IP Asset'}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            loading="lazy"
            onError={(e) => {
              // Fallback if image fails to load
              (e.target as HTMLImageElement).src = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400"><rect fill="%231a1a2e" width="400" height="400"/><text fill="%238b5cf6" font-size="48" x="50%" y="50%" text-anchor="middle" dominant-baseline="middle">IPFi</text></svg>';
            }}
          />
        )}
        {isVideo && (
          <video
            src={imageUrl}
            className="w-full h-full object-cover"
            muted
            loop
            onMouseEnter={(e) => e.currentTarget.play()}
            onMouseLeave={(e) => {
              e.currentTarget.pause();
              e.currentTarget.currentTime = 0;
            }}
          />
        )}
        {!isImage && !isVideo && (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-neon-purple/20 to-neon-cyan/20">
            <div className="text-center">
              <div className="w-16 h-16 rounded-2xl bg-white/10 flex items-center justify-center mx-auto mb-2">
                <span className="text-3xl">📄</span>
              </div>
              <p className="text-gray-400 text-sm">Document</p>
            </div>
          </div>
        )}

        {/* Overlay on hover */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

        {/* Quick Stats Overlay */}
        <div className="absolute bottom-0 left-0 right-0 p-4 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
          <div className="flex items-center justify-between text-white text-sm">
            <div className="flex items-center space-x-3">
              <span className="flex items-center">
                <TrendingUp className="w-4 h-4 mr-1" />
                {formatEth(post.totalInvested || '0')}
              </span>
              <span className="flex items-center">
                <GitBranch className="w-4 h-4 mr-1" />
                {post.remixCount || 0}
              </span>
            </div>
          </div>
        </div>

        {/* Remix Badge */}
        {post.parentTokenId && (
          <div className="absolute top-3 left-3">
            <span className="px-2 py-1 bg-neon-cyan/20 text-neon-cyan rounded-full text-xs flex items-center">
              <GitBranch className="w-3 h-3 mr-1" />
              Remix
            </span>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="p-4">
        <h3 className="font-semibold text-white truncate mb-1 group-hover:text-neon-purple transition-colors">
          {post.title || 'Untitled'}
        </h3>
        
        {post.description && (
          <p className="text-gray-400 text-sm line-clamp-2 mb-3">
            {post.description}
          </p>
        )}

        {/* Tags */}
        {post.tags && post.tags.length > 0 && (
          <div className="flex flex-wrap gap-1 mb-3">
            {post.tags.slice(0, 3).map((tag) => (
              <span
                key={tag}
                className="px-2 py-0.5 bg-white/5 text-gray-400 rounded-full text-xs"
              >
                {tag}
              </span>
            ))}
            {post.tags.length > 3 && (
              <span className="px-2 py-0.5 text-gray-500 text-xs">
                +{post.tags.length - 3}
              </span>
            )}
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between pt-3 border-t border-white/5">
          <div className="flex items-center space-x-2">
            <div className="w-6 h-6 rounded-full bg-gradient-to-br from-neon-purple to-neon-cyan flex items-center justify-center text-white text-xs">
              {post.owner?.slice(2, 4).toUpperCase()}
            </div>
            <span className="text-gray-400 text-sm">
              {shortenAddress(post.owner || '')}
            </span>
          </div>
          
          {post.teamMembers && post.teamMembers.length > 1 && (
            <span className="text-gray-500 text-xs">
              +{post.teamMembers.length - 1} team
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
