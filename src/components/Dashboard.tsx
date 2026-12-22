import React, { useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Cloud,
  CloudOff,
  Copy,
  Download,
  ExternalLink,
  FileText,
  FileUp,
  Folder,
  FolderPlus,
  Infinity as InfinityIcon,
  Keyboard,
  Loader2,
  LogOut,
  Maximize2,
  Menu,
  MoreHorizontal,
  Pin,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { Logo } from './Logo';
import { ThemeToggleButton } from './ThemeToggle';
import { useBoardStore } from '../store/boardStore';
import { getStandaloneUrl, signInWithGoogle, signOutUser } from '../lib/firebase';
import {
  exportNoteAsPdf,
  importPdfFile,
  parseNoteBackupJson,
} from '../lib/pdfAndExport';
import { loadLocalPages } from '../lib/db';
import { fetchCloudPagesForNote } from '../lib/cloudSync';
import type { NoteMeta } from '../types/board';

const FOLDER_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#06b6d4'];

export const Dashboard: React.FC = () => {
  const {
    user,
    syncState,
    notes,
    folders,
    createNote,
    openNote,
    renameNote,
    updateNoteMeta,
    togglePinNote,
    trashNote,
    restoreNote,
    deleteNoteForever,
    duplicateNote,
    importBackupNote,
    createFolder,
    deleteFolder,
    setTourOpen,
    setShortcutsOpen,
  } = useBoardStore();

  const [menuOpen, setMenuOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedFolderId, setSelectedFolderId] = useState<string | 'all' | 'pinned' | 'trash'>('all');
  const [sortBy, setSortBy] = useState<'updated' | 'title' | 'created'>('updated');
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderColor, setNewFolderColor] = useState(FOLDER_COLORS[0]);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [noteActionId, setNoteActionId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [authBanner, setAuthBanner] = useState<{ msg: string; external?: boolean } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const pdfInputRef = useRef<HTMLInputElement>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((t) => (t === msg ? null : t)), 3000);
  };

  const handleGoogleSignIn = async () => {
    setAuthBanner(null);
    const res = await signInWithGoogle();
    if (!res.ok && res.errorMessage) {
      setAuthBanner({
        msg: res.needsExternalBrowser
          ? 'Sign-in popup was blocked or opened in an embedded preview.'
          : res.errorMessage,
        external: res.needsExternalBrowser,
      });
    }
  };

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPdfLoading(true);
    try {
      const pages = await importPdfFile(file);
      const baseTitle = file.name.replace(/\.pdf$/i, '');
      await createNote({
        title: baseTitle,
        background: 'white',
        canvasMode: 'slides',
        folderId:
          selectedFolderId !== 'all' && selectedFolderId !== 'pinned' && selectedFolderId !== 'trash'
            ? selectedFolderId
            : null,
        importedPdf: pages,
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to open PDF file');
    } finally {
      setPdfLoading(false);
    }
  };

  const handleBackupImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = await parseNoteBackupJson(file);
      await importBackupNote(parsed.note, parsed.pages);
      showToast(`Imported "${parsed.note.title}"`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Invalid backup file');
    }
  };

  const handleDownloadPdfFromCard = async (note: NoteMeta) => {
    showToast('Preparing PDF export...');
    try {
      let pages = await loadLocalPages(note.id);
      if (pages.length === 0 && user) {
        pages = await fetchCloudPagesForNote(note.id);
      }
      if (pages.length === 0) {
        showToast('Open the note once before exporting.');
        return;
      }
      await exportNoteAsPdf(note, pages);
      showToast('PDF downloaded');
    } catch {
      showToast('Could not export PDF');
    }
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notes
      .filter((n) => {
        if (selectedFolderId === 'trash') return n.trashed;
        if (n.trashed) return false;
        if (selectedFolderId === 'pinned') return n.pinned;
        if (selectedFolderId !== 'all') return n.folderId === selectedFolderId;
        return true;
      })
      .filter((n) => {
        if (!q) return true;
        return (
          n.title.toLowerCase().includes(q) ||
          n.tags.some((t) => t.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        if (selectedFolderId !== 'trash' && a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        if (sortBy === 'title') return a.title.localeCompare(b.title);
        if (sortBy === 'created') return b.createdAt - a.createdAt;
        return b.updatedAt - a.updatedAt;
      });
  }, [notes, search, selectedFolderId, sortBy]);

  const activeNotesCount = notes.filter((n) => !n.trashed).length;
  const totalSlidesCount = notes
    .filter((n) => !n.trashed)
    .reduce((acc, n) => acc + (n.pageCount || 1), 0);
  const trashCount = notes.filter((n) => n.trashed).length;

  return (
    <div className="min-h-screen studio-shell flex flex-col">
      {/* Clean Sticky Header */}
      <header className="sticky top-0 z-30 h-14 px-4 md:px-8 flex items-center justify-between bg-[var(--bg-elevated)]/90 backdrop-blur-md border-b border-[var(--border-subtle)]">
        <div className="flex items-center gap-3">
          <button
            id="btn-menu"
            onClick={() => setMenuOpen(true)}
            aria-label="Open menu"
            className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition"
          >
            <Menu className="w-4 h-4" />
          </button>
          <Logo />
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <div
            className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs text-[var(--text-muted)] bg-[var(--bg-surface)] border border-[var(--border-subtle)]"
            title="Auto-save status"
          >
            {user ? (
              <Cloud className="w-3.5 h-3.5 text-emerald-500" />
            ) : (
              <CloudOff className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            )}
            <span>
              {user ? (syncState === 'syncing' ? 'Syncing' : 'Synced') : 'Local mode'}
            </span>
          </div>

          <ThemeToggleButton />

          <button
            id="btn-fullscreen-home"
            onClick={toggleFullscreen}
            title="Full screen"
            className="hidden sm:inline-flex p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition"
          >
            <Maximize2 className="w-4 h-4" />
          </button>

          {user ? (
            <div className="flex items-center gap-1.5 pl-1">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'User'}
                  className="w-8 h-8 rounded-full border border-[var(--border-strong)] object-cover"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] font-semibold flex items-center justify-center text-xs">
                  {(user.displayName || user.email || 'U')[0].toUpperCase()}
                </div>
              )}
              <button
                onClick={() => void signOutUser()}
                title="Sign out"
                className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              id="btn-google-signin"
              onClick={handleGoogleSignIn}
              className="ml-1 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-xs font-semibold transition shadow-sm"
            >
              <span>Sign in with Google</span>
            </button>
          )}
        </div>
      </header>

      {/* Auth Popup Fallback Banner */}
      {authBanner && (
        <div
          role="alert"
          className="max-w-6xl w-full mx-auto px-4 md:px-8 pt-4"
        >
          <div className="px-4 py-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-500 flex flex-wrap items-center justify-between gap-3">
            <span>{authBanner.msg}</span>
            <div className="flex items-center gap-3">
              {authBanner.external && (
                <a
                  href={getStandaloneUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent)] text-white font-semibold"
                >
                  <span>Open in Browser to Sign In</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
              <button onClick={() => setAuthBanner(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 md:px-8 py-8 space-y-10">
        {/* Clean Quick Create Row */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-[var(--text-primary)]">
                New board
              </h1>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Start teaching on a blank canvas, PDF lecture, or infinite derivation sheet
              </p>
            </div>
            <button
              onClick={() => setTourOpen(true, 0)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent)] hover:bg-[var(--bg-hover)] transition"
            >
              <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>Quick guide</span>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {/* Dark Board */}
            <button
              id="btn-new-blank"
              onClick={() => void createNote({ background: 'black', canvasMode: 'slides' })}
              className="group text-left focus:outline-none"
            >
              <div className="aspect-[16/10] rounded-xl bg-[#11141a] border border-[var(--border-strong)] group-hover:border-[var(--accent)] flex items-center justify-center transition-all group-hover:-translate-y-0.5 shadow-sm">
                <div className="w-9 h-9 rounded-full bg-white/8 group-hover:bg-[var(--accent)] text-slate-300 group-hover:text-white flex items-center justify-center transition">
                  <Plus className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-2.5">
                <p className="text-sm font-medium text-[var(--text-primary)]">Dark board</p>
                <p className="text-[11px] text-[var(--text-muted)]">High-contrast chalkboard</p>
              </div>
            </button>

            {/* White Board */}
            <button
              id="btn-new-white"
              onClick={() => void createNote({ background: 'white', canvasMode: 'slides' })}
              className="group text-left focus:outline-none"
            >
              <div className="aspect-[16/10] rounded-xl bg-white border border-[var(--border-strong)] group-hover:border-[var(--accent)] flex items-center justify-center transition-all group-hover:-translate-y-0.5 shadow-sm">
                <div className="w-9 h-9 rounded-full bg-slate-100 group-hover:bg-[var(--accent)] text-slate-600 group-hover:text-white flex items-center justify-center transition">
                  <Plus className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-2.5">
                <p className="text-sm font-medium text-[var(--text-primary)]">White board</p>
                <p className="text-[11px] text-[var(--text-muted)]">Clean daylight paper</p>
              </div>
            </button>

            {/* Open PDF */}
            <button
              id="btn-open-pdf"
              disabled={pdfLoading}
              onClick={() => pdfInputRef.current?.click()}
              className="group text-left focus:outline-none disabled:opacity-60"
            >
              <div className="aspect-[16/10] rounded-xl bg-[var(--bg-elevated)] border border-dashed border-[var(--border-strong)] group-hover:border-[var(--accent)] flex flex-col items-center justify-center gap-1.5 transition-all group-hover:-translate-y-0.5 shadow-sm">
                {pdfLoading ? (
                  <Loader2 className="w-6 h-6 text-[var(--accent)] animate-spin" />
                ) : (
                  <FileUp className="w-6 h-6 text-[var(--accent)]" />
                )}
                <span className="text-[11px] font-medium text-[var(--text-muted)]">
                  {pdfLoading ? 'Importing...' : 'Choose PDF file'}
                </span>
              </div>
              <div className="mt-2.5">
                <p className="text-sm font-medium text-[var(--text-primary)]">Annotate PDF</p>
                <p className="text-[11px] text-[var(--text-muted)]">Smart text-snap highlights</p>
              </div>
            </button>

            {/* Infinite Canvas */}
            <button
              id="btn-new-infinite"
              onClick={() => void createNote({ background: 'dark-grid', canvasMode: 'infinite' })}
              className="group text-left focus:outline-none"
            >
              <div className="aspect-[16/10] rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-strong)] group-hover:border-[var(--accent)] flex flex-col items-center justify-center gap-1.5 transition-all group-hover:-translate-y-0.5 shadow-sm">
                <InfinityIcon className="w-6 h-6 text-[var(--accent)]" />
                <span className="text-[11px] font-medium text-[var(--text-muted)]">Scrollable grid</span>
              </div>
              <div className="mt-2.5">
                <p className="text-sm font-medium text-[var(--text-primary)]">Infinite canvas</p>
                <p className="text-[11px] text-[var(--text-muted)]">Long math derivations</p>
              </div>
            </button>
          </div>
        </section>

        {/* My Notes Section */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
            <div className="flex items-baseline gap-3">
              <h2 className="text-base font-semibold tracking-tight text-[var(--text-primary)]">
                {selectedFolderId === 'trash'
                  ? 'Trash'
                  : selectedFolderId === 'pinned'
                  ? 'Pinned'
                  : selectedFolderId === 'all'
                  ? 'My notes'
                  : folders.find((f) => f.id === selectedFolderId)?.name || 'My notes'}
              </h2>
              <span className="text-xs text-[var(--text-muted)]">
                {activeNotesCount} notes · {totalSlidesCount} slides
              </span>
              {selectedFolderId !== 'all' &&
                selectedFolderId !== 'pinned' &&
                selectedFolderId !== 'trash' && (
                  <button
                    onClick={async () => {
                      await deleteFolder(selectedFolderId);
                      setSelectedFolderId('all');
                      showToast('Folder removed');
                    }}
                    className="text-xs text-rose-500 hover:underline ml-1"
                  >
                    Delete folder
                  </button>
                )}
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1 sm:w-56">
                <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search notes..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg studio-input text-xs"
                />
              </div>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'updated' | 'title' | 'created')}
                className="px-2.5 py-1.5 rounded-lg studio-input text-xs"
              >
                <option value="updated">Recent</option>
                <option value="created">Newest</option>
                <option value="title">A–Z</option>
              </select>
            </div>
          </div>

          {/* Minimal Filter Pills */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <FilterChip
              active={selectedFolderId === 'all'}
              onClick={() => setSelectedFolderId('all')}
              label={`All (${activeNotesCount})`}
            />
            <FilterChip
              active={selectedFolderId === 'pinned'}
              onClick={() => setSelectedFolderId('pinned')}
              label="Pinned"
              icon={<Pin className="w-3 h-3" />}
            />
            {folders.map((f) => (
              <FilterChip
                key={f.id}
                active={selectedFolderId === f.id}
                onClick={() => setSelectedFolderId(f.id)}
                label={f.name}
                dotColor={f.color}
              />
            ))}
            <button
              onClick={() => setFolderModalOpen(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              <span>Folder</span>
            </button>
            <div className="flex-1" />
            <FilterChip
              active={selectedFolderId === 'trash'}
              onClick={() => setSelectedFolderId('trash')}
              label={`Trash (${trashCount})`}
              icon={<Trash2 className="w-3 h-3" />}
            />
          </div>

          {/* Notes Grid */}
          {filteredNotes.length === 0 ? (
            <div className="rounded-2xl studio-card p-12 text-center">
              <FileText className="w-8 h-8 text-[var(--text-muted)] mx-auto mb-2.5 opacity-60" />
              <p className="text-sm font-medium text-[var(--text-secondary)]">
                {selectedFolderId === 'trash'
                  ? 'Trash is empty'
                  : search
                  ? 'No matching notes'
                  : 'No boards yet'}
              </p>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                {selectedFolderId === 'trash'
                  ? 'Deleted notes stay here for 30 days.'
                  : 'Choose a board template above to start writing.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredNotes.map((note) => {
                const folder = folders.find((f) => f.id === note.folderId);
                return (
                  <div
                    key={note.id}
                    className="group relative rounded-xl studio-card hover:border-[var(--accent)]/60 transition-all flex flex-col overflow-hidden shadow-xs hover:shadow-md"
                  >
                    <button
                      onClick={() => !note.trashed && void openNote(note.id)}
                      className="relative aspect-[16/10] w-full bg-[var(--bg-canvas-well)] overflow-hidden text-left border-b border-[var(--border-subtle)]"
                    >
                      {note.thumbnail ? (
                        <img
                          src={note.thumbnail}
                          alt={note.title}
                          className="w-full h-full object-cover group-hover:scale-[1.02] transition duration-300"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs text-[var(--text-muted)]">
                          {note.defaultBg}
                        </div>
                      )}

                      <div className="absolute top-2 left-2 flex items-center gap-1">
                        <span className="px-2 py-0.5 rounded-md bg-black/65 backdrop-blur text-[10px] font-medium text-white">
                          {note.pageCount} {note.pageCount === 1 ? 'page' : 'pages'}
                        </span>
                        {note.isShared && (
                          <span className="px-2 py-0.5 rounded-md bg-emerald-500 text-white text-[10px] font-semibold">
                            Live
                          </span>
                        )}
                      </div>

                      {note.pinned && !note.trashed && (
                        <div className="absolute top-2 right-2 p-1 rounded-md bg-[var(--accent)] text-white">
                          <Pin className="w-3 h-3" />
                        </div>
                      )}
                    </button>

                    <div className="p-3 flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        {renamingId === note.id ? (
                          <form
                            onSubmit={async (e) => {
                              e.preventDefault();
                              await renameNote(note.id, renameDraft);
                              setRenamingId(null);
                            }}
                          >
                            <input
                              autoFocus
                              value={renameDraft}
                              onChange={(e) => setRenameDraft(e.target.value)}
                              onBlur={async () => {
                                await renameNote(note.id, renameDraft);
                                setRenamingId(null);
                              }}
                              className="w-full px-2 py-0.5 rounded studio-input text-sm"
                            />
                          </form>
                        ) : (
                          <h3
                            onDoubleClick={() => {
                              setRenamingId(note.id);
                              setRenameDraft(note.title);
                            }}
                            className="text-sm font-medium text-[var(--text-primary)] truncate cursor-pointer"
                            title={note.title}
                          >
                            {note.title}
                          </h3>
                        )}
                        <div className="flex items-center gap-2 mt-1 text-[11px] text-[var(--text-muted)]">
                          <span>{new Date(note.updatedAt).toLocaleDateString()}</span>
                          {folder && (
                            <span className="inline-flex items-center gap-1 truncate">
                              <span
                                className="w-1.5 h-1.5 rounded-full shrink-0"
                                style={{ backgroundColor: folder.color }}
                              />
                              <span className="truncate">{folder.name}</span>
                            </span>
                          )}
                        </div>
                      </div>

                      {note.trashed ? (
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => void restoreNote(note.id)}
                            title="Restore"
                            className="p-1.5 rounded-lg hover:bg-[var(--bg-hover)] text-[var(--text-secondary)]"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => void deleteNoteForever(note.id)}
                            title="Delete permanently"
                            className="p-1.5 rounded-lg hover:bg-rose-500/15 text-rose-500"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="relative">
                          <button
                            onClick={() =>
                              setNoteActionId(noteActionId === note.id ? null : note.id)
                            }
                            aria-label="Note actions"
                            className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </button>

                          {noteActionId === note.id && (
                            <div
                              className="absolute right-0 bottom-8 z-30 w-44 rounded-xl studio-glass p-1 text-xs"
                              onMouseLeave={() => setNoteActionId(null)}
                            >
                              <button
                                onClick={() => {
                                  setNoteActionId(null);
                                  setRenamingId(note.id);
                                  setRenameDraft(note.title);
                                }}
                                className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-hover)] flex items-center gap-2"
                              >
                                <FileText className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                                Rename
                              </button>
                              <button
                                onClick={() => {
                                  setNoteActionId(null);
                                  void togglePinNote(note.id);
                                }}
                                className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-hover)] flex items-center gap-2"
                              >
                                <Pin className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                                {note.pinned ? 'Unpin' : 'Pin'}
                              </button>
                              <button
                                onClick={() => {
                                  setNoteActionId(null);
                                  void handleDownloadPdfFromCard(note);
                                }}
                                className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-hover)] flex items-center gap-2"
                              >
                                <Download className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                                Download PDF
                              </button>
                              <button
                                onClick={() => {
                                  setNoteActionId(null);
                                  void duplicateNote(note.id);
                                }}
                                className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-hover)] flex items-center gap-2"
                              >
                                <Copy className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                                Duplicate
                              </button>
                              {folders.length > 0 && (
                                <div className="border-t border-[var(--border-subtle)] my-1 pt-1">
                                  <div className="px-2.5 py-1 text-[10px] font-semibold uppercase text-[var(--text-muted)]">
                                    Folder
                                  </div>
                                  <button
                                    onClick={() => {
                                      setNoteActionId(null);
                                      void updateNoteMeta(note.id, { folderId: null });
                                    }}
                                    className="w-full text-left px-2.5 py-1 rounded hover:bg-[var(--bg-hover)] text-[var(--text-muted)]"
                                  >
                                    None
                                  </button>
                                  {folders.map((f) => (
                                    <button
                                      key={f.id}
                                      onClick={() => {
                                        setNoteActionId(null);
                                        void updateNoteMeta(note.id, { folderId: f.id });
                                      }}
                                      className="w-full text-left px-2.5 py-1 rounded hover:bg-[var(--bg-hover)] flex items-center gap-2"
                                    >
                                      <Folder className="w-3 h-3" style={{ color: f.color }} />
                                      <span className="truncate">{f.name}</span>
                                    </button>
                                  ))}
                                </div>
                              )}
                              <button
                                onClick={() => {
                                  setNoteActionId(null);
                                  void trashNote(note.id);
                                }}
                                className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-rose-500/15 text-rose-500 flex items-center gap-2 border-t border-[var(--border-subtle)] mt-1"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                Move to Trash
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Clean Slide-out Drawer */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-black/50 backdrop-blur-xs" onClick={() => setMenuOpen(false)} />
          <aside className="relative z-10 w-68 max-w-[85vw] bg-[var(--bg-elevated)] border-r border-[var(--border-subtle)] h-full p-5 flex flex-col justify-between shadow-2xl">
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <Logo />
                <button
                  onClick={() => setMenuOpen(false)}
                  className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-hover)]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <nav className="space-y-1 text-sm">
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    setTourOpen(true, 0);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-[var(--bg-hover)] text-[var(--text-primary)] transition"
                >
                  <BookOpen className="w-4 h-4 text-[var(--accent)]" />
                  <span>User Manual & Tour</span>
                </button>
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    setShortcutsOpen(true);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-[var(--bg-hover)] text-[var(--text-primary)] transition"
                >
                  <Keyboard className="w-4 h-4 text-[var(--accent)]" />
                  <span>Keyboard Shortcuts</span>
                </button>
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    backupInputRef.current?.click();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-[var(--bg-hover)] text-[var(--text-primary)] transition"
                >
                  <Upload className="w-4 h-4 text-[var(--accent)]" />
                  <span>Import Backup (.json)</span>
                </button>
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    setSelectedFolderId('trash');
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-[var(--bg-hover)] text-[var(--text-primary)] transition"
                >
                  <Trash2 className="w-4 h-4 text-rose-500" />
                  <span>Trash ({trashCount})</span>
                </button>
              </nav>
            </div>

            <div className="pt-4 border-t border-[var(--border-subtle)] text-xs text-[var(--text-muted)]">
              {user ? (
                <div className="truncate">{user.email}</div>
              ) : (
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    void handleGoogleSignIn();
                  }}
                  className="w-full py-2 rounded-lg bg-[var(--accent)] text-white font-semibold"
                >
                  Sign in with Google
                </button>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Create Folder Modal */}
      {folderModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!newFolderName.trim()) return;
              await createFolder(newFolderName, newFolderColor);
              setNewFolderName('');
              setFolderModalOpen(false);
            }}
            className="w-full max-w-sm rounded-2xl studio-card shadow-2xl p-5 space-y-4"
          >
            <h3 className="text-sm font-semibold">New subject folder</h3>
            <input
              autoFocus
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="e.g., Physics 1st Paper"
              maxLength={80}
              className="w-full px-3 py-2 rounded-lg studio-input text-sm"
            />
            <div className="flex items-center gap-2">
              {FOLDER_COLORS.map((c) => (
                <button
                  type="button"
                  key={c}
                  onClick={() => setNewFolderColor(c)}
                  className={`w-6 h-6 rounded-full transition ${
                    newFolderColor === c ? 'ring-2 ring-[var(--text-primary)] ring-offset-2 ring-offset-[var(--bg-elevated)]' : 'opacity-70 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setFolderModalOpen(false)}
                className="px-3.5 py-1.5 rounded-lg hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-secondary)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold"
              >
                Create
              </button>
            </div>
          </form>
        </div>
      )}

      <input ref={pdfInputRef} type="file" accept="application/pdf" className="hidden" onChange={handlePdfUpload} />
      <input ref={backupInputRef} type="file" accept=".json,application/json" className="hidden" onChange={handleBackupImport} />

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2 rounded-xl studio-glass text-xs font-medium text-[var(--text-primary)]">
          {toast}
        </div>
      )}
    </div>
  );
};

const FilterChip: React.FC<{
  active: boolean;
  label: string;
  onClick: () => void;
  icon?: React.ReactNode;
  dotColor?: string;
}> = ({ active, label, onClick, icon, dotColor }) => (
  <button
    onClick={onClick}
    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium transition ${
      active
        ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
    }`}
  >
    {dotColor && <span className="w-2 h-2 rounded-full" style={{ backgroundColor: dotColor }} />}
    {icon}
    <span>{label}</span>
  </button>
);
