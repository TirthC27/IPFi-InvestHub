import { Play, Info, Plus, Heart } from 'lucide-react';
import { useState } from 'react';

interface HeroSectionProps {
  title: string;
  description: string;
  thumbnail: string;
  genres: string[];
  rating?: string;
  duration?: string;
  year?: string;
}

export default function HeroSection({
  title,
  description,
  thumbnail,
  genres,
  rating,
  duration,
  year,
}: HeroSectionProps) {
  const [isFavorite, setIsFavorite] = useState(false);

  return (
    <div className="relative h-[600px] -mt-6 mb-8">
      {/* Background Image */}
      <div className="absolute inset-0">
        <img
          src={thumbnail}
          alt={title}
          className="w-full h-full object-cover"
          onError={(e) => {
            const img = e.target as HTMLImageElement;
            img.src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTkyMCIgaGVpZ2h0PSI2MDAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PGxpbmVhckdyYWRpZW50IGlkPSJnIiB4MT0iMCUiIHkxPSIwJSIgeDI9IjEwMCUiIHkyPSIxMDAlIj48c3RvcCBvZmZzZXQ9IjAlIiBzdG9wLWNvbG9yPSIjMmEzZjU0Ii8+PHN0b3Agb2Zmc2V0PSIxMDAlIiBzdG9wLWNvbG9yPSIjMWEyNjM0Ii8+PC9saW5lYXJHcmFkaWVudD48L2RlZnM+PHJlY3Qgd2lkdGg9IjE5MjAiIGhlaWdodD0iNjAwIiBmaWxsPSJ1cmwoI2cpIi8+PC9zdmc+';
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#1a2634] via-[#1a2634]/80 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#1a2634] via-transparent to-transparent" />
      </div>

      {/* Content */}
      <div className="relative h-full flex items-center px-8">
        <div className="max-w-2xl space-y-6">
          {/* Genre Tags */}
          <div className="flex flex-wrap gap-2">
            {genres.map((genre, index) => (
              <span
                key={index}
                className="px-3 py-1 bg-white/10 backdrop-blur-md border border-white/20 rounded-full text-white text-xs font-medium"
              >
                {genre}
              </span>
            ))}
          </div>

          {/* Title */}
          <h1 className="text-6xl font-bold text-white leading-tight">
            {title}
          </h1>

          {/* Meta Info */}
          <div className="flex items-center space-x-4 text-sm text-gray-300">
            {year && <span className="font-semibold">{year}</span>}
            {rating && (
              <div className="flex items-center space-x-1">
                <span className="px-2 py-0.5 bg-[#f59e0b] rounded text-white text-xs font-bold">
                  {rating}
                </span>
              </div>
            )}
            {duration && <span>{duration}</span>}
          </div>

          {/* Description */}
          <p className="text-gray-300 text-lg leading-relaxed line-clamp-3">
            {description}
          </p>

          {/* Action Buttons */}
          <div className="flex items-center space-x-4 pt-4">
            <button className="flex items-center space-x-2 px-8 py-3 bg-white hover:bg-gray-200 rounded-lg text-gray-900 font-semibold transition-colors shadow-lg">
              <Play className="w-5 h-5 fill-current" />
              <span>Play Trailer</span>
            </button>
            
            <button className="flex items-center space-x-2 px-6 py-3 bg-white/20 hover:bg-white/30 backdrop-blur-md border border-white/30 rounded-lg text-white font-semibold transition-all">
              <Info className="w-5 h-5" />
              <span>More Info</span>
            </button>

            <button
              onClick={() => setIsFavorite(!isFavorite)}
              className={`w-12 h-12 rounded-lg flex items-center justify-center transition-all ${
                isFavorite
                  ? 'bg-red-500 text-white'
                  : 'bg-white/20 hover:bg-white/30 backdrop-blur-md border border-white/30 text-white'
              }`}
            >
              <Heart className={`w-5 h-5 ${isFavorite ? 'fill-current' : ''}`} />
            </button>

            <button className="w-12 h-12 rounded-lg bg-white/20 hover:bg-white/30 backdrop-blur-md border border-white/30 flex items-center justify-center text-white transition-all">
              <Plus className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
