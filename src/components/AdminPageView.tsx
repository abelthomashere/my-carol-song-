import { ChangeEvent, FormEvent, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  Download,
  FileUp,
  KeyRound,
  Lock,
  LogOut,
  Pencil,
  RotateCcw,
  Search,
  ShieldCheck,
  Snowflake,
  Trash2,
  Upload,
} from 'lucide-react';
import { CarolSong, SongDraft } from '../types/song';
import { CHRISTMAS_THEMES, ChristmasThemeId } from '../types/theme';
import { AdminStatus } from '../utils/api';
import {
  exportSongAsText,
  exportSongbookBackup,
  formatSongNumber,
  getNextSongNumber,
  isValidSong,
} from '../utils/songStorage';
import { UploadSongView } from './UploadSongView';

type AdminTab = 'upload' | 'manage' | 'backup';

interface AdminPageViewProps {
  songs: CarolSong[];
  adminStatus: AdminStatus | null;
  isAuthenticated: boolean;
  editingSong: CarolSong | null;
  theme: ChristmasThemeId;
  onChangeTheme: (theme: ChristmasThemeId) => void;
  snowEnabled: boolean;
  onToggleSnow: () => void;
  onSetupAdmin: (password: string) => Promise<void>;
  onLoginAdmin: (password: string) => Promise<void>;
  onLogoutAdmin: () => Promise<void>;
  onSaveSingle: (draft: SongDraft) => Promise<void>;
  onSaveBatch: (drafts: SongDraft[]) => Promise<void>;
  onDeleteSong: (songId: string) => Promise<void>;
  onImportBackup: (songs: CarolSong[]) => Promise<void>;
  onRestoreStarterCarols: () => Promise<void>;
  onSelectSong: (songId: string) => void;
  onStartEditSong: (song: CarolSong | null) => void;
  onBackToPublicIndex: () => void;
}

export function AdminPageView({
  songs,
  adminStatus,
  isAuthenticated,
  editingSong,
  theme,
  onChangeTheme,
  snowEnabled,
  onToggleSnow,
  onSetupAdmin,
  onLoginAdmin,
  onLogoutAdmin,
  onSaveSingle,
  onSaveBatch,
  onDeleteSong,
  onImportBackup,
  onRestoreStarterCarols,
  onSelectSong,
  onStartEditSong,
  onBackToPublicIndex,
}: AdminPageViewProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>(
    editingSong ? 'upload' : 'manage'
  );
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [manageQuery, setManageQuery] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [backupNotice, setBackupNotice] = useState<string | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [confirmRestore, setConfirmRestore] = useState(false);
  const [busyAction, setBusyAction] = useState(false);

  const backupInputRef = useRef<HTMLInputElement>(null);

  const currentTab: AdminTab = editingSong ? 'upload' : activeTab;

  const filteredSongs = useMemo(() => {
    const q = manageQuery.trim().toLowerCase();
    const sorted = [...songs].sort((a, b) => a.number - b.number);
    if (!q) return sorted;
    return sorted.filter(
      (song) =>
        song.title.toLowerCase().includes(q) ||
        song.author.toLowerCase().includes(q) ||
        song.category.toLowerCase().includes(q) ||
        String(song.number).includes(q)
    );
  }, [songs, manageQuery]);

  const handleSetupSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    if (password.length < 6) {
      setAuthError('Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setAuthError('Passwords do not match.');
      return;
    }

    setAuthSubmitting(true);
    try {
      await onSetupAdmin(password);
      setPassword('');
      setConfirmPassword('');
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Unable to create admin password.'
      );
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    if (!password) {
      setAuthError('Please enter your admin password.');
      return;
    }

    setAuthSubmitting(true);
    try {
      await onLoginAdmin(password);
      setPassword('');
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Incorrect admin password.'
      );
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleBackupImport = async (e: ChangeEvent<HTMLInputElement>) => {
    setBackupError(null);
    setBackupNotice(null);
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const list = Array.isArray(parsed) ? parsed : parsed?.songs;
      if (!Array.isArray(list)) {
        setBackupError('That file is not a valid My Carol songs backup.');
        return;
      }
      const validSongs = list.filter(isValidSong);
      if (validSongs.length === 0) {
        setBackupError('No valid carols were found in that backup file.');
        return;
      }
      setBusyAction(true);
      await onImportBackup(validSongs);
      setBackupNotice(`Imported carols from ${file.name} into the shared songbook.`);
    } catch (err) {
      setBackupError(
        err instanceof Error ? err.message : 'Failed to import backup file.'
      );
    } finally {
      setBusyAction(false);
      if (backupInputRef.current) {
        backupInputRef.current.value = '';
      }
    }
  };

  // Loading status check
  if (!adminStatus) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <p className="text-sm text-muted">Checking admin access…</p>
      </div>
    );
  }

  // Unauthenticated Gate: First-Run Setup OR Sign In
  if (!isAuthenticated) {
    const needsFirstRunSetup = !adminStatus.configured;

    return (
      <div className="mx-auto max-w-lg px-4 pt-10 pb-24 sm:px-6 lg:pb-16">
        <div className="rounded-2xl border border-hairline bg-elevated p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface text-festive">
              {needsFirstRunSetup ? (
                <KeyRound className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Lock className="h-5 w-5" aria-hidden="true" />
              )}
            </div>
            <div>
              <p className="text-xs font-medium text-pine">
                Owner Access Only
              </p>
              <h1 className="font-display text-2xl font-semibold text-ink sm:text-3xl">
                {needsFirstRunSetup ? 'Set Up Admin Password' : 'Admin Sign In'}
              </h1>
            </div>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-muted">
            {needsFirstRunSetup
              ? 'Create your private admin password to unlock uploading, editing, and managing carols. Everyone else will only be able to browse, search, and read lyrics.'
              : 'Sign in with your admin password to upload new carol lyrics, edit songs, or manage the shared songbook.'}
          </p>

          {authError && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2.5 rounded-xl border border-danger-border bg-danger-bg px-4 py-3 text-sm text-danger-text"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{authError}</span>
            </div>
          )}

          {needsFirstRunSetup ? (
            <form onSubmit={handleSetupSubmit} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="admin-new-password"
                  className="block text-xs font-semibold text-ink"
                >
                  Create Admin Password (min. 6 characters)
                </label>
                <input
                  id="admin-new-password"
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1.5 min-h-[46px] w-full rounded-xl border border-strong-border bg-canvas px-4 text-sm text-ink focus:border-festive focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-confirm-password"
                  className="block text-xs font-semibold text-ink"
                >
                  Confirm Password
                </label>
                <input
                  id="admin-confirm-password"
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="mt-1.5 min-h-[46px] w-full rounded-xl border border-strong-border bg-canvas px-4 text-sm text-ink focus:border-festive focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={authSubmitting}
                className="inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-festive px-5 py-2.5 text-sm font-semibold text-on-festive transition-colors hover:bg-festive-hover disabled:opacity-60"
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>
                  {authSubmitting ? 'Saving Password…' : 'Claim Admin Access'}
                </span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleLoginSubmit} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="admin-password"
                  className="block text-xs font-semibold text-ink"
                >
                  Admin Password
                </label>
                <input
                  id="admin-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your admin password"
                  className="mt-1.5 min-h-[46px] w-full rounded-xl border border-strong-border bg-canvas px-4 text-sm text-ink placeholder-muted/70 focus:border-festive focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={authSubmitting}
                className="inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-festive px-5 py-2.5 text-sm font-semibold text-on-festive transition-colors hover:bg-festive-hover disabled:opacity-60"
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>{authSubmitting ? 'Signing In…' : 'Sign In to Admin'}</span>
              </button>
            </form>
          )}

          <div className="mt-6 border-t border-hairline pt-4 text-center">
            <button
              type="button"
              onClick={onBackToPublicIndex}
              className="cursor-pointer text-xs font-medium text-pine underline underline-offset-4 hover:text-ink"
            >
              Return to Public Songbook Index
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Authenticated Admin Workspace
  return (
    <div className="mx-auto max-w-6xl px-4 pt-6 pb-24 sm:px-6 lg:px-8 lg:pb-16">
      {/* Admin Header */}
      <header className="flex flex-col justify-between gap-4 border-b border-hairline pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-pine">
            Admin Console · Only Signed-In Owner Can Upload or Edit
          </p>
          <h1 className="font-display mt-1.5 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            Manage My Carol songs
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            Songs uploaded here are published to the shared index where everyone can search and read lyrics.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onBackToPublicIndex}
            className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border border-strong-border bg-elevated px-4 text-xs font-semibold text-ink transition-colors hover:bg-surface"
          >
            <BookOpen className="h-4 w-4 text-pine" aria-hidden="true" />
            <span>View Public Index</span>
          </button>
          <button
            type="button"
            onClick={() => void onLogoutAdmin()}
            className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border border-hairline bg-surface px-4 text-xs font-semibold text-ink transition-colors hover:bg-hover-row"
          >
            <LogOut className="h-4 w-4 text-festive" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      {/* Admin Workspace Tabs */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <div
          role="tablist"
          aria-label="Admin sections"
          className="inline-flex items-center gap-1 rounded-xl border border-hairline bg-surface p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={currentTab === 'upload'}
            onClick={() => {
              onStartEditSong(null);
              setActiveTab('upload');
            }}
            className={`inline-flex min-h-[40px] cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg px-4 text-xs font-semibold transition-colors ${
              currentTab === 'upload'
                ? 'bg-festive text-on-festive'
                : 'text-ink hover:bg-elevated'
            }`}
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{editingSong ? 'Edit Carol' : 'Upload Song'}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={currentTab === 'manage'}
            onClick={() => {
              onStartEditSong(null);
              setActiveTab('manage');
            }}
            className={`inline-flex min-h-[40px] cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg px-4 text-xs font-semibold transition-colors ${
              currentTab === 'manage'
                ? 'bg-festive text-on-festive'
                : 'text-ink hover:bg-elevated'
            }`}
          >
            <span>All Songs ({songs.length})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={currentTab === 'backup'}
            onClick={() => {
              onStartEditSong(null);
              setActiveTab('backup');
            }}
            className={`inline-flex min-h-[40px] cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg px-4 text-xs font-semibold transition-colors ${
              currentTab === 'backup'
                ? 'bg-festive text-on-festive'
                : 'text-ink hover:bg-elevated'
            }`}
          >
            <span>Backup & Themes</span>
          </button>
        </div>
      </div>

      {/* Tab 1: Upload / Edit Carol */}
      {currentTab === 'upload' && (
        <div className="mt-6">
          <UploadSongView
            key={editingSong?.id ?? 'new-song'}
            embedded
            nextNumber={getNextSongNumber(songs)}
            editingSong={editingSong}
            onSaveSingle={async (draft) => {
              await onSaveSingle(draft);
              onStartEditSong(null);
              setActiveTab('manage');
            }}
            onSaveBatch={async (drafts) => {
              await onSaveBatch(drafts);
              setActiveTab('manage');
            }}
            onCancel={() => {
              onStartEditSong(null);
              setActiveTab('manage');
            }}
          />
        </div>
      )}

      {/* Tab 2: Manage Published Songs */}
      {currentTab === 'manage' && (
        <section className="mt-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 sm:max-w-md">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-pine"
                aria-hidden="true"
              />
              <input
                type="search"
                value={manageQuery}
                onChange={(e) => setManageQuery(e.target.value)}
                placeholder="Filter songs to edit or delete..."
                aria-label="Filter songs in admin manager"
                className="min-h-[44px] w-full rounded-xl border border-strong-border bg-elevated pr-4 pl-10 text-sm text-ink placeholder-muted/70 focus:border-festive focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                onStartEditSong(null);
                setActiveTab('upload');
              }}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-festive px-5 text-sm font-medium text-on-festive transition-colors hover:bg-festive-hover"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>Upload New Carol</span>
            </button>
          </div>

          <div className="mt-4 divide-y divide-hairline border-t border-b border-strong-border/70">
            {filteredSongs.map((song) => {
              const isConfirming = deletingId === song.id;
              return (
                <div
                  key={song.id}
                  className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 items-baseline gap-4">
                    <span className="w-8 shrink-0 text-sm font-semibold tabular-nums text-pine">
                      {formatSongNumber(song.number)}
                    </span>
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onSelectSong(song.id)}
                        className="font-display cursor-pointer truncate text-left text-lg font-medium text-ink hover:text-festive"
                      >
                        {song.title}
                      </button>
                      <p className="text-xs text-muted">
                        {song.author} · {song.category}
                        {song.musicalKey ? ` · ${song.musicalKey}` : ''}
                      </p>
                    </div>
                  </div>

                  {isConfirming ? (
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs font-medium text-danger-text">
                        Delete?
                      </span>
                      <button
                        type="button"
                        onClick={() => setDeletingId(null)}
                        className="min-h-[38px] cursor-pointer rounded-lg border border-hairline bg-elevated px-3 text-xs font-medium text-ink"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={busyAction}
                        onClick={async () => {
                          setBusyAction(true);
                          try {
                            await onDeleteSong(song.id);
                          } finally {
                            setDeletingId(null);
                            setBusyAction(false);
                          }
                        }}
                        className="min-h-[38px] cursor-pointer rounded-lg bg-festive px-3.5 text-xs font-medium text-on-festive hover:bg-festive-hover"
                      >
                        Confirm
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onStartEditSong(song);
                          setActiveTab('upload');
                        }}
                        className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-lg border border-hairline bg-elevated px-3 text-xs font-medium text-ink hover:bg-surface"
                      >
                        <Pencil className="h-3.5 w-3.5 text-pine" aria-hidden="true" />
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => exportSongAsText(song)}
                        aria-label={`Download ${song.title} as text`}
                        className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-lg border border-hairline bg-elevated px-3 text-xs font-medium text-ink hover:bg-surface"
                      >
                        <Download className="h-3.5 w-3.5 text-pine" aria-hidden="true" />
                        <span>.txt</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeletingId(song.id)}
                        aria-label={`Delete ${song.title}`}
                        className="inline-flex min-h-[40px] min-w-[40px] cursor-pointer items-center justify-center rounded-lg border border-hairline bg-elevated text-muted hover:border-danger-border hover:bg-danger-bg hover:text-danger-text"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}

            {filteredSongs.length === 0 && (
              <p className="py-10 text-center text-sm text-muted">
                No carols match your filter.
              </p>
            )}
          </div>
        </section>
      )}

      {/* Tab 3: Backup & Christmas Themes */}
      {currentTab === 'backup' && (
        <div className="mt-6 space-y-8">
          {backupNotice && (
            <div
              role="status"
              className="flex items-center gap-2.5 rounded-xl border border-notice-border bg-notice-bg px-4 py-3 text-sm text-ink"
            >
              <Check className="h-4 w-4 shrink-0 text-pine" aria-hidden="true" />
              <span>{backupNotice}</span>
            </div>
          )}

          {backupError && (
            <div
              role="alert"
              className="flex items-center gap-2.5 rounded-xl border border-danger-border bg-danger-bg px-4 py-3 text-sm text-danger-text"
            >
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{backupError}</span>
            </div>
          )}

          {/* Backup & Restore Actions */}
          <section className="divide-y divide-hairline border-t border-b border-strong-border/70">
            <div className="flex flex-col justify-between gap-4 py-5 sm:flex-row sm:items-center">
              <div>
                <h2 className="font-display text-xl font-medium text-ink">
                  Download Songbook Backup
                </h2>
                <p className="mt-1 text-sm text-muted">
                  Export all {songs.length} published carols to a portable .json archive.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  exportSongbookBackup(songs);
                  setBackupNotice('Songbook JSON backup downloaded.');
                }}
                className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-lg border border-strong-border bg-surface px-5 text-sm font-medium text-ink hover:bg-hover-row"
              >
                <Download className="h-4 w-4 text-pine" aria-hidden="true" />
                <span>Export JSON</span>
              </button>
            </div>

            <div className="flex flex-col justify-between gap-4 py-5 sm:flex-row sm:items-center">
              <div>
                <h2 className="font-display text-xl font-medium text-ink">
                  Import Backup File
                </h2>
                <p className="mt-1 text-sm text-muted">
                  Merge carols from a saved .json backup directly into the published songbook.
                </p>
              </div>
              <div className="shrink-0">
                <input
                  ref={backupInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleBackupImport}
                  id="admin-backup-import"
                  className="sr-only"
                />
                <label
                  htmlFor="admin-backup-import"
                  className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-strong-border bg-elevated px-5 text-sm font-medium text-ink hover:bg-hover-row"
                >
                  <FileUp className="h-4 w-4 text-pine" aria-hidden="true" />
                  <span>Import JSON</span>
                </label>
              </div>
            </div>

            <div className="flex flex-col justify-between gap-4 py-5 sm:flex-row sm:items-center">
              <div>
                <h2 className="font-display text-xl font-medium text-ink">
                  Restore Classic Starter Carols
                </h2>
                <p className="mt-1 text-sm text-muted">
                  Re-add any missing default public-domain carols without touching your uploaded songs.
                </p>
              </div>
              {!confirmRestore ? (
                <button
                  type="button"
                  onClick={() => setConfirmRestore(true)}
                  className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-lg border border-hairline bg-elevated px-5 text-sm font-medium text-muted hover:bg-surface hover:text-ink"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span>Restore Classics</span>
                </button>
              ) : (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConfirmRestore(false)}
                    className="min-h-[40px] cursor-pointer rounded-lg border border-hairline bg-elevated px-3.5 text-xs font-medium text-ink"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={async () => {
                      setBusyAction(true);
                      try {
                        await onRestoreStarterCarols();
                        setConfirmRestore(false);
                        setBackupNotice('Classic starter carols restored.');
                      } finally {
                        setBusyAction(false);
                      }
                    }}
                    className="min-h-[40px] cursor-pointer rounded-lg bg-festive px-4 text-xs font-medium text-on-festive hover:bg-festive-hover"
                  >
                    Confirm Restore
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* Christmas Themes Preview */}
          <section>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-2xl font-medium text-ink">
                Christmas Themes
              </h2>
              <button
                type="button"
                onClick={onToggleSnow}
                aria-pressed={snowEnabled}
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg border border-hairline bg-elevated px-4 text-xs font-semibold text-ink hover:bg-surface"
              >
                <Snowflake className="h-4 w-4 text-pine" aria-hidden="true" />
                <span>{snowEnabled ? 'Gentle Snowfall: On' : 'Gentle Snowfall: Off'}</span>
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
              {CHRISTMAS_THEMES.map((item) => {
                const active = item.id === theme;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onChangeTheme(item.id)}
                    aria-pressed={active}
                    className={`flex cursor-pointer flex-col justify-between rounded-2xl border p-5 text-left transition-colors ${
                      active
                        ? 'border-festive bg-surface ring-1 ring-festive'
                        : 'border-hairline bg-elevated hover:bg-surface'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-1.5">
                        {item.swatches.map((hex, i) => (
                          <span
                            key={i}
                            className="h-5 flex-1 rounded-md border border-black/10"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                      <h3 className="font-display mt-4 text-lg font-medium text-ink">
                        {item.name}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-muted">
                        {item.description}
                      </p>
                    </div>
                    <p className="mt-4 text-xs font-semibold text-pine">
                      {active ? 'Active Theme' : 'Apply Theme'}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
