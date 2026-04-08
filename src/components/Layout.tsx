import React from 'react';
import { Play, Upload, Share2, Library, User, LogOut } from 'lucide-react';
import { motion } from 'motion/react';
import { cn } from '@/src/lib/utils';

interface LayoutProps {
  children: React.ReactNode;
  activeTab: 'library' | 'upload' | 'profile';
  onTabChange: (tab: 'library' | 'upload' | 'profile') => void;
  user?: { name: string; email: string; photoURL?: string };
  onLogout?: () => void;
  isAuthenticated: boolean;
  onConnect: () => void;
}

export default function Layout({ children, activeTab, onTabChange, user, onLogout, isAuthenticated, onConnect }: LayoutProps) {
  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white font-sans selection:bg-orange-500/30">
      {/* Sidebar */}
      <aside className="fixed left-0 top-0 h-full w-64 border-r border-white/10 bg-[#0a0a0a] z-50 hidden md:flex flex-col">
        <div className="p-8">
          <div className="flex items-center gap-3 mb-12">
            <div className="w-10 h-10 bg-orange-500 rounded-xl flex items-center justify-center shadow-lg shadow-orange-500/20">
              <Play className="w-6 h-6 text-black fill-current" />
            </div>
            <h1 className="text-xl font-bold tracking-tight">StreamShare</h1>
          </div>

          <nav className="space-y-2">
            <NavItem
              icon={<Library className="w-5 h-5" />}
              label="Library"
              active={activeTab === 'library'}
              onClick={() => onTabChange('library')}
            />
            {isAuthenticated && (
              <NavItem
                icon={<Upload className="w-5 h-5" />}
                label="Upload"
                active={activeTab === 'upload'}
                onClick={() => onTabChange('upload')}
              />
            )}
            <NavItem
              icon={<User className="w-5 h-5" />}
              label="Profile"
              active={activeTab === 'profile'}
              onClick={() => onTabChange('profile')}
            />
          </nav>
        </div>

        <div className="mt-auto p-8 border-t border-white/10">
          {isAuthenticated ? (
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-orange-500/20 flex items-center justify-center border border-orange-500/30">
                <User className="w-5 h-5 text-orange-500" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">Connected</p>
                <button
                  onClick={onLogout}
                  className="text-xs text-white/50 hover:text-white flex items-center gap-1 transition-colors"
                >
                  <LogOut className="w-3 h-3" /> Disconnect
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={onConnect}
              className="w-full py-3 bg-white text-black text-sm font-bold rounded-xl hover:bg-white/90 transition-all"
            >
              Connect Drive
            </button>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <main className="md:pl-64 min-h-screen">
        <div className="max-w-7xl mx-auto p-8">
          {children}
        </div>
      </main>

      {/* Mobile Nav */}
      <nav className="fixed bottom-0 left-0 right-0 h-16 bg-[#0a0a0a] border-t border-white/10 flex items-center justify-around md:hidden z-50 px-4">
        <MobileNavItem
          icon={<Library className="w-6 h-6" />}
          active={activeTab === 'library'}
          onClick={() => onTabChange('library')}
        />
        {isAuthenticated && (
          <MobileNavItem
            icon={<Upload className="w-6 h-6" />}
            active={activeTab === 'upload'}
            onClick={() => onTabChange('upload')}
          />
        )}
        <MobileNavItem
          icon={<User className="w-6 h-6" />}
          active={activeTab === 'profile'}
          onClick={() => onTabChange('profile')}
        />
        {isAuthenticated && (
          <button
            onClick={onLogout}
            className="p-2 rounded-xl text-red-500/60 hover:text-red-500 transition-all"
          >
            <LogOut className="w-6 h-6" />
          </button>
        )}
      </nav>
    </div>
  );
}

function NavItem({ icon, label, active, onClick }: { icon: React.ReactNode; label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group",
        active
          ? "bg-white/10 text-white shadow-sm"
          : "text-white/50 hover:text-white hover:bg-white/5"
      )}
    >
      <span className={cn("transition-transform duration-200", active ? "scale-110" : "group-hover:scale-110")}>
        {icon}
      </span>
      <span className="font-medium">{label}</span>
      {active && (
        <motion.div
          layoutId="active-pill"
          className="ml-auto w-1.5 h-1.5 bg-orange-500 rounded-full"
        />
      )}
    </button>
  );
}

function MobileNavItem({ icon, active, onClick }: { icon: React.ReactNode; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "p-2 rounded-xl transition-all duration-200",
        active ? "text-orange-500 bg-orange-500/10" : "text-white/50"
      )}
    >
      {icon}
    </button>
  );
}
