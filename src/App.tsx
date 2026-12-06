import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, X } from 'lucide-react';
import { AppView, CarolSong, SongDraft } from './types/song';
import {
  CHRISTMAS_THEMES,
  ChristmasThemeId,
  loadSnowFromStorage,
  loadThemeFromStorage,
  saveSnowToStorage,
  saveThemeToStorage,
} from './types/theme';
import {
  AdminStatus,
  ApiError,
  createSongApi,
  createSongsBatchApi,
  deleteSongApi,
  fetchAdminStatus,
  fetchSongs,
  importSongsBackupApi,
  loadLocalFavoriteIds,
  loginAdmin,
  logoutAdmin,
  restoreDefaultSongsApi,
  saveLocalFavoriteIds,
  setupAdminPassword,
  updateSongApi,
} from './utils/api';
import { TopBar } from './components/TopBar';
import { SongIndexView } from './components/SongIndexView';
import { SearchView } from './components/SearchView';
import { LyricsReaderView } from './components/LyricsReaderView';
import { AdminPageView } from './components/AdminPageView';
import { SnowfallOverlay } from './components/SnowfallOverlay';

function getInitialViewFromPath(): AppView {
  if (typeof window !== 'undefined' && window.location.pathname.startsWith('/admin')) {
    return 'admin';
  }
  return 'index';
}

export default function App() {
  const [rawSongs, setRawSongs] = useState<CarolSong[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(() =>
    loadLocalFavoriteIds()
  );
  const [isLoadingSongs, setIsLoadingSongs] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Admin session token lives strictly in React memory (never localStorage/sessionStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminStatus, setAdminStatus] = useState<AdminStatus | null>(null);

  const [theme, setTheme] = useState<ChristmasThemeId>(() => loadThemeFromStorage());
  const [snowEnabled, setSnowEnabled] = useState<boolean>(() => loadSnowFromStorage());
  const [activeView, setActiveView] = useState<AppView>(getInitialViewFromPath);
  const [selectedSongId, setSelectedSongId] = useState<string | null>(null);
  const [editingSong, setEditingSong] = useState<CarolSong | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const isAdmin = Boolean(adminToken && adminStatus?.authenticated);

  const refreshSongs = useCallback(async () => {
    try {
      setLoadError(null);
      const list = await fetchSongs();
      setRawSongs(list);
    } catch {
      setLoadError('Unable to load songs right now. Please refresh and try again.');
    } finally {
      setIsLoadingSongs(false);
    }
  }, []);

  const refreshAdminStatus = useCallback(async (token: string | null) => {
    try {
      const status = await fetchAdminStatus(token);
      setAdminStatus(status);
      if (!status.authenticated && token) {
        setAdminToken(null);
      }
    } catch {
      setAdminStatus({ configured: true, usingEnvSecret: false, authenticated: false });
    }
  }, []);

  useEffect(() => {
    void refreshSongs();
    void refreshAdminStatus(null);
  }, [refreshSongs, refreshAdminStatus]);

  useEffect(() => {
    const onPopState = () => {
      setActiveView(getInitialViewFromPath());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    saveThemeToStorage(theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    const current = CHRISTMAS_THEMES.find((t) => t.id === theme);
    if (meta && current) {
      meta.setAttribute('content', current.themeColor);
    }
  }, [theme]);

  useEffect(() => {
    saveSnowToStorage(snowEnabled);
  }, [snowEnabled]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Global "/" keyboard shortcut to jump into Search when not editing text
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      navigateTo('search');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Merge server songs with visitor's local favorites
  const songs = useMemo(
    () =>
      rawSongs.map((song) => ({
        ...song,
        isFavorite: favoriteIds.has(song.id),
      })),
    [rawSongs, favoriteIds]
  );

  const selectedSong = useMemo(
    () => songs.find((s) => s.id === selectedSongId) ?? null,
    [songs, selectedSongId]
  );

  const navigateTo = (view: AppView) => {
    setEditingSong(null);
    setActiveView(view);
    const desiredPath = view === 'admin' ? '/admin' : '/';
    if (window.location.pathname !== desiredPath) {
      window.history.pushState({}, '', desiredPath);
    }
    if (view === 'admin') {
      void refreshAdminStatus(adminToken);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAdminError = (err: unknown): never => {
    if (err instanceof ApiError && err.status === 401) {
      setAdminToken(null);
      setAdminStatus((prev) =>
        prev ? { ...prev, authenticated: false } : prev
      );
      setToast('Admin session expired. Please sign in again.');
    }
    throw err;
  };

  const handleChangeTheme = (nextTheme: ChristmasThemeId) => {
    setTheme(nextTheme);
    const matched = CHRISTMAS_THEMES.find((t) => t.id === nextTheme);
    if (matched) {
      setToast(`Switched to ${matched.name} theme`);
    }
  };

  const handleToggleSnow = () => {
    setSnowEnabled((prev) => !prev);
  };

  const handleOpenSong = (songId: string) => {
    setSelectedSongId(songId);
    setActiveView('reader');
    if (window.location.pathname !== '/') {
      window.history.pushState({}, '', '/');
    }
  };

  const handleToggleFavorite = (songId: string) => {
    setFavoriteIds((prev) => {
      const next = new Set(prev);
      if (next.has(songId)) {
        next.delete(songId);
      } else {
        next.add(songId);
      }
      saveLocalFavoriteIds(next);
      return next;
    });
  };

  const handleSetupAdmin = async (password: string) => {
    const token = await setupAdminPassword(password);
    setAdminToken(token);
    setAdminStatus({ configured: true, usingEnvSecret: false, authenticated: true });
    setToast('Admin password saved. Welcome to your Admin Console.');
  };

  const handleLoginAdmin = async (password: string) => {
    const token = await loginAdmin(password);
    setAdminToken(token);
    await refreshAdminStatus(token);
    setToast('Signed in as Admin');
  };

  const handleLogoutAdmin = async () => {
    await logoutAdmin(adminToken);
    setAdminToken(null);
    setEditingSong(null);
    setAdminStatus((prev) => (prev ? { ...prev, authenticated: false } : prev));
    setToast('Signed out of Admin');
  };

  const handleSaveSingle = async (draft: SongDraft) => {
    if (!adminToken) throw new ApiError('Please sign in as Admin first.', 401);
    try {
      if (draft.id) {
        const res = await updateSongApi(adminToken, draft.id, draft);
        setRawSongs(res.songs);
        setToast(`Saved changes to "${res.song.title}"`);
      } else {
        const res = await createSongApi(adminToken, draft);
        setRawSongs(res.songs);
        setToast(`Published "${res.song.title}" to My Carol songs`);
      }
    } catch (err) {
      handleAdminError(err);
    }
  };

  const handleSaveBatch = async (drafts: SongDraft[]) => {
    if (!adminToken) throw new ApiError('Please sign in as Admin first.', 401);
    try {
      const res = await createSongsBatchApi(adminToken, drafts);
      setRawSongs(res.songs);
      setToast(`Published ${res.createdCount} carols to My Carol songs`);
    } catch (err) {
      handleAdminError(err);
    }
  };

  const handleDeleteSong = async (songId: string) => {
    if (!adminToken) return;
    const target = songs.find((s) => s.id === songId);
    try {
      const res = await deleteSongApi(adminToken, songId);
      setRawSongs(res.songs);
      if (selectedSongId === songId) {
        setSelectedSongId(null);
        if (activeView === 'reader') {
          setActiveView('index');
        }
      }
      if (target) {
        setToast(`Removed "${target.title}" from songbook`);
      }
    } catch (err) {
      handleAdminError(err);
    }
  };

  const handleImportBackup = async (importedSongs: CarolSong[]) => {
    if (!adminToken) throw new ApiError('Please sign in as Admin first.', 401);
    try {
      const res = await importSongsBackupApi(adminToken, importedSongs);
      setRawSongs(res.songs);
      setToast(`Imported ${res.importedCount} carols`);
    } catch (err) {
      handleAdminError(err);
    }
  };

  const handleRestoreStarterCarols = async () => {
    if (!adminToken) throw new ApiError('Please sign in as Admin first.', 401);
    try {
      const res = await restoreDefaultSongsApi(adminToken);
      setRawSongs(res.songs);
      setToast(
        res.restoredCount > 0
          ? `Restored ${res.restoredCount} classic starter carols`
          : 'All classic starter carols are already present'
      );
    } catch (err) {
      handleAdminError(err);
    }
  };

  const handleEditFromReader = (song: CarolSong) => {
    setEditingSong(song);
    setActiveView('admin');
    if (window.location.pathname !== '/admin') {
      window.history.pushState({}, '', '/admin');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="relative flex min-h-dvh flex-col bg-canvas text-ink">
      <SnowfallOverlay enabled={snowEnabled} />

      <TopBar
        activeView={activeView}
        isAdmin={isAdmin}
        onNavigate={navigateTo}
      />

      <main className="relative z-10 flex-1">
        {loadError && activeView !== 'admin' && (
          <div className="mx-auto max-w-7xl px-4 pt-4 sm:px-6 lg:px-8">
            <div
              role="alert"
              className="flex items-center justify-between gap-3 rounded-xl border border-danger-border bg-danger-bg px-4 py-3 text-sm text-danger-text"
            >
              <span>{loadError}</span>
              <button
                type="button"
                onClick={() => void refreshSongs()}
                className="cursor-pointer rounded-lg border border-danger-border bg-elevated px-3 py-1 text-xs font-semibold text-ink"
              >
                Retry
              </button>
            </div>
          </div>
        )}

        {activeView === 'index' && (
          <SongIndexView
            songs={songs}
            isLoading={isLoadingSongs}
            theme={theme}
            onChangeTheme={handleChangeTheme}
            snowEnabled={snowEnabled}
            onToggleSnow={handleToggleSnow}
            onSelectSong={handleOpenSong}
            onToggleFavorite={handleToggleFavorite}
          />
        )}

        {activeView === 'favorites' && (
          <SongIndexView
            songs={songs}
            favoritesOnly
            isLoading={isLoadingSongs}
            theme={theme}
            onChangeTheme={handleChangeTheme}
            snowEnabled={snowEnabled}
            onToggleSnow={handleToggleSnow}
            onSelectSong={handleOpenSong}
            onToggleFavorite={handleToggleFavorite}
          />
        )}

        {activeView === 'search' && (
          <SearchView
            songs={songs}
            onSelectSong={handleOpenSong}
            onToggleFavorite={handleToggleFavorite}
          />
        )}

        {activeView === 'reader' && selectedSong && (
          <LyricsReaderView
            song={selectedSong}
            allSongs={songs}
            isAdmin={isAdmin}
            theme={theme}
            onChangeTheme={handleChangeTheme}
            onSelectSong={handleOpenSong}
            onBackToIndex={() => navigateTo('index')}
            onToggleFavorite={handleToggleFavorite}
            onEditSong={isAdmin ? handleEditFromReader : undefined}
            onDeleteSong={isAdmin ? (id) => void handleDeleteSong(id) : undefined}
          />
        )}

        {activeView === 'reader' && !selectedSong && (
          <SongIndexView
            songs={songs}
            isLoading={isLoadingSongs}
            theme={theme}
            onChangeTheme={handleChangeTheme}
            snowEnabled={snowEnabled}
            onToggleSnow={handleToggleSnow}
            onSelectSong={handleOpenSong}
            onToggleFavorite={handleToggleFavorite}
          />
        )}

        {activeView === 'admin' && (
          <AdminPageView
            songs={songs}
            adminStatus={adminStatus}
            isAuthenticated={isAdmin}
            editingSong={editingSong}
            theme={theme}
            onChangeTheme={handleChangeTheme}
            snowEnabled={snowEnabled}
            onToggleSnow={handleToggleSnow}
            onSetupAdmin={handleSetupAdmin}
            onLoginAdmin={handleLoginAdmin}
            onLogoutAdmin={handleLogoutAdmin}
            onSaveSingle={handleSaveSingle}
            onSaveBatch={handleSaveBatch}
            onDeleteSong={handleDeleteSong}
            onImportBackup={handleImportBackup}
            onRestoreStarterCarols={handleRestoreStarterCarols}
            onSelectSong={handleOpenSong}
            onStartEditSong={setEditingSong}
            onBackToPublicIndex={() => navigateTo('index')}
          />
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="no-print relative z-10 hidden border-t border-hairline bg-canvas py-6 md:block">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 text-xs text-muted sm:px-6 lg:px-8">
          <p>
            <span className="font-display font-medium text-ink">
              My Carol songs
            </span>{' '}
            · Christmas carol songbook
          </p>
          <p>Press / to search lyrics anytime</p>
        </div>
      </footer>

      {/* Subtle Confirmation Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed right-4 bottom-20 z-40 flex items-center gap-2.5 rounded-xl border border-strong-border bg-festive px-4 py-3 text-sm text-on-festive shadow-lg md:bottom-6"
        >
          <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="ml-1 cursor-pointer rounded p-0.5 text-on-festive/80 hover:text-on-festive"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
