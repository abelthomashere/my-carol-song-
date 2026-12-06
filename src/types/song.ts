export type SongCategory =
  | 'Traditional'
  | 'Candlelight'
  | 'Joyful'
  | 'Choral'
  | 'Hymn'
  | 'Custom';

export const SONG_CATEGORIES: SongCategory[] = [
  'Traditional',
  'Candlelight',
  'Joyful',
  'Choral',
  'Hymn',
  'Custom',
];

export interface CarolSong {
  id: string;
  number: number;
  title: string;
  author: string;
  category: SongCategory;
  musicalKey: string;
  lyrics: string;
  notes?: string;
  isFavorite: boolean;
  createdAt: string;
  updatedAt: string;
}

export type SortOption = 'number' | 'title' | 'recent' | 'favorites';

export type AppView = 'index' | 'search' | 'favorites' | 'reader' | 'admin';

export interface SongDraft {
  id?: string;
  number: number;
  title: string;
  author: string;
  category: SongCategory;
  musicalKey: string;
  lyrics: string;
  notes: string;
}

export interface SearchResultItem {
  song: CarolSong;
  matchedIn: ('number' | 'title' | 'author' | 'category' | 'lyrics')[];
  lyricSnippet: string | null;
}
