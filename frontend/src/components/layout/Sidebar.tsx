import { Link, useLocation } from 'react-router-dom';
import {
  Home,
  Heart,
  TrendingUp,
  Settings,
  HelpCircle,
  Film,
  Music,
  Image as ImageIcon,
  Video,
  Upload,
  Wallet,
} from 'lucide-react';

export default function Sidebar() {
  const location = useLocation();

  const navItems = [
    { icon: Home, label: 'Home', path: '/' },
    { icon: Upload, label: 'Create Asset', path: '/upload', highlight: true },
    { icon: Wallet, label: 'My Investments', path: '/investments' },
    { icon: Heart, label: 'Favorites', path: '/favorites' },
    { icon: Film, label: 'Movies', path: '/movies' },
    { icon: Music, label: 'Music', path: '/music' },
    { icon: ImageIcon, label: 'Pictures', path: '/pictures' },
    { icon: Video, label: 'Reels', path: '/reels' },
    { icon: TrendingUp, label: 'Trending', path: '/trending' },
  ];

  const bottomNavItems = [
    { icon: Settings, label: 'Settings', path: '/settings' },
    { icon: HelpCircle, label: 'Support', path: '/support' },
  ];

  const isActive = (path: string) => location.pathname === path;

  return (
    <aside className="fixed left-0 top-0 h-screen w-64 bg-[#1a2634] border-r border-white/5 flex flex-col z-40">
      {/* Logo */}
      <div className="p-6 border-b border-white/5">
        <Link to="/" className="flex items-center space-x-2">
          <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-[#f59e0b] to-[#d97706] flex items-center justify-center">
            <Film className="w-6 h-6 text-white" />
          </div>
          <span className="text-xl font-bold text-white">IPFi</span>
        </Link>
      </div>

      {/* Main Navigation */}
      <nav className="flex-1 overflow-y-auto py-4">
        <div className="px-3 space-y-1">
          {navItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={`flex items-center space-x-3 px-3 py-2.5 rounded-lg transition-all duration-200 ${
                item.highlight
                  ? 'bg-gradient-to-r from-[#f59e0b] to-[#d97706] text-white shadow-lg hover:shadow-xl'
                  : isActive(item.path)
                  ? 'bg-white/10 text-white'
                  : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <item.icon className="w-5 h-5" />
              <span className="text-sm font-medium">{item.label}</span>
            </Link>
          ))}
        </div>
      </nav>

      {/* Bottom Navigation */}
      <div className="border-t border-white/5 p-3">
        {bottomNavItems.map((item) => (
          <Link
            key={item.path}
            to={item.path}
            className={`flex items-center space-x-3 px-3 py-2.5 rounded-lg transition-all duration-200 ${
              isActive(item.path)
                ? 'bg-white/10 text-white'
                : 'text-gray-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <item.icon className="w-5 h-5" />
            <span className="text-sm font-medium">{item.label}</span>
          </Link>
        ))}
      </div>
    </aside>
  );
}
