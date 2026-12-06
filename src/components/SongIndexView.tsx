import { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  ChevronRight,
  Heart,
  Music2,
  Search,
  X,
} from 'lucide-react';
import {
  CarolSong,
  SONG_CATEGORIES,
  SongCategory,
  SortOption,
} from '../types/song';
import { ChristmasThemeId } from '../types/theme';
import {
  formatSongNumber,
  getFirstLyricLine,
  searchSongs,
} from '../utils/songStorage';
import { CompactThemeBar } from './ChristmasThemeControls';

const COVER_IMAGE_PATH =
  '/src/assets/images/christmas_carol_hymnal_1796535915179.jpg';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

interface SongIndexViewProps {
  songs: CarolSong[];
  favoritesOnly?: boolean;
  isLoading?: boolean;
  theme: ChristmasThemeId;
  onChangeTheme: (theme: ChristmasThemeId) => void;
  snowEnabled: boolean;
  onToggleSnow: () => void;
  onSelectSong: (songId: string) => void;
  onToggleFavorite: (songId: string) => void;
}

export function SongIndexView({
  songs,
  favoritesOnly = false,
  isLoading = false,
  theme,
  onChangeTheme,
  snowEnabled,
  onToggleSnow,
  onSelectSong,
  onToggleFavorite,
}: SongIndexViewProps) {
  const [quickQuery, setQuickQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'All' | SongCategory>('All');
  const [selectedLetter, setSelectedLetter] = useState<string>('All');
  const [sortBy, setSortBy] = useState<SortOption>('number');
  const [imageError, setImageError] = useState(false);

  const favoriteCount = useMemo(
    () => songs.filter((s) => s.isFavorite).length,
    [songs]
  );

  const baseList = useMemo(
    () => (favoritesOnly ? songs.filter((s) => s.isFavorite) : songs),
    [songs, favoritesOnly]
  );

  const availableLetters = useMemo(() => {
    const letters = new Set<string>();
    for (const song of baseList) {
      const first = song.title.trim().charAt(0).toUpperCase();
      if (/[A-Z]/.test(first)) letters.add(first);
    }
    return letters;
  }, [baseList]);

  const filteredItems = useMemo(() => {
    const searched = searchSongs(baseList, quickQuery);
    const filtered = searched.filter(({ song }) => {
      if (selectedCategory !== 'All' && song.category !== selectedCategory) {
        return false;
      }
      if (selectedLetter !== 'All') {
        const first = song.title.trim().charAt(0).toUpperCase();
        if (first !== selectedLetter) return false;
      }
      return true;
    });

    if (quickQuery.trim()) {
      return filtered;
    }

    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case 'title':
          return a.song.title.localeCompare(b.song.title);
        case 'recent':
          return (
            new Date(b.song.updatedAt).getTime() -
            new Date(a.song.updatedAt).getTime()
          );
        case 'favorites':
          if (a.song.isFavorite !== b.song.isFavorite) {
            return a.song.isFavorite ? -1 : 1;
          }
          return a.song.number - b.song.number;
        case 'number':
        default:
          return a.song.number - b.song.number;
      }
    });
  }, [baseList, quickQuery, selectedCategory, selectedLetter, sortBy]);

  const hasActiveFilters =
    quickQuery.trim() !== '' ||
    selectedCategory !== 'All' ||
    selectedLetter !== 'All';

  const resetFilters = () => {
    setQuickQuery('');
    setSelectedCategory('All');
    setSelectedLetter('All');
  };

  return (
    <div className="mx-auto max-w-7xl px-4 pt-6 pb-24 sm:px-6 lg:px-8 lg:pb-16">
      {/* Editorial Christmas Songbook Masthead */}
      <section className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12 lg:gap-8">
        <div className="flex flex-col justify-between rounded-2xl border border-hairline bg-surface p-6 sm:p-8 lg:col-span-7">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-muted">
              <span className="text-pine">
                {favoritesOnly ? 'Christmas Favorites' : 'Christmas Hymnal Index'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {songs.length} {songs.length === 1 ? 'Carol' : 'Carols'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{favoriteCount} Favorites</span>
              <span aria-hidden="true">·</span>
              <span>Text Lyrics</span>
            </div>

            <h1 className="font-display mt-3 text-3xl font-semibold tracking-tight text-ink sm:text-4xl lg:text-5xl">
              {favoritesOnly ? 'Favorite Carols' : 'Carol Songbook Index'}
            </h1>

            <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted sm:text-base">
              {favoritesOnly
                ? 'Quickly open the carols you have saved for Christmas Eve services, rehearsals, and family gatherings.'
                : 'Browse every carol by index number or letter, search across titles and full text lyrics, and open any song to read and sing along.'}
            </p>
          </div>

          {/* Inline Instant Search Input */}
          <div className="mt-6">
            <label htmlFor="index-quick-search" className="sr-only">
              Search carols by number, title, author, or lyrics
            </label>
            <div className="relative flex items-center">
              <Search
                className="pointer-events-none absolute left-4 h-4 w-4 text-pine"
                aria-hidden="true"
              />
              <input
                id="index-quick-search"
                type="search"
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder="Search by title, carol number, author, or a lyric line..."
                className="min-h-[48px] w-full rounded-xl border border-strong-border bg-elevated pr-11 pl-11 text-sm text-ink placeholder-muted/80 transition-colors focus:border-festive focus:ring-2 focus:ring-festive/25 focus:outline-none"
              />
              {quickQuery && (
                <button
                  type="button"
                  onClick={() => setQuickQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2 flex min-h-[36px] min-w-[36px] cursor-pointer items-center justify-center rounded-lg text-muted hover:bg-surface hover:text-ink"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {/* Christmas Theme Selector */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-4">
            <span className="text-xs font-medium text-muted">
              Christmas Theme
            </span>
            <CompactThemeBar
              theme={theme}
              onChangeTheme={onChangeTheme}
              snowEnabled={snowEnabled}
              onToggleSnow={onToggleSnow}
            />
          </div>
        </div>

        {/* Right Editorial Christmas Hymnal Cover Panel */}
        <div className="relative min-h-[210px] overflow-hidden rounded-2xl border border-hairline bg-surface lg:col-span-5 lg:min-h-[280px]">
          {!imageError ? (
            <img
              src={COVER_IMAGE_PATH}
              alt="Christmas hymnal cover with evergreen pine boughs, red holly berries, pinecones, golden stars, and antique musical notation"
              referrerPolicy="no-referrer"
              onError={() => setImageError(true)}
              className="h-full w-full object-cover object-center"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center bg-surface p-8 text-center">
              <Music2 className="h-10 w-10 text-festive" aria-hidden="true" />
              <p className="font-display mt-3 text-xl font-medium text-ink">
                My Carol songs
              </p>
              <p className="mt-1 text-xs text-muted">
                Personal Christmas Lyrics Archive
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Filter & Sort Controls */}
      <section className="mt-8 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        {/* Interactive Category Tabs */}
        <div
          role="group"
          aria-label="Filter by category"
          className="flex items-center gap-1 overflow-x-auto rounded-xl border border-hairline bg-surface p-1"
        >
          {(['All', ...SONG_CATEGORIES] as const).map((category) => {
            const active = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() => setSelectedCategory(category)}
                className={`min-h-[38px] cursor-pointer whitespace-nowrap shrink-0 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors duration-150 ${
                  active
                    ? 'bg-festive text-on-festive'
                    : 'text-ink/85 hover:bg-elevated hover:text-ink'
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>

        {/* Sort Control */}
        <div className="flex items-center gap-2 self-end md:self-auto">
          <ArrowUpDown className="h-4 w-4 text-pine" aria-hidden="true" />
          <label htmlFor="sort-songs" className="text-xs font-medium text-muted">
            Sort
          </label>
          <select
            id="sort-songs"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="min-h-[40px] cursor-pointer rounded-lg border border-strong-border bg-elevated px-3 py-1.5 text-xs font-medium text-ink focus:border-festive focus:outline-none"
          >
            <option value="number">Song Number</option>
            <option value="title">Alphabetical (A–Z)</option>
            <option value="recent">Recently Updated</option>
            <option value="favorites">Favorites First</option>
          </select>
        </div>
      </section>

      {/* Alphabetical A-Z Quick Index Strip */}
      <section
        aria-label="Alphabetical quick jump"
        className="mt-4 flex items-center gap-1 overflow-x-auto border-b border-hairline pb-3"
      >
        <button
          type="button"
          onClick={() => setSelectedLetter('All')}
          className={`min-h-[36px] min-w-[40px] cursor-pointer whitespace-nowrap shrink-0 rounded-md px-2 text-xs font-semibold transition-colors ${
            selectedLetter === 'All'
              ? 'bg-surface text-ink ring-1 ring-festive'
              : 'text-muted hover:bg-surface hover:text-ink'
          }`}
        >
          All
        </button>
        {ALPHABET.map((letter) => {
          const hasSongs = availableLetters.has(letter);
          const active = selectedLetter === letter;
          return (
            <button
              key={letter}
              type="button"
              disabled={!hasSongs && !active}
              onClick={() => setSelectedLetter(active ? 'All' : letter)}
              className={`min-h-[36px] min-w-[32px] shrink-0 rounded-md text-xs font-semibold transition-colors ${
                active
                  ? 'cursor-pointer bg-surface text-ink ring-1 ring-festive'
                  : hasSongs
                    ? 'cursor-pointer text-ink hover:bg-surface'
                    : 'cursor-default text-muted/35'
              }`}
            >
              {letter}
            </button>
          );
        })}
      </section>

      {/* Results Header */}
      <div className="mt-5 flex items-center justify-between text-xs text-muted">
        <p className="tabular-nums">
          Showing {filteredItems.length} of {baseList.length}{' '}
          {baseList.length === 1 ? 'carol' : 'carols'}
          {selectedLetter !== 'All' ? ` starting with "${selectedLetter}"` : ''}
          {selectedCategory !== 'All' ? ` in ${selectedCategory}` : ''}
        </p>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={resetFilters}
            className="cursor-pointer font-medium text-festive underline decoration-strong-border underline-offset-4 hover:text-ink"
          >
            Reset filters
          </button>
        )}
      </div>

      {/* Editorial Table of Contents / Index List */}
      {isLoading ? (
        <div className="mt-6 rounded-2xl border border-hairline bg-surface px-6 py-14 text-center">
          <p className="text-sm text-muted">Loading carol songbook…</p>
        </div>
      ) : filteredItems.length > 0 ? (
        <ol className="mt-3 divide-y divide-hairline border-t border-b border-strong-border/70">
          {filteredItems.map(({ song, lyricSnippet }) => {
            const previewLine = lyricSnippet ?? getFirstLyricLine(song.lyrics);
            return (
              <li
                key={song.id}
                className="group flex items-center gap-3 py-3.5 transition-colors duration-150 hover:bg-hover-row sm:gap-5 sm:px-3"
              >
                <button
                  type="button"
                  onClick={() => onSelectSong(song.id)}
                  className="flex min-h-[52px] min-w-0 flex-1 cursor-pointer items-center gap-4 text-left sm:gap-6"
                >
                  {/* Song Number */}
                  <span className="w-9 shrink-0 font-sans text-sm font-semibold tabular-nums text-pine sm:w-11 sm:text-base">
                    {formatSongNumber(song.number)}
                  </span>

                  {/* Title + Preview */}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                      <h2 className="font-display truncate text-lg font-medium text-ink transition-colors group-hover:text-festive sm:text-xl">
                        {song.title}
                      </h2>
                      <div className="flex items-center gap-1.5 text-xs text-muted">
                        <span>{song.category}</span>
                        {song.musicalKey && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{song.musicalKey}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <p className="mt-1 truncate text-sm text-muted">
                      {lyricSnippet ? (
                        <>
                          <span className="font-medium text-ink">
                            Lyric match:
                          </span>{' '}
                          “{lyricSnippet}”
                        </>
                      ) : (
                        previewLine
                      )}
                    </p>

                    <p className="mt-1 truncate text-xs text-muted/85 sm:hidden">
                      {song.author}
                    </p>
                  </div>

                  {/* Desktop Author Column */}
                  <div className="hidden w-56 shrink-0 text-right lg:block">
                    <p className="truncate text-xs font-medium text-muted">
                      {song.author}
                    </p>
                  </div>
                </button>

                {/* Favorite Button & Chevron */}
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(song.id)}
                    aria-label={
                      song.isFavorite
                        ? `Remove ${song.title} from favorites`
                        : `Add ${song.title} to favorites`
                    }
                    className="flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface"
                  >
                    <Heart
                      className={`h-4 w-4 transition-colors ${
                        song.isFavorite
                          ? 'fill-festive text-festive'
                          : 'text-muted/80'
                      }`}
                      aria-hidden="true"
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() => onSelectSong(song.id)}
                    aria-label={`Open ${song.title}`}
                    className="hidden min-h-[44px] min-w-[36px] cursor-pointer items-center justify-center rounded-lg text-pine transition-transform duration-150 group-hover:translate-x-0.5 sm:flex"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ol>
      ) : (
        <div className="mt-6 rounded-2xl border border-hairline bg-surface px-6 py-14 text-center">
          <Music2 className="mx-auto h-9 w-9 text-festive" aria-hidden="true" />
          <h2 className="font-display mt-3 text-2xl font-medium text-ink">
            {favoritesOnly && baseList.length === 0
              ? 'No favorite carols yet'
              : 'No matching carols found'}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted">
            {favoritesOnly && baseList.length === 0
              ? 'Tap the heart button beside any song in the index to keep your favorite carols close at hand.'
              : 'Try a different keyword or clear your filters to browse all published carols.'}
          </p>
          {hasActiveFilters && (
            <div className="mt-6 flex items-center justify-center">
              <button
                type="button"
                onClick={resetFilters}
                className="min-h-[44px] cursor-pointer rounded-lg border border-strong-border bg-elevated px-5 py-2 text-sm font-medium text-ink transition-colors hover:bg-hover-row"
              >
                Clear filters
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
