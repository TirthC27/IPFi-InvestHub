import { useNavigate } from 'react-router-dom';
import { Heart, Play, Star, Plus } from 'lucide-react';
import { useState } from 'react';
import { Post } from '../../utils/api';
import { getIpfsUrl } from '../../utils/ipfs';
import { formatEth } from '../../utils/contracts';

interface PostCardProps {
  post: Post;
}

export default function PostCard({ post }: PostCardProps) {
  const navigate = useNavigate();
  const [isHovered, setIsHovered] = useState(false);
  const [isFavorite, setIsFavorite] = useState(false);

  const handleClick = () => {
    const id = post.tokenId || post.id || post.fileCid;
    navigate(`/post/${id}`);
  };

  // Better title handling
  let displayTitle = post.title || 'Untitled IP Asset';
  if (displayTitle.startsWith('content_') || displayTitle.length > 50) {
    displayTitle = `IP Asset #${post.tokenId || 'New'}`;
  }

  // Determine file type and content type
  const fileType = post.fileType || 'image/png';
  const isImage = fileType.startsWith('image/');
  const isVideo = fileType.startsWith('video/');
  const isAudio = fileType.startsWith('audio/');
  
  const imageUrl = post.fileUrl || getIpfsUrl(post.fileCid);

  // Determine content type badge
  let contentType: 'movie' | 'music' | 'pic' | 'reel' = 'pic';
  if (isVideo) contentType = 'reel';
  if (isAudio) contentType = 'music';

  // Calculate rating (mock - could be based on totalInvested)
  const rating = post.totalInvested ? 
    Math.min(5, Math.max(3, parseFloat(formatEth(post.totalInvested)) * 10)) : 4.5;

  return (
    <div
      onClick={handleClick}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className="group relative block cursor-pointer"
    >
      <div className="relative rounded-xl overflow-hidden bg-[#1f2937] shadow-lg transition-all duration-300 group-hover:scale-105 group-hover:shadow-2xl">
        {/* Thumbnail */}
        <div className="relative aspect-[2/3] overflow-hidden">
          {isImage && (
            <img
              src={imageUrl}
              alt={post.title || 'Content'}
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
              loading="lazy"
              onError={(e) => {
                (e.target as HTMLImageElement).src = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="400" height="600" viewBox="0 0 400 600"><rect fill="%231f2937" width="400" height="600"/><text fill="%23f59e0b" font-size="48" x="50%" y="50%" text-anchor="middle" dominant-baseline="middle">IPFi</text></svg>';
              }}
            />
          )}
          {isVideo && (
            <video
              src={imageUrl}
              className="w-full h-full object-cover"
              muted
              loop
              playsInline
            />
          )}
          {isAudio && (
            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#f59e0b] to-[#d97706]">
              <div className="text-center text-white">
                <svg className="w-24 h-24 mx-auto mb-4" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M18 3a1 1 0 00-1.196-.98l-10 2A1 1 0 006 5v9.114A4.369 4.369 0 005 14c-1.657 0-3 .895-3 2s1.343 2 3 2 3-.895 3-2V7.82l8-1.6v5.894A4.37 4.37 0 0015 12c-1.657 0-3 .895-3 2s1.343 2 3 2 3-.895 3-2V3z" />
                </svg>
                <p className="text-sm font-medium">Music</p>
              </div>
            </div>
          )}
          
          {/* Gradient Overlay */}
          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent opacity-60" />
          
          {/* Hover Overlay with Play Button */}
          {isHovered && (
            <div className="absolute inset-0 bg-black/60 flex items-center justify-center animate-fade-in">
              <div className="w-16 h-16 rounded-full bg-[#f59e0b] flex items-center justify-center transform transition-transform hover:scale-110">
                <Play className="w-8 h-8 text-white ml-1" />
              </div>
            </div>
          )}

          {/* Investment/Duration Badge */}
          {post.totalInvested && parseFloat(formatEth(post.totalInvested)) > 0 && (
            <div className="absolute top-3 right-3 px-2 py-1 bg-black/70 backdrop-blur-sm rounded text-xs text-[#f59e0b] font-bold">
              {formatEth(post.totalInvested)} IP
            </div>
          )}

          {/* Type Badge */}
          <div className="absolute top-3 left-3 px-2 py-1 bg-[#f59e0b]/90 backdrop-blur-sm rounded text-xs text-white font-semibold uppercase">
            {contentType}
          </div>

          {/* Quick Actions */}
          <div className="absolute bottom-3 right-3 flex space-x-2 opacity-0 group-hover:opacity-100 transition-opacity">
            <button
              onClick={(e) => {
                e.stopPropagation();
                setIsFavorite(!isFavorite);
              }}
              className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                isFavorite
                  ? 'bg-red-500 text-white'
                  : 'bg-white/20 backdrop-blur-sm text-white hover:bg-white/30'
              }`}
            >
              <Heart className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`} />
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
              }}
              className="w-8 h-8 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center text-white hover:bg-white/30 transition-colors"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Content Info */}
        <div className="p-3">
          <h3 className="text-white font-semibold text-sm truncate mb-1 group-hover:text-[#f59e0b] transition-colors">
            {displayTitle}
          </h3>
          
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center space-x-2 text-gray-400">
              <span className="truncate max-w-[100px]">
                {post.owner?.slice(0, 6)}...{post.owner?.slice(-4)}
              </span>
            </div>
            
            <div className="flex items-center space-x-1">
              <Star className="w-3 h-3 text-[#f59e0b] fill-current" />
              <span className="text-white font-semibold">{rating.toFixed(1)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
