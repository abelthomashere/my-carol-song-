import { ChangeEvent, DragEvent, FormEvent, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  FileText,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  CarolSong,
  SONG_CATEGORIES,
  SongCategory,
  SongDraft,
} from '../types/song';
import { formatSongNumber, parseTextFileToDraft } from '../utils/songStorage';

interface UploadSongViewProps {
  nextNumber: number;
  editingSong?: CarolSong | null;
  prefillTitle?: string;
  embedded?: boolean;
  onSaveSingle: (draft: SongDraft) => Promise<void> | void;
  onSaveBatch: (drafts: SongDraft[]) => Promise<void> | void;
  onCancel: () => void;
}

const TEXT_EXTENSIONS = /\.(txt|md|lrc|text)$/i;

export function UploadSongView({
  nextNumber,
  editingSong = null,
  prefillTitle = '',
  embedded = false,
  onSaveSingle,
  onSaveBatch,
  onCancel,
}: UploadSongViewProps) {
  const isEditing = Boolean(editingSong);

  const [number, setNumber] = useState<number>(
    editingSong ? editingSong.number : nextNumber
  );
  const [title, setTitle] = useState<string>(
    editingSong ? editingSong.title : prefillTitle
  );
  const [author, setAuthor] = useState<string>(
    editingSong ? editingSong.author : ''
  );
  const [category, setCategory] = useState<SongCategory>(
    editingSong ? editingSong.category : 'Traditional'
  );
  const [musicalKey, setMusicalKey] = useState<string>(
    editingSong ? editingSong.musicalKey : ''
  );
  const [notes, setNotes] = useState<string>(
    editingSong?.notes ?? ''
  );
  const [lyrics, setLyrics] = useState<string>(
    editingSong ? editingSong.lyrics : ''
  );

  const [isDragging, setIsDragging] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [batchDrafts, setBatchDrafts] = useState<SongDraft[]>([]);
  const [saving, setSaving] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const lyricsRef = useRef<HTMLTextAreaElement>(null);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setErrorMessage(null);
    setUploadNotice(null);

    const files = Array.from(fileList);
    const rejectedImages: string[] = [];
    const rejectedOther: string[] = [];
    const validTextFiles: File[] = [];

    for (const file of files) {
      if (file.type.startsWith('image/')) {
        rejectedImages.push(file.name);
      } else if (
        file.type.startsWith('text/') ||
        TEXT_EXTENSIONS.test(file.name)
      ) {
        validTextFiles.push(file);
      } else {
        rejectedOther.push(file.name);
      }
    }

    if (rejectedImages.length > 0) {
      setErrorMessage(
        `Images are not supported (${rejectedImages.join(', ')}). My Carol songs stores lyrics as searchable text — please upload .txt, .md, or .lrc text files, or paste lyrics below.`
      );
    } else if (rejectedOther.length > 0) {
      setErrorMessage(
        `Unsupported file format (${rejectedOther.join(', ')}). Please upload plain text files (.txt, .md, or .lrc).`
      );
    }

    if (validTextFiles.length === 0) return;

    const parsedDrafts: SongDraft[] = [];
    for (let i = 0; i < validTextFiles.length; i++) {
      const file = validTextFiles[i];
      const text = await file.text();
      if (!text.trim()) continue;
      parsedDrafts.push(parseTextFileToDraft(file.name, text, nextNumber + i));
    }

    if (parsedDrafts.length === 0) {
      setErrorMessage('The uploaded text file appears to be empty.');
      return;
    }

    if (parsedDrafts.length === 1 && !isEditing) {
      const single = parsedDrafts[0];
      setBatchDrafts([]);
      setNumber(single.number);
      setTitle(single.title);
      setAuthor(single.author === 'Traditional' ? '' : single.author);
      setCategory(single.category);
      setMusicalKey(single.musicalKey);
      setNotes(single.notes);
      setLyrics(single.lyrics);
      setUploadNotice(
        `Loaded "${single.title}" from ${validTextFiles[0].name}. Review the text below and click Save Song.`
      );
    } else if (parsedDrafts.length === 1 && isEditing) {
      setLyrics(parsedDrafts[0].lyrics);
      setUploadNotice(
        `Replaced lyrics from ${validTextFiles[0].name}. Click Save Changes when ready.`
      );
    } else {
      setBatchDrafts(parsedDrafts);
      setUploadNotice(
        `Ready to import ${parsedDrafts.length} text carols. Review the list below and click Save All Carols.`
      );
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    void handleFiles(e.dataTransfer.files);
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    void handleFiles(e.target.files);
  };

  const insertSectionMarker = (marker: string) => {
    const textarea = lyricsRef.current;
    const prefix = lyrics.trim().length === 0 ? '' : '\n\n';
    const insertion = `${prefix}[${marker}]\n`;

    if (!textarea) {
      setLyrics((prev) => prev + insertion);
      return;
    }

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const before = lyrics.slice(0, start);
    const after = lyrics.slice(end);
    const spacer = before.trim().length === 0 ? '' : before.endsWith('\n\n') ? '' : '\n\n';
    const nextValue = `${before}${spacer}[${marker}]\n${after}`;
    setLyrics(nextValue);

    window.requestAnimationFrame(() => {
      textarea.focus();
      const cursor = before.length + spacer.length + marker.length + 3;
      textarea.setSelectionRange(cursor, cursor);
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!title.trim()) {
      setErrorMessage('Please enter a title for this carol.');
      return;
    }
    if (!lyrics.trim()) {
      setErrorMessage('Please enter or upload the text lyrics for this carol.');
      return;
    }

    setSaving(true);
    try {
      await onSaveSingle({
        id: editingSong?.id,
        number: Number.isFinite(number) && number > 0 ? number : nextNumber,
        title: title.trim(),
        author: author.trim() || 'Traditional',
        category,
        musicalKey: musicalKey.trim(),
        notes: notes.trim(),
        lyrics: lyrics.replace(/\r\n/g, '\n').trim(),
      });
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to save carol. Please try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleBatchSubmit = async () => {
    setErrorMessage(null);
    setSaving(true);
    try {
      await onSaveBatch(batchDrafts);
      setBatchDrafts([]);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to save uploaded carols.'
      );
    } finally {
      setSaving(false);
    }
  };

  const removeBatchItem = (idx: number) => {
    setBatchDrafts((prev) => prev.filter((_, i) => i !== idx));
  };

  const stanzaCount = lyrics.trim()
    ? lyrics.trim().split(/\n\s*\n/).filter(Boolean).length
    : 0;

  return (
    <div
      className={
        embedded
          ? ''
          : 'mx-auto max-w-4xl px-4 pt-6 pb-24 sm:px-6 lg:px-8 lg:pb-16'
      }
    >
      {!embedded && (
        <div className="mb-5 flex items-center justify-between">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 text-sm font-medium text-pine hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back</span>
          </button>
          <span className="text-xs font-medium text-muted">
            Admin Upload · Text Lyrics Only
          </span>
        </div>
      )}

      <div className="rounded-2xl border border-hairline bg-elevated p-5 sm:p-8">
        <header className="border-b border-hairline pb-5">
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            {isEditing ? `Edit "${editingSong?.title}"` : 'Upload & Save Carol'}
          </h1>
          <p className="mt-2 text-sm text-muted">
            Upload plain text files (.txt, .md, .lrc) or type your carol lyrics
            directly below. Lyrics are saved as crisp searchable text, never images.
          </p>
        </header>

        {/* Text File Upload Dropzone */}
        <div className="mt-6">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`rounded-xl border-2 border-dashed p-6 text-center transition-colors duration-150 ${
              isDragging
                ? 'border-festive bg-hover-row'
                : 'border-strong-border bg-surface hover:bg-hover-row'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.md,.lrc,text/plain,text/markdown"
              multiple={!isEditing}
              onChange={handleFileChange}
              className="sr-only"
              id="carol-text-upload"
            />
            <FileText
              className="mx-auto h-8 w-8 text-pine"
              aria-hidden="true"
            />
            <p className="mt-2.5 text-sm font-medium text-ink">
              {isEditing
                ? 'Drop a text file here to replace lyrics'
                : 'Drop one or more text lyric files here'}
            </p>
            <p className="mt-1 text-xs text-muted">
              Supports .txt, .md, and .lrc text files (images are not accepted)
            </p>
            <label
              htmlFor="carol-text-upload"
              className="mt-4 inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-lg border border-strong-border bg-elevated px-4 py-2 text-xs font-semibold text-ink transition-colors hover:bg-canvas"
            >
              <Upload className="h-4 w-4 text-festive" aria-hidden="true" />
              <span>Choose Text File{isEditing ? '' : 's'}</span>
            </label>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2.5 rounded-xl border border-danger-border bg-danger-bg px-4 py-3 text-sm text-danger-text"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <span>{errorMessage}</span>
            </div>
          )}

          {uploadNotice && (
            <div
              role="status"
              className="mt-4 flex items-start gap-2.5 rounded-xl border border-notice-border bg-notice-bg px-4 py-3 text-sm text-ink"
            >
              <Check
                className="mt-0.5 h-4 w-4 shrink-0 text-pine"
                aria-hidden="true"
              />
              <span>{uploadNotice}</span>
            </div>
          )}
        </div>

        {/* Batch Upload Queue */}
        {batchDrafts.length > 0 ? (
          <div className="mt-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-2xl font-medium text-ink">
                Ready to Save ({batchDrafts.length} Carols)
              </h2>
              <button
                type="button"
                onClick={() => {
                  setBatchDrafts([]);
                  setUploadNotice(null);
                }}
                className="cursor-pointer text-xs font-medium text-festive underline underline-offset-4 hover:text-ink"
              >
                Switch back to single song editor
              </button>
            </div>

            <ul className="mt-4 divide-y divide-hairline border-t border-b border-strong-border/70">
              {batchDrafts.map((draft, idx) => (
                <li
                  key={`${draft.title}-${idx}`}
                  className="flex items-center justify-between gap-4 py-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2.5">
                      <span className="text-xs font-semibold tabular-nums text-pine">
                        #{formatSongNumber(draft.number)}
                      </span>
                      <p className="font-display truncate text-base font-medium text-ink">
                        {draft.title}
                      </p>
                    </div>
                    <p className="mt-0.5 text-xs text-muted">
                      {draft.author} · {draft.category} ·{' '}
                      {draft.lyrics.split('\n').length} lines
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeBatchItem(idx)}
                    aria-label={`Remove ${draft.title} from upload queue`}
                    className="flex min-h-[40px] min-w-[40px] cursor-pointer items-center justify-center rounded-lg text-muted hover:bg-danger-bg hover:text-danger-text"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>

            <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={onCancel}
                className="min-h-[44px] cursor-pointer rounded-lg border border-strong-border bg-canvas px-5 py-2 text-sm font-medium text-ink hover:bg-hover-row"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleBatchSubmit()}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg bg-festive px-6 py-2 text-sm font-medium text-on-festive hover:bg-festive-hover disabled:opacity-60"
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                <span>
                  {saving ? 'Saving…' : `Save All ${batchDrafts.length} Carols`}
                </span>
              </button>
            </div>
          </div>
        ) : (
          /* Single Song Editor Form */
          <form onSubmit={handleSubmit} className="mt-7 space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
              <div className="sm:col-span-3">
                <label
                  htmlFor="song-number"
                  className="block text-xs font-semibold text-ink"
                >
                  Index No.
                </label>
                <input
                  id="song-number"
                  type="number"
                  min={1}
                  max={9999}
                  value={number}
                  onChange={(e) => setNumber(Number.parseInt(e.target.value, 10) || 1)}
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-strong-border bg-canvas px-3.5 text-sm tabular-nums text-ink focus:border-festive focus:outline-none"
                />
              </div>

              <div className="sm:col-span-9">
                <label
                  htmlFor="song-title"
                  className="block text-xs font-semibold text-ink"
                >
                  Carol Title *
                </label>
                <input
                  id="song-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. O Little Town of Bethlehem"
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-strong-border bg-canvas px-3.5 text-sm text-ink placeholder-muted/70 focus:border-festive focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="song-author"
                  className="block text-xs font-semibold text-ink"
                >
                  Author / Composer
                </label>
                <input
                  id="song-author"
                  type="text"
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  placeholder="Traditional"
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-strong-border bg-canvas px-3.5 text-sm text-ink placeholder-muted/70 focus:border-festive focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="song-category"
                  className="block text-xs font-semibold text-ink"
                >
                  Category
                </label>
                <select
                  id="song-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as SongCategory)}
                  className="mt-1.5 min-h-[44px] w-full cursor-pointer rounded-lg border border-strong-border bg-canvas px-3.5 text-sm text-ink focus:border-festive focus:outline-none"
                >
                  {SONG_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="song-key"
                  className="block text-xs font-semibold text-ink"
                >
                  Musical Key (optional)
                </label>
                <input
                  id="song-key"
                  type="text"
                  value={musicalKey}
                  onChange={(e) => setMusicalKey(e.target.value)}
                  placeholder="e.g. G Major"
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-strong-border bg-canvas px-3.5 text-sm text-ink placeholder-muted/70 focus:border-festive focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="song-notes"
                className="block text-xs font-semibold text-ink"
              >
                Singing or Arrangement Notes (optional)
              </label>
              <input
                id="song-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Slow 3/4 tempo, soft intro on verse 1"
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-strong-border bg-canvas px-3.5 text-sm text-ink placeholder-muted/70 focus:border-festive focus:outline-none"
              />
            </div>

            {/* Text Lyrics Field */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="song-lyrics"
                  className="text-xs font-semibold text-ink"
                >
                  Lyrics (Text) *
                </label>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs text-muted">Insert:</span>
                  {['Verse 1', 'Chorus', 'Refrain', 'Bridge'].map((marker) => (
                    <button
                      key={marker}
                      type="button"
                      onClick={() => insertSectionMarker(marker)}
                      className="min-h-[30px] cursor-pointer whitespace-nowrap rounded-md border border-hairline bg-surface px-2.5 text-xs font-medium text-ink transition-colors hover:bg-hover-row"
                    >
                      + {marker}
                    </button>
                  ))}
                </div>
              </div>

              <textarea
                ref={lyricsRef}
                id="song-lyrics"
                required
                rows={13}
                value={lyrics}
                onChange={(e) => setLyrics(e.target.value)}
                placeholder={`[Verse 1]\nO little town of Bethlehem,\nHow still we see thee lie...\n\n[Chorus]\n...`}
                className="mt-2 w-full rounded-xl border border-strong-border bg-canvas p-4 font-serif text-base leading-relaxed text-ink placeholder-muted/65 focus:border-festive focus:outline-none"
              />

              <div className="mt-1.5 flex items-center justify-between text-xs text-muted">
                <span>Separate verses with a blank line for clean songbook formatting.</span>
                <span className="tabular-nums">
                  {stanzaCount} {stanzaCount === 1 ? 'section' : 'sections'}
                </span>
              </div>
            </div>

            {/* Submit Actions */}
            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-hairline pt-5">
              <button
                type="button"
                onClick={onCancel}
                className="min-h-[44px] cursor-pointer rounded-lg border border-strong-border bg-canvas px-5 py-2 text-sm font-medium text-ink transition-colors hover:bg-hover-row"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg bg-festive px-6 py-2 text-sm font-medium text-on-festive transition-colors hover:bg-festive-hover disabled:opacity-60"
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                <span>
                  {saving
                    ? 'Saving…'
                    : isEditing
                      ? 'Save Changes'
                      : 'Publish Carol'}
                </span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
