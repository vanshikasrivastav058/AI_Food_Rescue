import { useState } from 'react';
import { ChevronDown, LogOut, Menu, Shield, User as UserIcon, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { PageId } from '../routes';

interface NavbarProps {
  currentPage: PageId;
  onNavigate: (page: PageId) => void;
}

export function Navbar({ currentPage, onNavigate }: NavbarProps) {
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  const primaryLinks: { id: PageId; label: string }[] = [
    { id: 'donate', label: 'Donate Food' },
    { id: 'find-food', label: 'Find Food' },
    { id: 'organisations', label: 'Organisations' },
    { id: 'assistant', label: 'AI Assistant' },
    { id: 'impact', label: 'Impact' },
  ];

  const allPages: { id: PageId; label: string }[] = [
    { id: 'home', label: 'Home' },
    { id: 'donate', label: 'Donate Food' },
    { id: 'find-food', label: 'Find Food' },
    { id: 'organisations', label: 'Nearby Organisations' },
    { id: 'assistant', label: 'AI Food Assistant' },
    { id: 'impact', label: 'Impact Dashboard' },
    { id: 'about', label: 'About Us' },
    { id: 'contact', label: 'Contact Us' },
    { id: 'auth', label: 'Login & Register' },
    { id: 'admin', label: 'Admin Dashboard' },
  ];

  const handleGo = (page: PageId) => {
    setMobileOpen(false);
    setAccountOpen(false);
    onNavigate(page);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FAFAF5]/95 backdrop-blur-sm border-b border-[#C9DFCF]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line brand wordmark */}
        <a
          href="#/"
          onClick={(e) => {
            e.preventDefault();
            handleGo('home');
          }}
          className="font-display text-lg font-bold tracking-tight text-[#355B45] whitespace-nowrap shrink-0 hover:opacity-85 transition-opacity"
        >
          AI Food Rescue
        </a>

        {/* Zone 2: 5 concise single-line text links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-[#55705F]"
        >
          {primaryLinks.map((link) => {
            const active = currentPage === link.id;
            return (
              <a
                key={link.id}
                href={`#/${link.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  handleGo(link.id);
                }}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  active
                    ? 'text-[#355B45] border-[#355B45] font-semibold'
                    : 'border-transparent hover:text-[#355B45] hover:border-[#C9DFCF]'
                }`}
              >
                {link.label}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action + mobile toggle */}
        <div className="flex items-center gap-3 shrink-0">
          {!user ? (
            <button
              type="button"
              onClick={() => handleGo('auth')}
              className="hidden sm:inline-flex items-center px-4 py-2 text-xs font-semibold rounded-lg bg-[#355B45] text-[#FAFAF5] hover:bg-[#294735] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          ) : (
            <div className="relative hidden sm:block">
              <button
                type="button"
                onClick={() => setAccountOpen((prev) => !prev)}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#E8F0E8] text-[#355B45] border border-[#C9DFCF] hover:bg-[#DDEFE5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <UserIcon className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="max-w-[130px] truncate">{user.name}</span>
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              </button>

              {accountOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-xl border border-[#C9DFCF] bg-white shadow-md py-1.5 z-50">
                  <div className="px-3.5 py-2 border-b border-[#E8F0E8]">
                    <div className="text-xs font-semibold text-[#22392B] truncate">{user.name}</div>
                    <div className="text-xs text-[#55705F] capitalize">{user.role} account</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleGo('auth')}
                    className="w-full text-left px-3.5 py-2 text-xs text-[#22392B] hover:bg-[#E8F0E8] cursor-pointer"
                  >
                    My Account &amp; Activity
                  </button>
                  {user.role === 'admin' && (
                    <button
                      type="button"
                      onClick={() => handleGo('admin')}
                      className="w-full text-left px-3.5 py-2 text-xs text-[#355B45] font-medium hover:bg-[#E8F0E8] flex items-center gap-2 cursor-pointer"
                    >
                      <Shield className="w-3.5 h-3.5" />
                      Admin Dashboard
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleGo('about')}
                    className="w-full text-left px-3.5 py-2 text-xs text-[#22392B] hover:bg-[#E8F0E8] cursor-pointer"
                  >
                    About Us
                  </button>
                  <button
                    type="button"
                    onClick={() => handleGo('contact')}
                    className="w-full text-left px-3.5 py-2 text-xs text-[#22392B] hover:bg-[#E8F0E8] cursor-pointer"
                  >
                    Contact Us
                  </button>
                  <div className="border-t border-[#E8F0E8] mt-1 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setAccountOpen(false);
                        logout();
                        handleGo('home');
                      }}
                      className="w-full text-left px-3.5 py-2 text-xs text-[#7B3A33] hover:bg-[#F5ECEA] flex items-center gap-2 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden p-2 rounded-lg border border-[#C9DFCF] bg-white text-[#355B45] hover:bg-[#E8F0E8] cursor-pointer"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Responsive Mobile Drawer covering all 10 pages */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[#C9DFCF] bg-[#FAFAF5] px-4 py-4 space-y-1">
          <div className="grid grid-cols-2 gap-1.5">
            {allPages.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => handleGo(p.id)}
                className={`text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  currentPage === p.id
                    ? 'bg-[#355B45] text-[#FAFAF5]'
                    : 'bg-white border border-[#E8F0E8] text-[#22392B] hover:bg-[#E8F0E8]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          {user && (
            <button
              type="button"
              onClick={() => {
                logout();
                handleGo('home');
              }}
              className="w-full mt-2 px-3 py-2.5 rounded-lg text-sm font-medium text-[#7B3A33] bg-[#F5ECEA] text-center cursor-pointer"
            >
              Sign Out ({user.name})
            </button>
          )}
        </div>
      )}
    </header>
  );
}
