import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { DEFAULT_CAROL_SONGS } from './src/data/defaultSongs.ts';
import { SONG_CATEGORIES } from './src/types/song.ts';
import type { CarolSong, SongCategory } from './src/types/song.ts';

interface StoredAdminCredential {
  salt: string;
  hash: string;
  createdAt: string;
}

interface SongbookStore {
  songs: CarolSong[];
  adminCredential: StoredAdminCredential | null;
}

interface SessionRecord {
  expiresAt: number;
}

function resolveWritableDataDir(): string {
  const preferred = path.resolve(process.cwd(), 'data');
  try {
    if (!fs.existsSync(preferred)) {
      fs.mkdirSync(preferred, { recursive: true });
    }
    fs.accessSync(preferred, fs.constants.W_OK);
    return preferred;
  } catch {
    const fallback = path.resolve(os.tmpdir(), 'my-carol-songs-data');
    if (!fs.existsSync(fallback)) {
      fs.mkdirSync(fallback, { recursive: true });
    }
    return fallback;
  }
}

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = resolveWritableDataDir();
const STORE_PATH = path.resolve(DATA_DIR, 'songbook.json');
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
const MAX_TITLE_LENGTH = 160;
const MAX_AUTHOR_LENGTH = 140;
const MAX_KEY_LENGTH = 48;
const MAX_NOTES_LENGTH = 400;
const MAX_LYRICS_LENGTH = 40_000;

const activeSessions = new Map<string, SessionRecord>();
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadStore(): SongbookStore {
  ensureDataDir();
  if (!fs.existsSync(STORE_PATH)) {
    const initial: SongbookStore = {
      songs: DEFAULT_CAROL_SONGS.map((song) => ({ ...song, isFavorite: false })),
      adminCredential: null,
    };
    saveStore(initial);
    return initial;
  }

  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<SongbookStore>;
    const songs = Array.isArray(parsed.songs) ? parsed.songs : DEFAULT_CAROL_SONGS;
    const adminCredential =
      parsed.adminCredential &&
      typeof parsed.adminCredential.salt === 'string' &&
      typeof parsed.adminCredential.hash === 'string'
        ? parsed.adminCredential
        : null;
    return { songs, adminCredential };
  } catch {
    return {
      songs: DEFAULT_CAROL_SONGS.map((song) => ({ ...song, isFavorite: false })),
      adminCredential: null,
    };
  }
}

function saveStore(store: SongbookStore): void {
  ensureDataDir();
  const tempPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tempPath, STORE_PATH);
}

function getEnvPasscode(): string {
  return (process.env.ADMIN_PASSCODE ?? '').trim();
}

function hashPasswordScrypt(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function timingSafeCompareStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function verifyAdminPassword(password: string, store: SongbookStore): boolean {
  const envPasscode = getEnvPasscode();
  if (envPasscode.length > 0) {
    return timingSafeCompareStrings(password, envPasscode);
  }
  if (!store.adminCredential) {
    return false;
  }
  const derived = hashPasswordScrypt(password, store.adminCredential.salt);
  const expectedBuf = Buffer.from(store.adminCredential.hash, 'hex');
  const actualBuf = Buffer.from(derived, 'hex');
  if (expectedBuf.length !== actualBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

function createSessionToken(): string {
  const token = crypto.randomBytes(32).toString('hex');
  activeSessions.set(token, { expiresAt: Date.now() + SESSION_TTL_MS });
  return token;
}

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice(7).trim();
  return token.length > 0 ? token : null;
}

function isValidSessionToken(token: string | null): boolean {
  if (!token) return false;
  const session = activeSessions.get(token);
  if (!session) return false;
  if (Date.now() > session.expiresAt) {
    activeSessions.delete(token);
    return false;
  }
  return true;
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!isValidSessionToken(token)) {
    res.status(401).json({ error: 'Admin sign-in is required for this action.' });
    return;
  }
  next();
}

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const existing = loginAttempts.get(ip);
  if (!existing || now > existing.resetAt) {
    loginAttempts.set(ip, { count: 1, resetAt: now + 15 * 60 * 1000 });
    return true;
  }
  if (existing.count >= 20) {
    return false;
  }
  existing.count += 1;
  return true;
}

function sanitizeCategory(value: unknown): SongCategory {
  if (typeof value === 'string') {
    const matched = SONG_CATEGORIES.find(
      (cat) => cat.toLowerCase() === value.trim().toLowerCase()
    );
    if (matched) return matched;
  }
  return 'Traditional';
}

interface SanitizedSongPayload {
  number: number;
  title: string;
  author: string;
  category: SongCategory;
  musicalKey: string;
  notes?: string;
  lyrics: string;
}

function validateSongPayload(
  body: unknown,
  fallbackNumber: number
): { ok: true; data: SanitizedSongPayload } | { ok: false; error: string } {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Invalid song payload.' };
  }
  const candidate = body as Record<string, unknown>;

  const title = typeof candidate.title === 'string' ? candidate.title.trim() : '';
  const lyrics =
    typeof candidate.lyrics === 'string'
      ? candidate.lyrics.replace(/\r\n/g, '\n').trim()
      : '';

  if (!title) {
    return { ok: false, error: 'Song title is required.' };
  }
  if (title.length > MAX_TITLE_LENGTH) {
    return { ok: false, error: `Title must be ${MAX_TITLE_LENGTH} characters or fewer.` };
  }
  if (!lyrics) {
    return { ok: false, error: 'Text lyrics are required.' };
  }
  if (lyrics.length > MAX_LYRICS_LENGTH) {
    return { ok: false, error: 'Lyrics exceed the maximum allowed text length.' };
  }

  const rawNumber = Number(candidate.number);
  const number =
    Number.isInteger(rawNumber) && rawNumber >= 1 && rawNumber <= 9999
      ? rawNumber
      : fallbackNumber;

  const author =
    typeof candidate.author === 'string' && candidate.author.trim()
      ? candidate.author.trim().slice(0, MAX_AUTHOR_LENGTH)
      : 'Traditional';

  const musicalKey =
    typeof candidate.musicalKey === 'string'
      ? candidate.musicalKey.trim().slice(0, MAX_KEY_LENGTH)
      : '';

  const notesRaw =
    typeof candidate.notes === 'string'
      ? candidate.notes.trim().slice(0, MAX_NOTES_LENGTH)
      : '';

  return {
    ok: true,
    data: {
      number,
      title,
      author,
      category: sanitizeCategory(candidate.category),
      musicalKey,
      notes: notesRaw || undefined,
      lyrics,
    },
  };
}

function getNextNumber(songs: CarolSong[]): number {
  if (songs.length === 0) return 1;
  return Math.max(...songs.map((s) => s.number)) + 1;
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // Health check for Cloud Run
  app.get('/api/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  // Public: Read all carols
  app.get('/api/songs', (_req, res) => {
    const store = loadStore();
    res.json({ songs: store.songs });
  });

  // Public: Admin setup & session status (never exposes secrets or hashes)
  app.get('/api/admin/status', (req, res) => {
    const store = loadStore();
    const envConfigured = getEnvPasscode().length > 0;
    const configured = envConfigured || store.adminCredential !== null;
    const authenticated = isValidSessionToken(extractBearerToken(req));
    res.json({
      configured,
      usingEnvSecret: envConfigured,
      authenticated,
    });
  });

  // One-time first-run Admin password claim (locked once claimed or when ADMIN_PASSCODE is set)
  app.post('/api/admin/setup', (req, res) => {
    const store = loadStore();
    if (getEnvPasscode().length > 0 || store.adminCredential !== null) {
      res.status(409).json({
        error: 'Admin password is already configured. Please sign in instead.',
      });
      return;
    }

    const password =
      typeof req.body?.password === 'string' ? req.body.password : '';
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({
        error: 'Please choose an admin password between 6 and 128 characters.',
      });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const hash = hashPasswordScrypt(password, salt);
    store.adminCredential = {
      salt,
      hash,
      createdAt: new Date().toISOString(),
    };
    saveStore(store);

    const token = createSessionToken();
    res.status(201).json({ token });
  });

  // Admin Login
  app.post('/api/admin/login', (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({
        error: 'Too many sign-in attempts. Please wait a few minutes and try again.',
      });
      return;
    }

    const store = loadStore();
    const configured = getEnvPasscode().length > 0 || store.adminCredential !== null;
    if (!configured) {
      res.status(400).json({
        error: 'Admin password has not been set up yet.',
      });
      return;
    }

    const password =
      typeof req.body?.password === 'string' ? req.body.password : '';
    if (!password || !verifyAdminPassword(password, store)) {
      res.status(401).json({ error: 'Incorrect admin password.' });
      return;
    }

    const token = createSessionToken();
    res.json({ token });
  });

  // Admin Logout
  app.post('/api/admin/logout', (req, res) => {
    const token = extractBearerToken(req);
    if (token) {
      activeSessions.delete(token);
    }
    res.json({ ok: true });
  });

  // Admin-Only: Create single carol
  app.post('/api/songs', requireAdmin, (req, res) => {
    const store = loadStore();
    const validation = validateSongPayload(req.body, getNextNumber(store.songs));
    if (!validation.ok) {
      res.status(400).json({ error: validation.error });
      return;
    }

    const now = new Date().toISOString();
    const newSong: CarolSong = {
      id: `carol-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
      ...validation.data,
      isFavorite: false,
      createdAt: now,
      updatedAt: now,
    };

    store.songs.push(newSong);
    saveStore(store);
    res.status(201).json({ song: newSong, songs: store.songs });
  });

  // Admin-Only: Batch upload text carols
  app.post('/api/songs/batch', requireAdmin, (req, res) => {
    const items = req.body?.songs;
    if (!Array.isArray(items) || items.length === 0 || items.length > 100) {
      res.status(400).json({ error: 'Provide between 1 and 100 valid carols.' });
      return;
    }

    const store = loadStore();
    let nextNum = getNextNumber(store.songs);
    const now = new Date().toISOString();
    const created: CarolSong[] = [];

    for (const raw of items) {
      const validation = validateSongPayload(raw, nextNum);
      if (!validation.ok) {
        res.status(400).json({ error: validation.error });
        return;
      }
      const song: CarolSong = {
        id: `carol-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
        ...validation.data,
        isFavorite: false,
        createdAt: now,
        updatedAt: now,
      };
      created.push(song);
      nextNum = Math.max(nextNum + 1, song.number + 1);
    }

    store.songs.push(...created);
    saveStore(store);
    res.status(201).json({ createdCount: created.length, songs: store.songs });
  });

  // Admin-Only: Edit existing carol
  app.put('/api/songs/:id', requireAdmin, (req, res) => {
    const songId = typeof req.params.id === 'string' ? req.params.id : '';
    const store = loadStore();
    const idx = store.songs.findIndex((s) => s.id === songId);
    if (idx === -1) {
      res.status(404).json({ error: 'Carol not found.' });
      return;
    }

    const validation = validateSongPayload(req.body, store.songs[idx].number);
    if (!validation.ok) {
      res.status(400).json({ error: validation.error });
      return;
    }

    const updated: CarolSong = {
      ...store.songs[idx],
      ...validation.data,
      updatedAt: new Date().toISOString(),
    };

    store.songs[idx] = updated;
    saveStore(store);
    res.json({ song: updated, songs: store.songs });
  });

  // Admin-Only: Delete carol
  app.delete('/api/songs/:id', requireAdmin, (req, res) => {
    const songId = typeof req.params.id === 'string' ? req.params.id : '';
    const store = loadStore();
    const beforeCount = store.songs.length;
    store.songs = store.songs.filter((s) => s.id !== songId);

    if (store.songs.length === beforeCount) {
      res.status(404).json({ error: 'Carol not found.' });
      return;
    }

    saveStore(store);
    res.json({ songs: store.songs });
  });

  // Admin-Only: Import JSON backup carols
  app.post('/api/songs/import', requireAdmin, (req, res) => {
    const items = req.body?.songs;
    if (!Array.isArray(items) || items.length === 0 || items.length > 500) {
      res.status(400).json({ error: 'Provide a valid backup list of carols.' });
      return;
    }

    const store = loadStore();
    const existingIds = new Set(store.songs.map((s) => s.id));
    let nextNum = getNextNumber(store.songs);
    const now = new Date().toISOString();
    let importedCount = 0;

    for (const raw of items) {
      if (!raw || typeof raw !== 'object') continue;
      const candidate = raw as Record<string, unknown>;
      const rawId = typeof candidate.id === 'string' ? candidate.id.trim() : '';
      if (rawId && existingIds.has(rawId)) continue;

      const validation = validateSongPayload(candidate, nextNum);
      if (!validation.ok) continue;

      const id =
        rawId && /^[a-zA-Z0-9_-]{4,80}$/.test(rawId)
          ? rawId
          : `carol-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;

      store.songs.push({
        id,
        ...validation.data,
        isFavorite: false,
        createdAt:
          typeof candidate.createdAt === 'string' ? candidate.createdAt : now,
        updatedAt:
          typeof candidate.updatedAt === 'string' ? candidate.updatedAt : now,
      });
      existingIds.add(id);
      nextNum = Math.max(nextNum + 1, validation.data.number + 1);
      importedCount += 1;
    }

    saveStore(store);
    res.json({ importedCount, songs: store.songs });
  });

  // Admin-Only: Restore missing classic starter carols
  app.post('/api/songs/restore-defaults', requireAdmin, (_req, res) => {
    const store = loadStore();
    const existingIds = new Set(store.songs.map((s) => s.id));
    const missing = DEFAULT_CAROL_SONGS.filter((s) => !existingIds.has(s.id)).map(
      (s) => ({ ...s, isFavorite: false })
    );

    if (missing.length > 0) {
      store.songs.push(...missing);
      saveStore(store);
    }

    res.json({ restoredCount: missing.length, songs: store.songs });
  });

  // Vite dev middleware or production static assets
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`My Carol songs server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
