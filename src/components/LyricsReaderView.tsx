import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Heart,
  Minus,
  Pause,
  Pencil,
  Play,
  Plus,
  Printer,
  Trash2,
} from 'lucide-react';
import { CarolSong } from '../types/song';
import { CHRISTMAS_THEMES, ChristmasThemeId } from '../types/theme';
import { exportSongAsText, formatSongNumber } from '../utils/songStorage';
import { ChristmasOrnamentDivider } from './ChristmasThemeControls';

interface LyricsReaderViewProps {
  song: CarolSong;
  allSongs: CarolSong[];
  isAdmin: boolean;
  theme: ChristmasThemeId;
  onChangeTheme: (theme: ChristmasThemeId) => void;
  onSelectSong: (songId: string) => void;
  onBackToIndex: () => void;
  onToggleFavorite: (songId: string) => void;
  onEditSong?: (song: CarolSong) => void;
  onDeleteSong?: (songId: string) => void;
}

interface ParsedBlock {
  heading: string | null;
  isChorus: boolean;
  lines: string[];
}

function parseLyricsBlocks(lyrics: string): ParsedBlock[] {
  const normalized = lyrics.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  const rawParagraphs = normalized.split(/\n\s*\n/);
  const blocks: ParsedBlock[] = [];

  for (const para of rawParagraphs) {
    const lines = para
      .split('\n')
      .map((l) => l.trimEnd())
      .filter((l) => l.trim().length > 0);
    if (lines.length === 0) continue;

    const first = lines[0].trim();
    const bracketMatch = first.match(/^\[([^\]]+)\]$/);
    const labelMatch = first.match(
      /^(Verse\s*\d*|Chorus|Refrain|Bridge|Pre-Chorus|Intro|Outro|Coda)\s*:?$/i
    );

    if (bracketMatch || labelMatch) {
      const heading = (bracketMatch ? bracketMatch[1] : labelMatch![1]).trim();
      const isChorus = /chorus|refrain/i.test(heading);
      blocks.push({
        heading,
        isChorus,
        lines: lines.slice(1),
      });
    } else {
      blocks.push({
        heading: null,
        isChorus: false,
        lines,
      });
    }
  }

  return blocks;
}

const FONT_SIZES = [
  { label: 'Compact', className: 'text-base leading-[1.8]' },
  { label: 'Standard', className: 'text-lg sm:text-xl leading-[1.85]' },
  { label: 'Large', className: 'text-xl sm:text-2xl leading-[1.8]' },
  { label: 'Stage', className: 'text-2xl sm:text-[1.75rem] leading-[1.7]' },
];

export function LyricsReaderView({
  song,
  allSongs,
  isAdmin,
  theme,
  onChangeTheme,
  onSelectSong,
  onBackToIndex,
  onToggleFavorite,
  onEditSong,
  onDeleteSong,
}: LyricsReaderViewProps) {
  const [fontStep, setFontStep] = useState(1);
  const [copied, setCopied] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [autoScrolling, setAutoScrolling] = useState(false);
  const [scrollSpeed, setScrollSpeed] = useState<'slow' | 'medium' | 'fast'>('medium');

  const orderedSongs = useMemo(
    () => [...allSongs].sort((a, b) => a.number - b.number),
    [allSongs]
  );

  const currentIndex = orderedSongs.findIndex((s) => s.id === song.id);
  const prevSong = currentIndex > 0 ? orderedSongs[currentIndex - 1] : null;
  const nextSong =
    currentIndex >= 0 && currentIndex < orderedSongs.length - 1
      ? orderedSongs[currentIndex + 1]
      : null;

  const blocks = useMemo(() => parseLyricsBlocks(song.lyrics), [song.lyrics]);

  useEffect(() => {
    setConfirmDelete(false);
    setAutoScrolling(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [song.id]);

  useEffect(() => {
    if (!autoScrolling) return;
    const pixelsPerTick = scrollSpeed === 'slow' ? 0.6 : scrollSpeed === 'medium' ? 1.1 : 1.8;
    const interval = window.setInterval(() => {
      const atBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      if (atBottom) {
        setAutoScrolling(false);
        return;
      }
      window.scrollBy(0, pixelsPerTick);
    }, 30);

    return () => window.clearInterval(interval);
  }, [autoScrolling, scrollSpeed]);

  const handleCopyLyrics = async () => {
    try {
      await navigator.clipboard.writeText(`${song.title}\n\n${song.lyrics}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 pt-6 pb-24 sm:px-6 lg:px-8 lg:pb-16">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Desktop Index Rail (30% sidebar) */}
        <aside
          aria-label="Songbook quick index"
          className="no-print hidden lg:col-span-4 lg:block xl:col-span-3"
        >
          <div className="sticky top-20 rounded-2xl border border-hairline bg-surface p-4">
            <div className="flex items-center justify-between border-b border-hairline pb-3">
              <button
                type="button"
                onClick={onBackToIndex}
                className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-pine hover:text-ink"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Full Index</span>
              </button>
              <span className="text-xs tabular-nums text-muted">
                {orderedSongs.length} songs
              </span>
            </div>

            <ol className="mt-2 max-h-[calc(100vh-12rem)] space-y-0.5 overflow-y-auto pr-1">
              {orderedSongs.map((item) => {
                const active = item.id === song.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => onSelectSong(item.id)}
                      className={`flex min-h-[42px] w-full cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 text-left text-sm transition-colors ${
                        active
                          ? 'bg-festive font-medium text-on-festive'
                          : 'text-ink hover:bg-hover-row'
                      }`}
                    >
                      <span
                        className={`w-6 shrink-0 text-xs font-semibold tabular-nums ${
                          active ? 'text-on-festive/90' : 'text-pine'
                        }`}
                      >
                        {formatSongNumber(item.number)}
                      </span>
                      <span className="truncate">{item.title}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
        </aside>

        {/* Main Editorial Lyrics Sheet (70% canvas) */}
        <article className="lg:col-span-8 xl:col-span-9">
          {/* Mobile Back Row */}
          <div className="no-print mb-4 flex items-center justify-between lg:hidden">
            <button
              type="button"
              onClick={onBackToIndex}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 text-sm font-medium text-pine hover:text-ink"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to Index</span>
            </button>
            <span className="text-xs tabular-nums text-muted">
              Carol {formatSongNumber(song.number)} of {formatSongNumber(orderedSongs.length)}
            </span>
          </div>

          {/* Reading Paper Sheet */}
          <div className="rounded-2xl border border-hairline bg-elevated px-5 py-7 sm:px-10 sm:py-10">
            {/* Song Masthead */}
            <header>
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-muted">
                <span className="font-semibold tabular-nums text-pine">
                  Carol No. {formatSongNumber(song.number)}
                </span>
                <span aria-hidden="true">·</span>
                <span>{song.category}</span>
                {song.musicalKey && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Key of {song.musicalKey}</span>
                  </>
                )}
              </div>

              <h1 className="font-display mt-3 text-3xl font-semibold tracking-tight text-ink sm:text-4xl lg:text-5xl">
                {song.title}
              </h1>

              <p className="mt-2 text-sm font-medium text-muted sm:text-base">
                {song.author}
              </p>

              {song.notes && (
                <p className="mt-4 rounded-xl border border-hairline bg-surface px-4 py-3 text-sm text-ink/90">
                  {song.notes}
                </p>
              )}

              {/* Reader Utility Toolbar */}
              <div className="no-print mt-6 flex flex-wrap items-center justify-between gap-3">
                {/* Reading & Singing Controls */}
                <div className="flex flex-wrap items-center gap-2">
                  {/* Text Size */}
                  <div className="inline-flex items-center rounded-lg border border-hairline bg-canvas">
                    <button
                      type="button"
                      onClick={() => setFontStep((s) => Math.max(0, s - 1))}
                      disabled={fontStep === 0}
                      aria-label="Decrease lyrics text size"
                      className="flex min-h-[40px] min-w-[40px] cursor-pointer items-center justify-center text-ink transition-colors hover:bg-surface disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <span className="px-2 text-xs font-medium text-muted select-none">
                      {FONT_SIZES[fontStep].label}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setFontStep((s) => Math.min(FONT_SIZES.length - 1, s + 1))
                      }
                      disabled={fontStep === FONT_SIZES.length - 1}
                      aria-label="Increase lyrics text size"
                      className="flex min-h-[40px] min-w-[40px] cursor-pointer items-center justify-center text-ink transition-colors hover:bg-surface disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  {/* Auto-Scroll Toggle */}
                  <div className="inline-flex items-center rounded-lg border border-hairline bg-canvas">
                    <button
                      type="button"
                      onClick={() => setAutoScrolling((v) => !v)}
                      className={`inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-l-lg px-3 text-xs font-medium transition-colors ${
                        autoScrolling
                          ? 'bg-festive text-on-festive'
                          : 'text-ink hover:bg-surface'
                      }`}
                    >
                      {autoScrolling ? (
                        <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>{autoScrolling ? 'Scrolling' : 'Auto-Scroll'}</span>
                    </button>
                    <select
                      aria-label="Auto-scroll speed"
                      value={scrollSpeed}
                      onChange={(e) =>
                        setScrollSpeed(e.target.value as 'slow' | 'medium' | 'fast')
                      }
                      className="min-h-[40px] cursor-pointer rounded-r-lg border-l border-hairline bg-canvas px-2 text-xs font-medium text-muted focus:outline-none"
                    >
                      <option value="slow">Slow</option>
                      <option value="medium">Medium</option>
                      <option value="fast">Fast</option>
                    </select>
                  </div>

                  {/* Quick Theme Selector for Candlelight / Stage Singing */}
                  <select
                    aria-label="Reading Christmas theme"
                    value={theme}
                    onChange={(e) => onChangeTheme(e.target.value as ChristmasThemeId)}
                    className="min-h-[40px] cursor-pointer rounded-lg border border-hairline bg-canvas px-3 text-xs font-medium text-ink focus:border-festive focus:outline-none"
                  >
                    {CHRISTMAS_THEMES.map((item) => (
                      <option key={item.id} value={item.id}>
                        Theme: {item.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Song Actions */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(song.id)}
                    aria-label={song.isFavorite ? 'Remove favorite' : 'Mark favorite'}
                    className={`inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-medium transition-colors ${
                      song.isFavorite
                        ? 'border-festive bg-surface text-ink'
                        : 'border-hairline bg-canvas text-ink hover:bg-surface'
                    }`}
                  >
                    <Heart
                      className={`h-3.5 w-3.5 ${
                        song.isFavorite ? 'fill-festive text-festive' : ''
                      }`}
                      aria-hidden="true"
                    />
                    <span>{song.isFavorite ? 'Saved' : 'Favorite'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCopyLyrics}
                    className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-hairline bg-canvas px-3 text-xs font-medium text-ink transition-colors hover:bg-surface"
                  >
                    {copied ? (
                      <Check className="h-3.5 w-3.5 text-pine" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => exportSongAsText(song)}
                    aria-label="Download lyrics as text file"
                    className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-hairline bg-canvas px-3 text-xs font-medium text-ink transition-colors hover:bg-surface"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">.txt</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => window.print()}
                    aria-label="Print carol lyrics"
                    className="inline-flex min-h-[40px] cursor-pointer items-center justify-center rounded-lg border border-hairline bg-canvas px-3 text-xs font-medium text-ink transition-colors hover:bg-surface"
                  >
                    <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>

                  {isAdmin && onEditSong && (
                    <button
                      type="button"
                      onClick={() => onEditSong(song)}
                      className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-hairline bg-canvas px-3 text-xs font-medium text-ink transition-colors hover:bg-surface"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Edit</span>
                    </button>
                  )}

                  {isAdmin && onDeleteSong && (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      aria-label="Delete carol"
                      className="inline-flex min-h-[40px] min-w-[40px] cursor-pointer items-center justify-center rounded-lg border border-hairline bg-canvas text-muted transition-colors hover:border-danger-border hover:bg-danger-bg hover:text-danger-text"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>

              {/* Inline Delete Confirmation (Admin only) */}
              {isAdmin && onDeleteSong && confirmDelete && (
                <div className="no-print mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger-border bg-danger-bg px-4 py-3 text-sm text-danger-text">
                  <span>
                    Remove <strong>{song.title}</strong> from your songbook?
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="min-h-[36px] cursor-pointer rounded-lg border border-hairline bg-elevated px-3 text-xs font-medium text-ink"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSong(song.id)}
                      className="min-h-[36px] cursor-pointer rounded-lg bg-festive px-3 text-xs font-medium text-on-festive hover:bg-festive-hover"
                    >
                      Delete Song
                    </button>
                  </div>
                </div>
              )}
            </header>

            <ChristmasOrnamentDivider />

            {/* Lyrics Body */}
            <div className="mx-auto mt-6 max-w-2xl space-y-7">
              {blocks.map((block, index) => (
                <section
                  key={index}
                  className={
                    block.isChorus
                      ? 'rounded-xl border border-hairline bg-surface px-5 py-5 sm:px-7'
                      : ''
                  }
                >
                  {block.heading && (
                    <h2 className="font-sans text-xs font-semibold tracking-wider text-pine">
                      {block.heading}
                    </h2>
                  )}
                  <div
                    className={`${block.heading ? 'mt-2.5' : ''} font-serif text-ink ${
                      FONT_SIZES[fontStep].className
                    }`}
                  >
                    {block.lines.map((line, lineIdx) => (
                      <p key={lineIdx}>{line}</p>
                    ))}
                  </div>
                </section>
              ))}
            </div>

            {/* Previous / Next Carol Footer */}
            <nav
              aria-label="Adjacent carols"
              className="no-print mt-12 grid grid-cols-1 gap-3 border-t border-hairline pt-6 sm:grid-cols-2"
            >
              {prevSong ? (
                <button
                  type="button"
                  onClick={() => onSelectSong(prevSong.id)}
                  className="flex min-h-[56px] cursor-pointer items-center gap-3 rounded-xl border border-hairline bg-canvas px-4 py-3 text-left transition-colors hover:bg-hover-row"
                >
                  <ChevronLeft className="h-5 w-5 shrink-0 text-pine" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-xs text-muted">
                      Previous · #{formatSongNumber(prevSong.number)}
                    </p>
                    <p className="font-display truncate text-base font-medium text-ink">
                      {prevSong.title}
                    </p>
                  </div>
                </button>
              ) : (
                <div />
              )}

              {nextSong && (
                <button
                  type="button"
                  onClick={() => onSelectSong(nextSong.id)}
                  className="flex min-h-[56px] cursor-pointer items-center justify-end gap-3 rounded-xl border border-hairline bg-canvas px-4 py-3 text-right transition-colors hover:bg-hover-row"
                >
                  <div className="min-w-0">
                    <p className="text-xs text-muted">
                      Next · #{formatSongNumber(nextSong.number)}
                    </p>
                    <p className="font-display truncate text-base font-medium text-ink">
                      {nextSong.title}
                    </p>
                  </div>
                  <ChevronRight className="h-5 w-5 shrink-0 text-pine" aria-hidden="true" />
                </button>
              )}
            </nav>
          </div>
        </article>
      </div>
    </div>
  );
}
