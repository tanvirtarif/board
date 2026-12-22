import { create } from 'zustand';
import type { User } from 'firebase/auth';
import type {
  BoardElement,
  BoardPage,
  CanvasMode,
  ClassroomToolsState,
  EraserMode,
  FolderItem,
  GeometryToolState,
  NoteMeta,
  PageBackground,
  PenPreset,
  PenStyle,
  ShapeKind,
  SyncState,
  ToolType,
} from '../types/board';
import {
  deleteLocalFolder,
  deleteLocalNotePermanently,
  deleteLocalPage,
  loadLocalPages,
  loadLocalWorkspace,
  purgeExpiredTrash,
  saveLocalFolder,
  saveLocalNote,
  saveLocalPage,
  saveLocalPagesBulk,
} from '../lib/db';
import {
  deleteCloudFolder,
  deleteCloudNote,
  deleteCloudPage,
  fetchCloudPagesForNote,
  publishLiveShare,
  syncFolderToCloud,
  syncNoteToCloud,
  syncPageToCloud,
} from '../lib/cloudSync';
import { generatePageThumbnail } from '../lib/canvasRenderer';
import type { ImportedPdfPage } from '../lib/pdfAndExport';

export function makeId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

const DEFAULT_PEN_PRESETS: PenPreset[] = [
  { id: 'preset-1', label: 'White Ink', color: '#f8fafc', strokeWidth: 3.5, penStyle: 'pen' },
  { id: 'preset-2', label: 'Studio Blue', color: '#3b82f6', strokeWidth: 3.5, penStyle: 'pen' },
  { id: 'preset-3', label: 'Emerald Ink', color: '#10b981', strokeWidth: 3.5, penStyle: 'pen' },
  { id: 'preset-4', label: 'Coral Marker', color: '#f43f5e', strokeWidth: 4.5, penStyle: 'marker' },
];

interface HistoryState {
  past: BoardElement[][];
  future: BoardElement[][];
}

interface BoardStore {
  // Auth & Sync
  user: User | null;
  authReady: boolean;
  syncState: SyncState;
  setUser: (user: User | null) => void;
  setAuthReady: (ready: boolean) => void;
  setSyncState: (state: SyncState) => void;

  // Workspace
  notes: NoteMeta[];
  folders: FolderItem[];
  activeNoteId: string | null;
  pages: BoardPage[];
  activePageIndex: number;
  setNotesFromCloud: (notes: NoteMeta[]) => void;
  setFoldersFromCloud: (folders: FolderItem[]) => void;
  loadWorkspace: (ownerId: string) => Promise<void>;

  // Note & Folder CRUD
  createNote: (opts: {
    title?: string;
    background: PageBackground;
    canvasMode?: CanvasMode;
    folderId?: string | null;
    importedPdf?: ImportedPdfPage[];
  }) => Promise<NoteMeta>;
  openNote: (noteId: string) => Promise<void>;
  closeNote: () => void;
  renameNote: (noteId: string, title: string) => Promise<void>;
  updateNoteMeta: (noteId: string, patch: Partial<NoteMeta>) => Promise<void>;
  togglePinNote: (noteId: string) => Promise<void>;
  trashNote: (noteId: string) => Promise<void>;
  restoreNote: (noteId: string) => Promise<void>;
  deleteNoteForever: (noteId: string) => Promise<void>;
  duplicateNote: (noteId: string) => Promise<void>;
  importBackupNote: (note: NoteMeta, pages: BoardPage[]) => Promise<void>;
  createFolder: (name: string, color: string) => Promise<FolderItem>;
  deleteFolder: (folderId: string) => Promise<void>;

  // Tool & Canvas State
  activeTool: ToolType;
  penStyle: PenStyle;
  penColor: string;
  penSize: number;
  penPresets: PenPreset[];
  activePresetId: string;
  shapeAssist: boolean;
  shapeAssistHoldMode: boolean;
  strokeSmoothing: boolean;
  highlighterColor: string;
  highlighterSize: number;
  highlighterPdfSnap: boolean;
  laserColor: string;
  eraserMode: EraserMode;
  eraserSize: number;
  shapeKind: ShapeKind;
  shapeFillColor: string;
  shapeTableRows: number;
  shapeTableCols: number;
  textFontFamily: string;
  textFontSize: number;
  stickyColor: string;
  selectedIds: string[];
  zoom: number;
  panX: number;
  panY: number;
  fitMode: 'page' | 'width';
  splitScreen: boolean;
  splitScratchElements: BoardElement[];

  setActiveTool: (tool: ToolType) => void;
  setPenStyle: (style: PenStyle) => void;
  setPenColor: (color: string) => void;
  setPenSize: (size: number) => void;
  selectPenPreset: (presetId: string) => void;
  updateCurrentPreset: (patch: Partial<PenPreset>) => void;
  setShapeAssist: (v: boolean) => void;
  setShapeAssistHoldMode: (v: boolean) => void;
  setStrokeSmoothing: (v: boolean) => void;
  setHighlighterColor: (c: string) => void;
  setHighlighterSize: (s: number) => void;
  setHighlighterPdfSnap: (v: boolean) => void;
  setLaserColor: (c: string) => void;
  setEraserMode: (m: EraserMode) => void;
  setEraserSize: (s: number) => void;
  setShapeKind: (k: ShapeKind) => void;
  setShapeFillColor: (c: string) => void;
  setShapeTableDims: (rows: number, cols: number) => void;
  setTextFontFamily: (f: string) => void;
  setTextFontSize: (s: number) => void;
  setStickyColor: (c: string) => void;
  setSelectedIds: (ids: string[]) => void;
  setViewport: (zoom: number, panX: number, panY: number) => void;
  setFitMode: (mode: 'page' | 'width') => void;
  toggleSplitScreen: () => void;
  setSplitScratchElements: (els: BoardElement[]) => void;

  // Page & Element Mutations + Undo/Redo
  history: Record<string, HistoryState>;
  commitPageElements: (elements: BoardElement[], pushHistory?: boolean) => void;
  addElement: (el: BoardElement) => void;
  updateElements: (updater: (els: BoardElement[]) => BoardElement[], pushHistory?: boolean) => void;
  deleteSelected: () => void;
  duplicateSelected: () => void;
  bringSelectedToFront: () => void;
  sendSelectedToBack: () => void;
  toggleLockSelected: () => void;
  groupSelected: () => void;
  ungroupSelected: () => void;
  flipSelected: (axis: 'x' | 'y') => void;
  alignSelected: (alignment: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom') => void;
  clearActivePage: () => void;
  undo: () => void;
  redo: () => void;

  // Multi-page operations
  setActivePageIndex: (index: number) => void;
  addPage: (bg?: PageBackground, insertAt?: number) => Promise<void>;
  duplicatePage: (index: number) => Promise<void>;
  deletePage: (index: number) => Promise<void>;
  reorderPages: (fromIdx: number, toIdx: number) => Promise<void>;
  setPageBackground: (bg: PageBackground) => Promise<void>;
  setNoteCanvasMode: (mode: CanvasMode) => Promise<void>;
  appendPdfPagesToActiveNote: (imported: ImportedPdfPage[]) => Promise<void>;

  // Live Sharing
  toggleLiveShare: (active: boolean) => Promise<string | null>;

  // Virtual Geometry & Classroom Utilities
  geometry: GeometryToolState;
  classroom: ClassroomToolsState;
  updateGeometry: <K extends keyof GeometryToolState>(
    key: K,
    patch: Partial<GeometryToolState[K]>
  ) => void;
  updateClassroom: (patch: Partial<ClassroomToolsState>) => void;

  // Modals & UI
  tourOpen: boolean;
  tourStep: number;
  shortcutsOpen: boolean;
  allPagesOpen: boolean;
  equationModalOpen: boolean;
  graphModalOpen: boolean;
  shareModalOpen: boolean;
  tickerHidden: boolean;
  setTourOpen: (open: boolean, step?: number) => void;
  setTourStep: (step: number) => void;
  setShortcutsOpen: (open: boolean) => void;
  setAllPagesOpen: (open: boolean) => void;
  setEquationModalOpen: (open: boolean) => void;
  setGraphModalOpen: (open: boolean) => void;
  setShareModalOpen: (open: boolean) => void;
  hideTicker: () => void;
}

let cloudSyncTimer: ReturnType<typeof setTimeout> | null = null;

function schedulePageAndNotePersist(get: () => BoardStore, page: BoardPage) {
  const { activeNoteId, notes, user, setSyncState, pages, activePageIndex } = get();
  const now = Date.now();
  const updatedPage = { ...page, updatedAt: now };
  void saveLocalPage(updatedPage);

  const note = notes.find((n) => n.id === activeNoteId);
  if (note) {
    const thumb = activePageIndex === 0 ? generatePageThumbnail(updatedPage) : note.thumbnail;
    const updatedNote: NoteMeta = {
      ...note,
      pageCount: pages.length,
      activePageIndex,
      thumbnail: thumb || note.thumbnail,
      updatedAt: now,
    };
    void saveLocalNote(updatedNote);
    if (user) {
      setSyncState('syncing');
      if (cloudSyncTimer) clearTimeout(cloudSyncTimer);
      cloudSyncTimer = setTimeout(async () => {
        try {
          await syncPageToCloud(updatedPage);
          await syncNoteToCloud(updatedNote);
          if (updatedNote.isShared && updatedNote.shareId) {
            await publishLiveShare(
              updatedNote.shareId,
              updatedNote,
              get().pages,
              get().activePageIndex,
              true
            );
          }
          get().setSyncState('synced');
        } catch {
          get().setSyncState('error');
        }
      }, 900);
    } else {
      setSyncState('local');
    }
  }
}

export const useBoardStore = create<BoardStore>((set, get) => ({
  user: null,
  authReady: false,
  syncState: 'local',
  setUser: (user) => set({ user }),
  setAuthReady: (authReady) => set({ authReady }),
  setSyncState: (syncState) => set({ syncState }),

  notes: [],
  folders: [],
  activeNoteId: null,
  pages: [],
  activePageIndex: 0,

  setNotesFromCloud: (cloudNotes) => {
    set({ notes: cloudNotes, syncState: 'synced' });
    for (const n of cloudNotes) void saveLocalNote(n);
  },

  setFoldersFromCloud: (cloudFolders) => {
    set({ folders: cloudFolders });
    for (const f of cloudFolders) void saveLocalFolder(f);
  },

  loadWorkspace: async (ownerId) => {
    await purgeExpiredTrash(ownerId);
    const { notes, folders } = await loadLocalWorkspace(ownerId);
    set({ notes, folders });
  },

  createNote: async ({ title, background, canvasMode = 'slides', folderId = null, importedPdf }) => {
    const { user } = get();
    const ownerId = user?.uid || 'guest';
    const noteId = makeId('note');
    const now = Date.now();
    const pages: BoardPage[] =
      importedPdf && importedPdf.length > 0
        ? importedPdf.map((p, idx) => ({
            id: makeId('pg'),
            noteId,
            order: idx,
            background: 'white',
            width: p.width,
            height: p.height,
            elements: [],
            pdfBgDataUrl: p.dataUrl,
            pdfTextBoxes: p.textBoxes,
            updatedAt: now,
          }))
        : [
            {
              id: makeId('pg'),
              noteId,
              order: 0,
              background,
              width: 1600,
              height: canvasMode === 'infinite' ? 3200 : 900,
              elements: [],
              updatedAt: now,
            },
          ];

    const defaultTitle =
      title ||
      (importedPdf
        ? 'PDF Lecture Note'
        : canvasMode === 'infinite'
        ? 'Infinite Derivation Board'
        : background === 'white'
        ? 'Whiteboard Session'
        : 'Untitled Smartboard');

    const thumb = generatePageThumbnail(pages[0]);
    const note: NoteMeta = {
      id: noteId,
      ownerId,
      title: defaultTitle,
      folderId,
      tags: [],
      pinned: false,
      trashed: false,
      trashedAt: null,
      canvasMode,
      defaultBg: background,
      pageCount: pages.length,
      activePageIndex: 0,
      thumbnail: thumb,
      isShared: false,
      createdAt: now,
      updatedAt: now,
    };

    await saveLocalNote(note);
    await saveLocalPagesBulk(pages);

    const isLight = background === 'white' || background === 'grid' || background === 'lined' || Boolean(importedPdf);
    set((s) => ({
      notes: [note, ...s.notes],
      activeNoteId: noteId,
      pages,
      activePageIndex: 0,
      selectedIds: [],
      history: {},
      penColor: isLight ? '#111410' : '#f3f6f0',
    }));

    if (user) {
      set({ syncState: 'syncing' });
      void (async () => {
        try {
          await syncNoteToCloud(note);
          for (const p of pages) await syncPageToCloud(p);
          set({ syncState: 'synced' });
        } catch {
          set({ syncState: 'error' });
        }
      })();
    }

    return note;
  },

  openNote: async (noteId) => {
    const { notes, user } = get();
    const note = notes.find((n) => n.id === noteId);
    let pages = await loadLocalPages(noteId);
    if (pages.length === 0 && user) {
      pages = await fetchCloudPagesForNote(noteId);
      if (pages.length > 0) await saveLocalPagesBulk(pages);
    }
    if (pages.length === 0) {
      const fallbackBg = note?.defaultBg || 'black';
      const fallback: BoardPage = {
        id: makeId('pg'),
        noteId,
        order: 0,
        background: fallbackBg,
        width: 1600,
        height: note?.canvasMode === 'infinite' ? 3200 : 900,
        elements: [],
        updatedAt: Date.now(),
      };
      pages = [fallback];
      await saveLocalPage(fallback);
    }
    const pageIdx = Math.min(note?.activePageIndex || 0, pages.length - 1);
    const activeBg = pages[pageIdx]?.background || 'black';
    const isLight = activeBg === 'white' || activeBg === 'grid' || activeBg === 'lined' || Boolean(pages[pageIdx]?.pdfBgDataUrl);

    set({
      activeNoteId: noteId,
      pages,
      activePageIndex: pageIdx,
      selectedIds: [],
      history: {},
      penColor: isLight ? '#111410' : '#f3f6f0',
      splitScreen: false,
    });
  },

  closeNote: () => set({ activeNoteId: null, selectedIds: [], splitScreen: false }),

  renameNote: async (noteId, title) => {
    await get().updateNoteMeta(noteId, { title: title.trim() || 'Untitled Note' });
  },

  updateNoteMeta: async (noteId, patch) => {
    const now = Date.now();
    let updated: NoteMeta | null = null;
    set((s) => ({
      notes: s.notes.map((n) => {
        if (n.id !== noteId) return n;
        updated = { ...n, ...patch, updatedAt: now };
        return updated;
      }),
    }));
    if (updated) {
      await saveLocalNote(updated);
      if (get().user) {
        set({ syncState: 'syncing' });
        try {
          await syncNoteToCloud(updated);
          set({ syncState: 'synced' });
        } catch {
          set({ syncState: 'error' });
        }
      }
    }
  },

  togglePinNote: async (noteId) => {
    const note = get().notes.find((n) => n.id === noteId);
    if (note) await get().updateNoteMeta(noteId, { pinned: !note.pinned });
  },

  trashNote: async (noteId) => {
    await get().updateNoteMeta(noteId, { trashed: true, trashedAt: Date.now(), pinned: false });
    if (get().activeNoteId === noteId) set({ activeNoteId: null });
  },

  restoreNote: async (noteId) => {
    await get().updateNoteMeta(noteId, { trashed: false, trashedAt: null });
  },

  deleteNoteForever: async (noteId) => {
    await deleteLocalNotePermanently(noteId);
    set((s) => ({
      notes: s.notes.filter((n) => n.id !== noteId),
      activeNoteId: s.activeNoteId === noteId ? null : s.activeNoteId,
    }));
    if (get().user) {
      try {
        await deleteCloudNote(noteId);
      } catch {
        // ignore if already absent
      }
    }
  },

  duplicateNote: async (noteId) => {
    const orig = get().notes.find((n) => n.id === noteId);
    if (!orig) return;
    const origPages = await loadLocalPages(noteId);
    const newId = makeId('note');
    const now = Date.now();
    const copiedNote: NoteMeta = {
      ...orig,
      id: newId,
      title: `${orig.title} (Copy)`,
      pinned: false,
      isShared: false,
      shareId: undefined,
      createdAt: now,
      updatedAt: now,
    };
    const copiedPages: BoardPage[] = origPages.map((p) => ({
      ...p,
      id: makeId('pg'),
      noteId: newId,
      updatedAt: now,
    }));
    await saveLocalNote(copiedNote);
    await saveLocalPagesBulk(copiedPages);
    set((s) => ({ notes: [copiedNote, ...s.notes] }));
    if (get().user) {
      void syncNoteToCloud(copiedNote);
      for (const p of copiedPages) void syncPageToCloud(p);
    }
  },

  importBackupNote: async (note, pages) => {
    const ownerId = get().user?.uid || 'guest';
    const newId = makeId('note');
    const now = Date.now();
    const importedPages = pages.map((p, idx) => ({
      ...p,
      id: makeId('pg'),
      noteId: newId,
      order: idx,
      updatedAt: now,
    }));
    const importedNote: NoteMeta = {
      ...note,
      id: newId,
      ownerId,
      trashed: false,
      trashedAt: null,
      isShared: false,
      shareId: undefined,
      pageCount: importedPages.length,
      createdAt: now,
      updatedAt: now,
    };
    await saveLocalNote(importedNote);
    await saveLocalPagesBulk(importedPages);
    set((s) => ({ notes: [importedNote, ...s.notes] }));
    if (get().user) {
      void syncNoteToCloud(importedNote);
      for (const p of importedPages) void syncPageToCloud(p);
    }
  },

  createFolder: async (name, color) => {
    const ownerId = get().user?.uid || 'guest';
    const now = Date.now();
    const folder: FolderItem = {
      id: makeId('fld'),
      ownerId,
      name: name.trim().slice(0, 80) || 'New Subject',
      color,
      createdAt: now,
      updatedAt: now,
    };
    await saveLocalFolder(folder);
    set((s) => ({ folders: [...s.folders, folder] }));
    if (get().user) void syncFolderToCloud(folder);
    return folder;
  },

  deleteFolder: async (folderId) => {
    await deleteLocalFolder(folderId);
    const affected = get().notes.filter((n) => n.folderId === folderId);
    for (const n of affected) {
      await get().updateNoteMeta(n.id, { folderId: null });
    }
    set((s) => ({ folders: s.folders.filter((f) => f.id !== folderId) }));
    if (get().user) void deleteCloudFolder(folderId);
  },

  // Tool Defaults
  activeTool: 'pen',
  penStyle: 'pen',
  penColor: '#f3f6f0',
  penSize: 3.5,
  penPresets: DEFAULT_PEN_PRESETS,
  activePresetId: 'preset-1',
  shapeAssist: true,
  shapeAssistHoldMode: true,
  strokeSmoothing: true,
  highlighterColor: '#facc15',
  highlighterSize: 26,
  highlighterPdfSnap: true,
  laserColor: '#ff3b30',
  eraserMode: 'partial',
  eraserSize: 28,
  shapeKind: 'rect',
  shapeFillColor: 'transparent',
  shapeTableRows: 3,
  shapeTableCols: 3,
  textFontFamily: 'Inter, Hind Siliguri, sans-serif',
  textFontSize: 24,
  stickyColor: '#fef08a',
  selectedIds: [],
  zoom: 1,
  panX: 0,
  panY: 0,
  fitMode: 'page',
  splitScreen: false,
  splitScratchElements: [],

  setActiveTool: (activeTool) => set({ activeTool }),
  setPenStyle: (penStyle) => set({ penStyle }),
  setPenColor: (penColor) => set({ penColor }),
  setPenSize: (penSize) => set({ penSize }),
  selectPenPreset: (presetId) => {
    const preset = get().penPresets.find((p) => p.id === presetId);
    if (!preset) return;
    set({
      activePresetId: presetId,
      activeTool: 'pen',
      penColor: preset.color,
      penSize: preset.strokeWidth,
      penStyle: preset.penStyle,
    });
  },
  updateCurrentPreset: (patch) =>
    set((s) => ({
      penPresets: s.penPresets.map((p) =>
        p.id === s.activePresetId ? { ...p, ...patch } : p
      ),
    })),
  setShapeAssist: (shapeAssist) => set({ shapeAssist }),
  setShapeAssistHoldMode: (shapeAssistHoldMode) => set({ shapeAssistHoldMode }),
  setStrokeSmoothing: (strokeSmoothing) => set({ strokeSmoothing }),
  setHighlighterColor: (highlighterColor) => set({ highlighterColor }),
  setHighlighterSize: (highlighterSize) => set({ highlighterSize }),
  setHighlighterPdfSnap: (highlighterPdfSnap) => set({ highlighterPdfSnap }),
  setLaserColor: (laserColor) => set({ laserColor }),
  setEraserMode: (eraserMode) => set({ eraserMode }),
  setEraserSize: (eraserSize) => set({ eraserSize }),
  setShapeKind: (shapeKind) => set({ shapeKind }),
  setShapeFillColor: (shapeFillColor) => set({ shapeFillColor }),
  setShapeTableDims: (shapeTableRows, shapeTableCols) => set({ shapeTableRows, shapeTableCols }),
  setTextFontFamily: (textFontFamily) => set({ textFontFamily }),
  setTextFontSize: (textFontSize) => set({ textFontSize }),
  setStickyColor: (stickyColor) => set({ stickyColor }),
  setSelectedIds: (selectedIds) => set({ selectedIds }),
  setViewport: (zoom, panX, panY) => set({ zoom, panX, panY }),
  setFitMode: (fitMode) => set({ fitMode }),
  toggleSplitScreen: () => set((s) => ({ splitScreen: !s.splitScreen })),
  setSplitScratchElements: (splitScratchElements) => set({ splitScratchElements }),

  history: {},

  commitPageElements: (elements, pushHistory = true) => {
    const { pages, activePageIndex, history } = get();
    const page = pages[activePageIndex];
    if (!page) return;
    const prevElements = page.elements;
    const nextPages = pages.map((p, i) =>
      i === activePageIndex ? { ...p, elements, updatedAt: Date.now() } : p
    );
    const nextHistory = { ...history };
    if (pushHistory) {
      const h = nextHistory[page.id] || { past: [], future: [] };
      nextHistory[page.id] = {
        past: [...h.past.slice(-60), prevElements],
        future: [],
      };
    }
    set({ pages: nextPages, history: nextHistory });
    schedulePageAndNotePersist(get, nextPages[activePageIndex]);
  },

  addElement: (el) => {
    const { pages, activePageIndex } = get();
    const page = pages[activePageIndex];
    if (!page) return;
    get().commitPageElements([...page.elements, el], true);
  },

  updateElements: (updater, pushHistory = true) => {
    const { pages, activePageIndex } = get();
    const page = pages[activePageIndex];
    if (!page) return;
    get().commitPageElements(updater(page.elements), pushHistory);
  },

  deleteSelected: () => {
    const { selectedIds } = get();
    if (selectedIds.length === 0) return;
    const setIds = new Set(selectedIds);
    get().updateElements((els) => els.filter((e) => !setIds.has(e.id) || e.locked));
    set({ selectedIds: [] });
  },

  duplicateSelected: () => {
    const { pages, activePageIndex, selectedIds } = get();
    const page = pages[activePageIndex];
    if (!page || selectedIds.length === 0) return;
    const setIds = new Set(selectedIds);
    const newIds: string[] = [];
    const clones: BoardElement[] = [];
    for (const el of page.elements) {
      if (!setIds.has(el.id)) continue;
      const nid = makeId('el');
      newIds.push(nid);
      if (el.type === 'stroke' || el.type === 'highlighter' || el.type === 'eraser-mask') {
        clones.push({
          ...el,
          id: nid,
          x: el.x + 24,
          y: el.y + 24,
          locked: false,
          points: el.points.map((p) => ({ ...p, x: p.x + 24, y: p.y + 24 })),
        });
      } else {
        clones.push({ ...el, id: nid, x: el.x + 24, y: el.y + 24, locked: false });
      }
    }
    get().commitPageElements([...page.elements, ...clones], true);
    set({ selectedIds: newIds });
  },

  bringSelectedToFront: () => {
    const { selectedIds } = get();
    if (selectedIds.length === 0) return;
    const setIds = new Set(selectedIds);
    get().updateElements((els) => [
      ...els.filter((e) => !setIds.has(e.id)),
      ...els.filter((e) => setIds.has(e.id)),
    ]);
  },

  sendSelectedToBack: () => {
    const { selectedIds } = get();
    if (selectedIds.length === 0) return;
    const setIds = new Set(selectedIds);
    get().updateElements((els) => [
      ...els.filter((e) => setIds.has(e.id)),
      ...els.filter((e) => !setIds.has(e.id)),
    ]);
  },

  toggleLockSelected: () => {
    const { selectedIds } = get();
    if (selectedIds.length === 0) return;
    const setIds = new Set(selectedIds);
    get().updateElements((els) => {
      const anyUnlocked = els.some((e) => setIds.has(e.id) && !e.locked);
      return els.map((e) => (setIds.has(e.id) ? { ...e, locked: anyUnlocked } : e));
    });
  },

  groupSelected: () => {
    const { selectedIds } = get();
    if (selectedIds.length < 2) return;
    const gid = makeId('grp');
    const setIds = new Set(selectedIds);
    get().updateElements((els) =>
      els.map((e) => (setIds.has(e.id) ? { ...e, groupId: gid } : e))
    );
  },

  ungroupSelected: () => {
    const { selectedIds } = get();
    if (selectedIds.length === 0) return;
    const setIds = new Set(selectedIds);
    get().updateElements((els) =>
      els.map((e) => (setIds.has(e.id) ? { ...e, groupId: undefined } : e))
    );
  },

  flipSelected: (axis) => {
    const { selectedIds } = get();
    if (selectedIds.length === 0) return;
    const setIds = new Set(selectedIds);
    get().updateElements((els) =>
      els.map((e) => {
        if (!setIds.has(e.id) || e.locked) return e;
        return axis === 'x' ? { ...e, flipX: !e.flipX } : { ...e, flipY: !e.flipY };
      })
    );
  },

  alignSelected: (alignment) => {
    const { pages, activePageIndex, selectedIds } = get();
    const page = pages[activePageIndex];
    if (!page || selectedIds.length < 2) return;
    const setIds = new Set(selectedIds);
    const targets = page.elements.filter((e) => setIds.has(e.id) && !e.locked);
    if (targets.length < 2) return;

    const minX = Math.min(...targets.map((e) => e.x));
    const maxX = Math.max(...targets.map((e) => e.x + e.width));
    const minY = Math.min(...targets.map((e) => e.y));
    const maxY = Math.max(...targets.map((e) => e.y + e.height));
    const midX = (minX + maxX) / 2;
    const midY = (minY + maxY) / 2;

    get().updateElements((els) =>
      els.map((e) => {
        if (!setIds.has(e.id) || e.locked) return e;
        let dx = 0;
        let dy = 0;
        if (alignment === 'left') dx = minX - e.x;
        if (alignment === 'center') dx = midX - (e.x + e.width / 2);
        if (alignment === 'right') dx = maxX - (e.x + e.width);
        if (alignment === 'top') dy = minY - e.y;
        if (alignment === 'middle') dy = midY - (e.y + e.height / 2);
        if (alignment === 'bottom') dy = maxY - (e.y + e.height);
        if (e.type === 'stroke' || e.type === 'highlighter' || e.type === 'eraser-mask') {
          return {
            ...e,
            x: e.x + dx,
            y: e.y + dy,
            points: e.points.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy })),
          };
        }
        return { ...e, x: e.x + dx, y: e.y + dy };
      })
    );
  },

  clearActivePage: () => {
    get().commitPageElements([], true);
    set({ selectedIds: [] });
  },

  undo: () => {
    const { pages, activePageIndex, history } = get();
    const page = pages[activePageIndex];
    if (!page) return;
    const h = history[page.id];
    if (!h || h.past.length === 0) return;
    const previous = h.past[h.past.length - 1];
    const nextPages = pages.map((p, i) =>
      i === activePageIndex ? { ...p, elements: previous, updatedAt: Date.now() } : p
    );
    set({
      pages: nextPages,
      selectedIds: [],
      history: {
        ...history,
        [page.id]: {
          past: h.past.slice(0, -1),
          future: [page.elements, ...h.future],
        },
      },
    });
    schedulePageAndNotePersist(get, nextPages[activePageIndex]);
  },

  redo: () => {
    const { pages, activePageIndex, history } = get();
    const page = pages[activePageIndex];
    if (!page) return;
    const h = history[page.id];
    if (!h || h.future.length === 0) return;
    const next = h.future[0];
    const nextPages = pages.map((p, i) =>
      i === activePageIndex ? { ...p, elements: next, updatedAt: Date.now() } : p
    );
    set({
      pages: nextPages,
      selectedIds: [],
      history: {
        ...history,
        [page.id]: {
          past: [...h.past, page.elements],
          future: h.future.slice(1),
        },
      },
    });
    schedulePageAndNotePersist(get, nextPages[activePageIndex]);
  },

  setActivePageIndex: (index) => {
    const { pages, activeNoteId, notes, user } = get();
    const clamped = Math.max(0, Math.min(pages.length - 1, index));
    set({ activePageIndex: clamped, selectedIds: [] });
    const note = notes.find((n) => n.id === activeNoteId);
    if (note && note.isShared && note.shareId && user) {
      void publishLiveShare(note.shareId, note, pages, clamped, true);
    }
  },

  addPage: async (bg, insertAt) => {
    const { activeNoteId, pages, notes, user } = get();
    if (!activeNoteId) return;
    const note = notes.find((n) => n.id === activeNoteId);
    const chosenBg = bg || note?.defaultBg || pages[pages.length - 1]?.background || 'black';
    const newPage: BoardPage = {
      id: makeId('pg'),
      noteId: activeNoteId,
      order: pages.length,
      background: chosenBg,
      width: 1600,
      height: note?.canvasMode === 'infinite' ? 3200 : 900,
      elements: [],
      updatedAt: Date.now(),
    };
    const idx = insertAt !== undefined ? insertAt : pages.length;
    const nextPages = [...pages.slice(0, idx), newPage, ...pages.slice(idx)].map((p, i) => ({
      ...p,
      order: i,
    }));
    await saveLocalPagesBulk(nextPages);
    set({ pages: nextPages, activePageIndex: idx, selectedIds: [] });
    await get().updateNoteMeta(activeNoteId, { pageCount: nextPages.length, defaultBg: chosenBg });
    if (user) {
      for (const p of nextPages) void syncPageToCloud(p);
    }
  },

  duplicatePage: async (index) => {
    const { activeNoteId, pages, user } = get();
    if (!activeNoteId || !pages[index]) return;
    const src = pages[index];
    const copy: BoardPage = {
      ...src,
      id: makeId('pg'),
      elements: JSON.parse(JSON.stringify(src.elements)),
      updatedAt: Date.now(),
    };
    const nextPages = [...pages.slice(0, index + 1), copy, ...pages.slice(index + 1)].map(
      (p, i) => ({ ...p, order: i })
    );
    await saveLocalPagesBulk(nextPages);
    set({ pages: nextPages, activePageIndex: index + 1, selectedIds: [] });
    await get().updateNoteMeta(activeNoteId, { pageCount: nextPages.length });
    if (user) {
      for (const p of nextPages) void syncPageToCloud(p);
    }
  },

  deletePage: async (index) => {
    const { activeNoteId, pages, activePageIndex, user } = get();
    if (!activeNoteId || pages.length <= 1 || !pages[index]) return;
    const removed = pages[index];
    const nextPages = pages
      .filter((_, i) => i !== index)
      .map((p, i) => ({ ...p, order: i }));
    await deleteLocalPage(removed.id);
    await saveLocalPagesBulk(nextPages);
    const nextIdx = Math.min(activePageIndex, nextPages.length - 1);
    set({ pages: nextPages, activePageIndex: nextIdx, selectedIds: [] });
    await get().updateNoteMeta(activeNoteId, { pageCount: nextPages.length });
    if (user) {
      void deleteCloudPage(activeNoteId, removed.id);
      for (const p of nextPages) void syncPageToCloud(p);
    }
  },

  reorderPages: async (fromIdx, toIdx) => {
    const { pages, activeNoteId, user } = get();
    if (fromIdx === toIdx || !pages[fromIdx] || !pages[toIdx]) return;
    const next = [...pages];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    const reindexed = next.map((p, i) => ({ ...p, order: i }));
    await saveLocalPagesBulk(reindexed);
    set({ pages: reindexed, activePageIndex: toIdx });
    if (user && activeNoteId) {
      for (const p of reindexed) void syncPageToCloud(p);
    }
  },

  setPageBackground: async (bg) => {
    const { pages, activePageIndex, activeNoteId } = get();
    const page = pages[activePageIndex];
    if (!page || !activeNoteId) return;
    const updated = { ...page, background: bg, updatedAt: Date.now() };
    const nextPages = pages.map((p, i) => (i === activePageIndex ? updated : p));
    set({ pages: nextPages });
    schedulePageAndNotePersist(get, updated);
    await get().updateNoteMeta(activeNoteId, { defaultBg: bg });
  },

  setNoteCanvasMode: async (mode) => {
    const { activeNoteId, pages, activePageIndex } = get();
    if (!activeNoteId) return;
    const targetH = mode === 'infinite' ? 3200 : 900;
    const nextPages = pages.map((p) =>
      p.pdfBgDataUrl ? p : { ...p, height: targetH, updatedAt: Date.now() }
    );
    await saveLocalPagesBulk(nextPages);
    set({ pages: nextPages });
    await get().updateNoteMeta(activeNoteId, { canvasMode: mode });
    if (nextPages[activePageIndex]) {
      schedulePageAndNotePersist(get, nextPages[activePageIndex]);
    }
  },

  appendPdfPagesToActiveNote: async (imported) => {
    const { activeNoteId, pages, user } = get();
    if (!activeNoteId || imported.length === 0) return;
    const now = Date.now();
    const added: BoardPage[] = imported.map((p, idx) => ({
      id: makeId('pg'),
      noteId: activeNoteId,
      order: pages.length + idx,
      background: 'white',
      width: p.width,
      height: p.height,
      elements: [],
      pdfBgDataUrl: p.dataUrl,
      pdfTextBoxes: p.textBoxes,
      updatedAt: now,
    }));
    const nextPages = [...pages, ...added];
    await saveLocalPagesBulk(nextPages);
    set({ pages: nextPages, activePageIndex: pages.length });
    await get().updateNoteMeta(activeNoteId, { pageCount: nextPages.length });
    if (user) {
      for (const p of added) void syncPageToCloud(p);
    }
  },

  toggleLiveShare: async (active) => {
    const { activeNoteId, notes, pages, activePageIndex, user } = get();
    if (!activeNoteId || !user) return null;
    const note = notes.find((n) => n.id === activeNoteId);
    if (!note) return null;
    const shareId = note.shareId || makeId('live');
    await publishLiveShare(shareId, note, pages, activePageIndex, active);
    await get().updateNoteMeta(activeNoteId, { shareId, isShared: active });
    return shareId;
  },

  // Virtual Geometry Tools
  geometry: {
    ruler: { active: false, x: 420, y: 380, rotation: 0, length: 560 },
    protractor: { active: false, x: 760, y: 460, rotation: 0, radius: 170 },
    compass: { active: false, x: 780, y: 420, radius: 140, angle: 0 },
    setSquare: { active: false, x: 520, y: 340, rotation: 0, size: 280 },
  },
  classroom: {
    curtain: { active: false, side: 'top', ratio: 0.45 },
    spotlight: { active: false, x: 640, y: 360, radius: 160, shape: 'circle' },
    timerOpen: false,
    calculatorOpen: false,
  },

  updateGeometry: (key, patch) =>
    set((s) => ({
      geometry: {
        ...s.geometry,
        [key]: { ...s.geometry[key], ...patch },
      },
    })),

  updateClassroom: (patch) =>
    set((s) => ({
      classroom: { ...s.classroom, ...patch },
    })),

  tourOpen: false,
  tourStep: 0,
  shortcutsOpen: false,
  allPagesOpen: false,
  equationModalOpen: false,
  graphModalOpen: false,
  shareModalOpen: false,
  tickerHidden: false,
  setTourOpen: (tourOpen, step) =>
    set((s) => ({ tourOpen, tourStep: step !== undefined ? step : s.tourStep })),
  setTourStep: (tourStep) => set({ tourStep }),
  setShortcutsOpen: (shortcutsOpen) => set({ shortcutsOpen }),
  setAllPagesOpen: (allPagesOpen) => set({ allPagesOpen }),
  setEquationModalOpen: (equationModalOpen) => set({ equationModalOpen }),
  setGraphModalOpen: (graphModalOpen) => set({ graphModalOpen }),
  setShareModalOpen: (shareModalOpen) => set({ shareModalOpen }),
  hideTicker: () => set({ tickerHidden: true }),
}));
