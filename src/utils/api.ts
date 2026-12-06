import { CarolSong, SongDraft } from '../types/song';

const FAVORITES_STORAGE_KEY = 'my_carol_songs_favorites_v1';

export interface AdminStatus {
  configured: boolean;
  usingEnvSecret: boolean;
  authenticated: boolean;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function parseJsonResponse<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const message =
      typeof data.error === 'string'
        ? data.error
        : `Request failed with status ${res.status}`;
    throw new ApiError(message, res.status);
  }
  return data as T;
}

function authHeaders(token: string | null): HeadersInit {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export async function fetchSongs(): Promise<CarolSong[]> {
  const res = await fetch('/api/songs');
  const data = await parseJsonResponse<{ songs: CarolSong[] }>(res);
  return data.songs;
}

export async function fetchAdminStatus(token: string | null): Promise<AdminStatus> {
  const res = await fetch('/api/admin/status', {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  return parseJsonResponse<AdminStatus>(res);
}

export async function setupAdminPassword(password: string): Promise<string> {
  const res = await fetch('/api/admin/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  const data = await parseJsonResponse<{ token: string }>(res);
  return data.token;
}

export async function loginAdmin(password: string): Promise<string> {
  const res = await fetch('/api/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  const data = await parseJsonResponse<{ token: string }>(res);
  return data.token;
}

export async function logoutAdmin(token: string | null): Promise<void> {
  if (!token) return;
  await fetch('/api/admin/logout', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  }).catch(() => undefined);
}

export async function createSongApi(
  token: string,
  draft: SongDraft
): Promise<{ song: CarolSong; songs: CarolSong[] }> {
  const res = await fetch('/api/songs', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(draft),
  });
  return parseJsonResponse<{ song: CarolSong; songs: CarolSong[] }>(res);
}

export async function createSongsBatchApi(
  token: string,
  drafts: SongDraft[]
): Promise<{ createdCount: number; songs: CarolSong[] }> {
  const res = await fetch('/api/songs/batch', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify({ songs: drafts }),
  });
  return parseJsonResponse<{ createdCount: number; songs: CarolSong[] }>(res);
}

export async function updateSongApi(
  token: string,
  songId: string,
  draft: SongDraft
): Promise<{ song: CarolSong; songs: CarolSong[] }> {
  const res = await fetch(`/api/songs/${encodeURIComponent(songId)}`, {
    method: 'PUT',
    headers: authHeaders(token),
    body: JSON.stringify(draft),
  });
  return parseJsonResponse<{ song: CarolSong; songs: CarolSong[] }>(res);
}

export async function deleteSongApi(
  token: string,
  songId: string
): Promise<{ songs: CarolSong[] }> {
  const res = await fetch(`/api/songs/${encodeURIComponent(songId)}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
  return parseJsonResponse<{ songs: CarolSong[] }>(res);
}

export async function importSongsBackupApi(
  token: string,
  songs: CarolSong[]
): Promise<{ importedCount: number; songs: CarolSong[] }> {
  const res = await fetch('/api/songs/import', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify({ songs }),
  });
  return parseJsonResponse<{ importedCount: number; songs: CarolSong[] }>(res);
}

export async function restoreDefaultSongsApi(
  token: string
): Promise<{ restoredCount: number; songs: CarolSong[] }> {
  const res = await fetch('/api/songs/restore-defaults', {
    method: 'POST',
    headers: authHeaders(token),
  });
  return parseJsonResponse<{ restoredCount: number; songs: CarolSong[] }>(res);
}

export function loadLocalFavoriteIds(): Set<string> {
  try {
    const raw = window.localStorage.getItem(FAVORITES_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((item): item is string => typeof item === 'string'));
  } catch {
    return new Set();
  }
}

export function saveLocalFavoriteIds(ids: Set<string>): void {
  try {
    window.localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(Array.from(ids)));
  } catch {
    // Ignore local storage errors
  }
}
