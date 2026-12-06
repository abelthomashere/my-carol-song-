import { CarolSong, SearchResultItem, SONG_CATEGORIES, SongCategory, SongDraft } from '../types/song';
import { DEFAULT_CAROL_SONGS } from '../data/defaultSongs';

const STORAGE_KEY = 'my_carol_songs_v1';

export function loadSongsFromStorage(): CarolSong[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_CAROL_SONGS));
      return DEFAULT_CAROL_SONGS;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return DEFAULT_CAROL_SONGS;
    }
    return parsed.filter(isValidSong);
  } catch {
    return DEFAULT_CAROL_SONGS;
  }
}

export function saveSongsToStorage(songs: CarolSong[]): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(songs));
    return true;
  } catch {
    return false;
  }
}

export function isValidSong(item: unknown): item is CarolSong {
  if (!item || typeof item !== 'object') return false;
  const candidate = item as Record<string, unknown>;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.title === 'string' &&
    typeof candidate.lyrics === 'string' &&
    typeof candidate.number === 'number'
  );
}

export function getNextSongNumber(songs: CarolSong[]): number {
  if (songs.length === 0) return 1;
  return Math.max(...songs.map((s) => s.number)) + 1;
}

export function formatSongNumber(num: number): string {
  return String(num).padStart(2, '0');
}

export function getFirstLyricLine(lyrics: string): string {
  const lines = lyrics
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !/^\[.*\]$/.test(line));
  return lines[0] ?? '';
}

export function parseTextFileToDraft(
  filename: string,
  content: string,
  fallbackNumber: number
): SongDraft {
  const normalized = content.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  const lines = normalized.split('\n');

  let title = filename.replace(/\.(txt|md|lrc|text)$/i, '').replace(/[_-]+/g, ' ').trim();
  let author = 'Traditional';
  let category: SongCategory = 'Traditional';
  let musicalKey = '';
  let notes = '';
  let number = fallbackNumber;

  const lyricLines: string[] = [];
  let headerDone = false;

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!headerDone && i < 8) {
      const titleMatch = trimmed.match(/^title\s*:\s*(.+)$/i);
      const authorMatch = trimmed.match(/^(author|composer|by|artist)\s*:\s*(.+)$/i);
      const keyMatch = trimmed.match(/^(key|musical\s*key)\s*:\s*(.+)$/i);
      const categoryMatch = trimmed.match(/^(category|collection|section)\s*:\s*(.+)$/i);
      const numberMatch = trimmed.match(/^(number|no\.?|#)\s*:\s*(\d+)$/i);
      const notesMatch = trimmed.match(/^notes?\s*:\s*(.+)$/i);

      if (titleMatch) {
        title = titleMatch[1].trim();
        continue;
      }
      if (authorMatch) {
        author = authorMatch[2].trim();
        continue;
      }
      if (keyMatch) {
        musicalKey = keyMatch[2].trim();
        continue;
      }
      if (categoryMatch) {
        const matchedCat = SONG_CATEGORIES.find(
          (c) => c.toLowerCase() === categoryMatch[2].trim().toLowerCase()
        );
        category = matchedCat ?? 'Custom';
        continue;
      }
      if (numberMatch) {
        const parsedNum = Number.parseInt(numberMatch[2], 10);
        if (!Number.isNaN(parsedNum) && parsedNum > 0) {
          number = parsedNum;
        }
        continue;
      }
      if (notesMatch) {
        notes = notesMatch[1].trim();
        continue;
      }
      if (trimmed.startsWith('# ')) {
        title = trimmed.slice(2).trim();
        continue;
      }
      if (trimmed === '' && lyricLines.length === 0) {
        continue;
      }
      headerDone = true;
    }

    // Strip LRC timestamps like [00:12.40] if user uploads an .lrc text lyrics file
    const cleanedLine = rawLine.replace(/^\[\d{1,2}:\d{2}(?:\.\d{1,3})?\]\s*/g, '');
    lyricLines.push(cleanedLine);
  }

  const finalLyrics = lyricLines.join('\n').trim() || normalized;

  // If the filename was generic (e.g. "song" or "untitled") and first line is short, infer title
  if (/^(untitled|song|carol|lyrics|new\s*document)(\s*\d+)?$/i.test(title)) {
    const candidate = getFirstLyricLine(finalLyrics);
    if (candidate && candidate.length <= 64) {
      title = candidate.replace(/[.,!?;:]+$/, '');
    }
  }

  return {
    number,
    title: title || `Carol ${fallbackNumber}`,
    author,
    category,
    musicalKey,
    lyrics: finalLyrics,
    notes,
  };
}

export function searchSongs(songs: CarolSong[], rawQuery: string): SearchResultItem[] {
  const query = rawQuery.trim().toLowerCase();
  if (!query) {
    return songs.map((song) => ({
      song,
      matchedIn: [],
      lyricSnippet: null,
    }));
  }

  const numericQuery = query.replace(/^#/, '');
  const results: SearchResultItem[] = [];

  for (const song of songs) {
    const matchedIn: SearchResultItem['matchedIn'] = [];
    let lyricSnippet: string | null = null;

    if (
      String(song.number) === numericQuery ||
      formatSongNumber(song.number) === numericQuery
    ) {
      matchedIn.push('number');
    }
    if (song.title.toLowerCase().includes(query)) {
      matchedIn.push('title');
    }
    if (song.author.toLowerCase().includes(query)) {
      matchedIn.push('author');
    }
    if (song.category.toLowerCase().includes(query)) {
      matchedIn.push('category');
    }

    const lines = song.lyrics.split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || /^\[.*\]$/.test(trimmed)) continue;
      if (trimmed.toLowerCase().includes(query)) {
        matchedIn.push('lyrics');
        lyricSnippet = trimmed;
        break;
      }
    }

    if (matchedIn.length > 0) {
      results.push({ song, matchedIn, lyricSnippet });
    }
  }

  // Rank exact number/title matches ahead of body lyric matches
  results.sort((a, b) => {
    const score = (item: SearchResultItem) => {
      if (item.matchedIn.includes('number')) return 4;
      if (item.song.title.toLowerCase().startsWith(query)) return 3;
      if (item.matchedIn.includes('title')) return 2;
      if (item.matchedIn.includes('author')) return 1;
      return 0;
    };
    return score(b) - score(a) || a.song.number - b.song.number;
  });

  return results;
}

export function exportSongAsText(song: CarolSong): void {
  const header = [
    `Number: ${song.number}`,
    `Title: ${song.title}`,
    `Author: ${song.author}`,
    `Category: ${song.category}`,
    song.musicalKey ? `Key: ${song.musicalKey}` : null,
    song.notes ? `Notes: ${song.notes}` : null,
    '',
    song.lyrics,
  ]
    .filter((line) => line !== null)
    .join('\n');

  const blob = new Blob([header], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeName = song.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  link.href = url;
  link.download = `${formatSongNumber(song.number)}-${safeName || 'carol'}.txt`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportSongbookBackup(songs: CarolSong[]): void {
  const payload = {
    app: 'My Carol songs',
    exportedAt: new Date().toISOString(),
    songCount: songs.length,
    songs,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `my-carol-songs-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
