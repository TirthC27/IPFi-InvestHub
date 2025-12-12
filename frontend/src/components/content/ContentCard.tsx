import { Link } from 'react-router-dom';
import { Play, Star, Heart, Plus } from 'lucide-react';
import { useState } from 'react';

interface ContentCardProps {
  id: string;
  title: string;
  thumbnail: string;
  year?: string;
  rating?: number;
  duration?: string;
  type: 'movie' | 'music' | 'pic' | 'reel';
  genre?: string;
}

export default function ContentCard({
  id,
  title,
  thumbnail,
  year,
  rating,
  duration,
  type,
  genre,
}: ContentCardProps) {
  const [isHovered, setIsHovered] = useState(false);
  const [isFavorite, setIsFavorite] = useState(false);

  return (
    <Link
      to={`/post/${id}`}
      className="group relative block"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div className="relative rounded-xl overflow-hidden bg-[#1f2937] shadow-lg transition-all duration-300 group-hover:scale-105 group-hover:shadow-2xl">
        {/* Thumbnail */}
        <div className="relative aspect-[2/3] overflow-hidden bg-gradient-to-br from-[#2a3f54] to-[#1a2634]">
          <img
            src={thumbnail || 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAwIiBoZWlnaHQ9IjYwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iNDAwIiBoZWlnaHQ9IjYwMCIgZmlsbD0iIzJhM2Y1NCIvPjwvc3ZnPg=='}
            alt={title}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
            onError={(e) => {
              const img = e.target as HTMLImageElement;
              img.style.display = 'none';
              // Show fallback icon
              const parent = img.parentElement;
              if (parent && !parent.querySelector('.fallback-icon')) {
                const fallback = document.createElement('div');
                fallback.className = 'fallback-icon absolute inset-0 flex items-center justify-center';
                fallback.innerHTML = `
                  <div class="text-center">
                    <svg class="w-16 h-16 mx-auto mb-2 text-[#f59e0b]" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z" />
                    </svg>
                    <p class="text-gray-400 text-xs font-medium">${type.toUpperCase()}</p>
                  </div>
                `;
                parent.appendChild(fallback);
              }
            }}
          />
          
          {/* Gradient Overlay */}
          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent opacity-60" />
          
          {/* Hover Overlay */}
          {isHovered && (
            <div className="absolute inset-0 bg-black/60 flex items-center justify-center animate-fade-in">
              <div className="w-16 h-16 rounded-full bg-[#f59e0b] flex items-center justify-center transform transition-transform hover:scale-110">
                <Play className="w-8 h-8 text-white ml-1" />
              </div>
            </div>
          )}

          {/* Duration Badge */}
          {duration && (
            <div className="absolute top-3 right-3 px-2 py-1 bg-black/70 backdrop-blur-sm rounded text-xs text-white font-medium">
              {duration}
            </div>
          )}

          {/* Type Badge */}
          <div className="absolute top-3 left-3 px-2 py-1 bg-[#f59e0b]/90 backdrop-blur-sm rounded text-xs text-white font-semibold uppercase">
            {type}
          </div>

          {/* Quick Actions */}
          <div className="absolute bottom-3 right-3 flex space-x-2 opacity-0 group-hover:opacity-100 transition-opacity">
            <button
              onClick={(e) => {
                e.preventDefault();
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
                e.preventDefault();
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
            {title}
          </h3>
          
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center space-x-2 text-gray-400">
              {year && <span>{year}</span>}
              {genre && (
                <>
                  <span>•</span>
                  <span>{genre}</span>
                </>
              )}
            </div>
            
            {rating && (
              <div className="flex items-center space-x-1">
                <Star className="w-3 h-3 text-[#f59e0b] fill-current" />
                <span className="text-white font-semibold">{rating}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </Link>
  );
}
