import { BookOpen, Heart, Lock, Search, ShieldCheck } from 'lucide-react';
import { AppView } from '../types/song';

interface TopBarProps {
  activeView: AppView;
  isAdmin: boolean;
  onNavigate: (view: AppView) => void;
}

export function TopBar({ activeView, isAdmin, onNavigate }: TopBarProps) {
  const navItems: { id: AppView; label: string }[] = [
    { id: 'index', label: 'Index' },
    { id: 'search', label: 'Search' },
    { id: 'favorites', label: 'Favorites' },
  ];

  const isNavActive = (id: AppView) => {
    if (id === 'index' && activeView === 'reader') return true;
    return activeView === id;
  };

  return (
    <>
      <header className="no-print sticky top-0 z-30 h-14 border-b border-hairline bg-canvas/95 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          {/* Zone 1: Single-element Brand Wordmark */}
          <button
            type="button"
            onClick={() => onNavigate('index')}
            className="font-display cursor-pointer whitespace-nowrap shrink-0 text-xl font-semibold tracking-tight text-ink transition-colors hover:text-festive"
          >
            My Carol songs
          </button>

          {/* Zone 2: Public Reader Navigation Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-7 md:flex"
          >
            {navItems.map((item) => {
              const active = isNavActive(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`cursor-pointer whitespace-nowrap shrink-0 py-1 text-sm font-medium transition-colors duration-150 ${
                    active
                      ? 'border-b-2 border-festive text-ink'
                      : 'border-b-2 border-transparent text-muted hover:border-strong-border hover:text-ink'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Admin Page Entry */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className={`inline-flex min-h-[40px] cursor-pointer items-center gap-2 whitespace-nowrap shrink-0 rounded-lg px-4 py-2 text-sm font-medium transition-colors duration-150 active:scale-[0.98] ${
                activeView === 'admin' || isAdmin
                  ? 'bg-festive text-on-festive hover:bg-festive-hover'
                  : 'border border-strong-border bg-elevated text-ink hover:bg-surface'
              }`}
            >
              {isAdmin ? (
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Lock className="h-3.5 w-3.5 text-pine" aria-hidden="true" />
              )}
              <span>{isAdmin ? 'Admin Panel' : 'Admin'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Tab Bar — Public Index, Search, Favorites + Admin */}
      <nav
        aria-label="Mobile navigation"
        className="no-print fixed right-0 bottom-0 left-0 z-30 border-t border-hairline bg-canvas/95 backdrop-blur-md md:hidden"
      >
        <div className="grid h-14 grid-cols-4 items-center">
          <button
            type="button"
            onClick={() => onNavigate('index')}
            className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
              activeView === 'index' || activeView === 'reader'
                ? 'text-ink'
                : 'text-muted'
            }`}
          >
            <BookOpen
              className={`h-5 w-5 ${
                activeView === 'index' || activeView === 'reader'
                  ? 'text-festive'
                  : 'text-muted'
              }`}
              aria-hidden="true"
            />
            <span className="whitespace-nowrap">Index</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('search')}
            className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
              activeView === 'search' ? 'text-ink' : 'text-muted'
            }`}
          >
            <Search
              className={`h-5 w-5 ${
                activeView === 'search' ? 'text-festive' : 'text-muted'
              }`}
              aria-hidden="true"
            />
            <span className="whitespace-nowrap">Search</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('favorites')}
            className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
              activeView === 'favorites' ? 'text-ink' : 'text-muted'
            }`}
          >
            <Heart
              className={`h-5 w-5 ${
                activeView === 'favorites'
                  ? 'fill-festive text-festive'
                  : 'text-muted'
              }`}
              aria-hidden="true"
            />
            <span className="whitespace-nowrap">Favorites</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('admin')}
            className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
              activeView === 'admin' ? 'text-ink' : 'text-muted'
            }`}
          >
            {isAdmin ? (
              <ShieldCheck
                className={`h-5 w-5 ${
                  activeView === 'admin' ? 'text-festive' : 'text-pine'
                }`}
                aria-hidden="true"
              />
            ) : (
              <Lock
                className={`h-5 w-5 ${
                  activeView === 'admin' ? 'text-festive' : 'text-muted'
                }`}
                aria-hidden="true"
              />
            )}
            <span className="whitespace-nowrap">Admin</span>
          </button>
        </div>
      </nav>
    </>
  );
}
