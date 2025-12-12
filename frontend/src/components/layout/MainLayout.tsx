import { ReactNode } from 'react';
import { Search, Bell, User } from 'lucide-react';
import { useAccount } from 'wagmi';
import { ConnectButton } from '@rainbow-me/rainbowkit';
import Sidebar from './Sidebar';

interface MainLayoutProps {
  children: ReactNode;
  showSidebar?: boolean;
  showSearch?: boolean;
}

export default function MainLayout({ 
  children, 
  showSidebar = true,
  showSearch = true 
}: MainLayoutProps) {
  const { address, isConnected } = useAccount();

  return (
    <div className="min-h-screen bg-[#1a2634] flex">
      {/* Sidebar */}
      {showSidebar && <Sidebar />}

      {/* Main Content Area */}
      <div className="flex-1 ml-64">
        {/* Header */}
        <header className="sticky top-0 z-30 bg-[#1a2634]/95 backdrop-blur-md border-b border-white/5">
          <div className="flex items-center justify-between px-8 py-4">
            {/* Search Bar */}
            {showSearch && (
              <div className="flex-1 max-w-xl">
                <div className="relative">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Search for movies, music, pictures, or reels..."
                    className="w-full pl-12 pr-4 py-2.5 bg-[#2a3f54] border border-white/10 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:border-[#f59e0b] transition-colors"
                  />
                </div>
              </div>
            )}

            {/* Right Section */}
            <div className="flex items-center space-x-4">
              {/* Notifications */}
              <button className="relative w-10 h-10 rounded-lg bg-white/5 hover:bg-white/10 flex items-center justify-center text-gray-400 hover:text-white transition-colors">
                <Bell className="w-5 h-5" />
                <span className="absolute top-1 right-1 w-2 h-2 bg-[#f59e0b] rounded-full" />
              </button>

              {/* Wallet Connection */}
              <div className="wallet-button-wrapper">
                <ConnectButton 
                  chainStatus="icon"
                  showBalance={false}
                />
              </div>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="min-h-[calc(100vh-73px)]">
          {children}
        </main>
      </div>
    </div>
  );
}
