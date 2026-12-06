import { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, Heart, Search, X } from 'lucide-react';
import { CarolSong } from '../types/song';
import { formatSongNumber, getFirstLyricLine, searchSongs } from '../utils/songStorage';

const QUICK_TERMS = [
  'Silent',
  'Bethlehem',
  'Gloria',
  'Manger',
  'Shepherds',
  'Star',
  'King',
];

interface SearchViewProps {
  songs: CarolSong[];
  onSelectSong: (songId: string) => void;
  onToggleFavorite: (songId: string) => void;
}

function highlightText(text: string, query: string): ReactNode {
  const trimmed = query.trim();
  if (!trimmed) return text;
  const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = text.split(new RegExp(`(${escaped})`, 'gi'));
  return parts.map((part, idx) =>
    part.toLowerCase() === trimmed.toLowerCase() ? (
      <mark
        key={idx}
        className="rounded-xs bg-highlight px-0.5 font-semibold text-ink"
      >
        {part}
      </mark>
    ) : (
      part
    )
  );
}

export function SearchView({
  songs,
  onSelectSong,
  onToggleFavorite,
}: SearchViewProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const results = useMemo(() => searchSongs(songs, query), [songs, query]);

  return (
    <div className="mx-auto max-w-4xl px-4 pt-8 pb-24 sm:px-6 lg:px-8 lg:pb-16">
      <div className="border-b border-hairline pb-6">
        <p className="text-xs font-medium text-pine">
          Full-Text Search · Titles, Numbers, Authors & Lyrics
        </p>
        <h1 className="font-display mt-2 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          Search Carols
        </h1>

        <div className="relative mt-5 flex items-center">
          <Search
            className="pointer-events-none absolute left-4 h-5 w-5 text-pine"
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type a song title, carol number, composer, or any line of lyrics..."
            aria-label="Search carols and lyrics"
            className="min-h-[54px] w-full rounded-xl border-2 border-strong-border bg-elevated pr-12 pl-12 text-base text-ink placeholder-muted/75 transition-colors focus:border-festive focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              aria-label="Clear search query"
              className="absolute right-2 flex min-h-[40px] min-w-[40px] cursor-pointer items-center justify-center rounded-lg text-muted hover:bg-surface hover:text-ink"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Interactive Quick Search Suggestions */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-muted">Try:</span>
          {QUICK_TERMS.map((term) => (
            <button
              key={term}
              type="button"
              onClick={() => setQuery(term)}
              className={`min-h-[34px] cursor-pointer whitespace-nowrap shrink-0 rounded-lg border px-3 py-1 text-xs font-medium transition-colors ${
                query.toLowerCase() === term.toLowerCase()
                  ? 'border-festive bg-festive text-on-festive'
                  : 'border-hairline bg-surface text-ink hover:bg-hover-row'
              }`}
            >
              {term}
            </button>
          ))}
        </div>
      </div>

      {/* Match Count */}
      <div className="mt-5 flex items-center justify-between text-xs text-muted">
        <p className="tabular-nums">
          {query.trim()
            ? `${results.length} ${results.length === 1 ? 'carol matches' : 'carols match'} "${query.trim()}"`
            : `All ${songs.length} carols ready to search`}
        </p>
      </div>

      {/* Results List */}
      {results.length > 0 ? (
        <ul className="mt-3 divide-y divide-hairline border-t border-b border-strong-border/70">
          {results.map(({ song, matchedIn, lyricSnippet }) => {
            const matchSummary =
              matchedIn.length > 0
                ? `Matched in ${matchedIn
                    .map((m) => m.charAt(0).toUpperCase() + m.slice(1))
                    .join(', ')}`
                : null;

            return (
              <li
                key={song.id}
                className="group flex items-center gap-3 py-4 transition-colors duration-150 hover:bg-hover-row sm:px-3"
              >
                <button
                  type="button"
                  onClick={() => onSelectSong(song.id)}
                  className="flex min-h-[52px] min-w-0 flex-1 cursor-pointer items-start gap-4 text-left"
                >
                  <span className="mt-1 w-9 shrink-0 text-sm font-semibold tabular-nums text-pine">
                    {formatSongNumber(song.number)}
                  </span>

                  <div className="min-w-0 flex-1">
                    <h2 className="font-display text-lg font-medium text-ink transition-colors group-hover:text-festive sm:text-xl">
                      {highlightText(song.title, query)}
                    </h2>

                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                      <span>{highlightText(song.author, query)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{song.category}</span>
                      {song.musicalKey && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{song.musicalKey}</span>
                        </>
                      )}
                      {matchSummary && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-pine">
                            {matchSummary}
                          </span>
                        </>
                      )}
                    </div>

                    <p className="mt-2 text-sm leading-relaxed text-ink/90">
                      “{highlightText(lyricSnippet ?? getFirstLyricLine(song.lyrics), query)}”
                    </p>
                  </div>
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(song.id)}
                    aria-label={
                      song.isFavorite
                        ? `Remove ${song.title} from favorites`
                        : `Add ${song.title} to favorites`
                    }
                    className="flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-lg text-muted hover:bg-surface"
                  >
                    <Heart
                      className={`h-4 w-4 ${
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
                    className="hidden min-h-[44px] min-w-[36px] cursor-pointer items-center justify-center text-pine sm:flex"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="mt-6 rounded-2xl border border-hairline bg-surface px-6 py-12 text-center">
          <h2 className="font-display text-2xl font-medium text-ink">
            No carol matches “{query.trim()}”
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted">
            Try searching for another title, song number, author, or a different
            line from the lyrics.
          </p>
          <div className="mt-6 flex items-center justify-center">
            <button
              type="button"
              onClick={() => setQuery('')}
              className="min-h-[44px] cursor-pointer rounded-lg border border-strong-border bg-elevated px-5 py-2 text-sm font-medium text-ink hover:bg-hover-row"
            >
              Clear search
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
