import { NavLink } from 'react-router-dom';
import { 
  Home, 
  Upload, 
  User, 
  TrendingUp, 
  GitBranch,
  Wallet,
  Settings
} from 'lucide-react';
import { useAccount } from 'wagmi';

interface SidebarProps {
  className?: string;
}

const navItems = [
  { to: '/', label: 'Explore', icon: Home },
  { to: '/upload', label: 'Create', icon: Upload },
  { to: '/profile', label: 'My Profile', icon: User },
];

const actionItems = [
  { label: 'Trending', icon: TrendingUp, badge: 'Hot' },
  { label: 'Remixes', icon: GitBranch },
  { label: 'Investments', icon: Wallet },
];

export default function Sidebar({ className = '' }: SidebarProps) {
  const { address, isConnected } = useAccount();

  return (
    <aside className={`glass-card rounded-2xl p-4 ${className}`}>
      {/* Navigation */}
      <nav className="space-y-2">
        <p className="text-xs text-gray-500 uppercase tracking-wider px-3 mb-3">
          Navigation
        </p>
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `flex items-center space-x-3 px-3 py-2 rounded-xl transition-all duration-200 ${
                isActive
                  ? 'bg-gradient-to-r from-neon-purple/20 to-neon-cyan/20 text-white border border-neon-purple/30'
                  : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`
            }
          >
            <item.icon className="w-5 h-5" />
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>

      {/* Divider */}
      <div className="border-t border-white/10 my-4" />

      {/* Quick Actions */}
      <div className="space-y-2">
        <p className="text-xs text-gray-500 uppercase tracking-wider px-3 mb-3">
          Quick Actions
        </p>
        {actionItems.map((item) => (
          <button
            key={item.label}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-gray-400 hover:text-white hover:bg-white/5 transition-all duration-200"
          >
            <div className="flex items-center space-x-3">
              <item.icon className="w-5 h-5" />
              <span>{item.label}</span>
            </div>
            {item.badge && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-gradient-to-r from-neon-purple to-neon-cyan text-white">
                {item.badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Divider */}
      <div className="border-t border-white/10 my-4" />

      {/* Wallet Status */}
      {isConnected ? (
        <div className="glass-card rounded-xl p-3 bg-white/5">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-neon-purple to-neon-cyan flex items-center justify-center">
              <User className="w-5 h-5 text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm text-white truncate">
                {address?.slice(0, 6)}...{address?.slice(-4)}
              </p>
              <p className="text-xs text-green-400 flex items-center">
                <span className="w-1.5 h-1.5 rounded-full bg-green-400 mr-1" />
                Connected
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="glass-card rounded-xl p-3 bg-white/5 text-center">
          <Wallet className="w-8 h-8 text-gray-500 mx-auto mb-2" />
          <p className="text-sm text-gray-400">Connect wallet to continue</p>
        </div>
      )}

      {/* Settings */}
      <button className="w-full flex items-center space-x-3 px-3 py-2 rounded-xl text-gray-400 hover:text-white hover:bg-white/5 transition-all duration-200 mt-4">
        <Settings className="w-5 h-5" />
        <span>Settings</span>
      </button>
    </aside>
  );
}
