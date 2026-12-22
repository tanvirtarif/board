import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import type { BoardPage, FolderItem, NoteMeta } from '../types/board';
import { localDb } from './db';

const MAX_ELEMENTS_JSON = 720000;

function safeStringifyPages(elements: unknown): string {
  const str = JSON.stringify(elements);
  if (str.length <= MAX_ELEMENTS_JSON) return str;
  // Strip large inline image payloads if a page exceeds Firestore's doc limit
  const trimmed = Array.isArray(elements)
    ? elements.map((el) => {
        if (el && typeof el === 'object' && 'type' in el && (el as { type: string }).type === 'image') {
          const src = (el as { src?: string }).src || '';
          if (src.length > 180000) {
            return { ...el, src: src.slice(0, 100) };
          }
        }
        return el;
      })
    : elements;
  return JSON.stringify(trimmed).slice(0, MAX_ELEMENTS_JSON);
}

export async function syncNoteToCloud(note: NoteMeta): Promise<void> {
  const user = auth.currentUser;
  if (!user || note.ownerId !== user.uid) return;
  const path = `notes/${note.id}`;
  try {
    const payload = {
      ownerId: user.uid,
      title: note.title.slice(0, 140),
      folderId: note.folderId || '',
      tags: (note.tags || []).slice(0, 15),
      pinned: Boolean(note.pinned),
      trashed: Boolean(note.trashed),
      trashedAt: note.trashedAt || 0,
      canvasMode: note.canvasMode,
      defaultBg: note.defaultBg,
      pageCount: note.pageCount,
      activePageIndex: note.activePageIndex || 0,
      thumbnail: (note.thumbnail || '').slice(0, 175000),
      shareId: note.shareId || '',
      isShared: Boolean(note.isShared),
      createdAt: note.createdAt,
      updatedAt: note.updatedAt,
    };
    await setDoc(doc(db, 'notes', note.id), payload, { merge: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function syncPageToCloud(page: BoardPage): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const pageDocId = `${page.noteId}__${page.id}`;
  const path = `notePages/${pageDocId}`;
  try {
    const payload = {
      ownerId: user.uid,
      noteId: page.noteId,
      pageId: page.id,
      order: page.order,
      background: page.background,
      width: page.width,
      height: page.height,
      elementsJson: safeStringifyPages(page.elements),
      updatedAt: page.updatedAt,
    };
    await setDoc(doc(db, 'notePages', pageDocId), payload, { merge: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteCloudPage(noteId: string, pageId: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const pageDocId = `${noteId}__${pageId}`;
  try {
    await deleteDoc(doc(db, 'notePages', pageDocId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `notePages/${pageDocId}`);
  }
}

export async function deleteCloudNote(noteId: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  try {
    await deleteDoc(doc(db, 'notes', noteId));
    const q = query(
      collection(db, 'notePages'),
      where('ownerId', '==', user.uid),
      where('noteId', '==', noteId)
    );
    const snap = await getDocs(q);
    await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `notes/${noteId}`);
  }
}

export async function syncFolderToCloud(folder: FolderItem): Promise<void> {
  const user = auth.currentUser;
  if (!user || folder.ownerId !== user.uid) return;
  try {
    await setDoc(
      doc(db, 'folders', folder.id),
      {
        ownerId: user.uid,
        name: folder.name.slice(0, 80),
        color: folder.color.slice(0, 24),
        createdAt: folder.createdAt,
        updatedAt: folder.updatedAt,
      },
      { merge: true }
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `folders/${folder.id}`);
  }
}

export async function deleteCloudFolder(folderId: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  try {
    await deleteDoc(doc(db, 'folders', folderId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `folders/${folderId}`);
  }
}

export async function fetchCloudPagesForNote(noteId: string): Promise<BoardPage[]> {
  const user = auth.currentUser;
  if (!user) return [];
  try {
    const q = query(
      collection(db, 'notePages'),
      where('ownerId', '==', user.uid),
      where('noteId', '==', noteId)
    );
    const snap = await getDocs(q);
    const pages: BoardPage[] = snap.docs.map((d) => {
      const data = d.data();
      let elements = [];
      try {
        elements = JSON.parse(data.elementsJson || '[]');
      } catch {
        elements = [];
      }
      return {
        id: data.pageId,
        noteId: data.noteId,
        order: data.order ?? 0,
        background: data.background || 'black',
        width: data.width || 1600,
        height: data.height || 900,
        elements,
        updatedAt: data.updatedAt || Date.now(),
      };
    });
    return pages.sort((a, b) => a.order - b.order);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'notePages');
  }
}

export function subscribeUserWorkspace(
  uid: string,
  onNotes: (notes: NoteMeta[]) => void,
  onFolders: (folders: FolderItem[]) => void
): Unsubscribe {
  const notesQ = query(collection(db, 'notes'), where('ownerId', '==', uid));
  const foldersQ = query(collection(db, 'folders'), where('ownerId', '==', uid));

  const unsubNotes = onSnapshot(
    notesQ,
    (snap) => {
      const list: NoteMeta[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: data.ownerId,
          title: data.title || 'Untitled Note',
          folderId: data.folderId || null,
          tags: Array.isArray(data.tags) ? data.tags : [],
          pinned: Boolean(data.pinned),
          trashed: Boolean(data.trashed),
          trashedAt: data.trashedAt ? Number(data.trashedAt) : null,
          canvasMode: data.canvasMode === 'infinite' ? 'infinite' : 'slides',
          defaultBg: data.defaultBg || 'black',
          pageCount: Number(data.pageCount) || 1,
          activePageIndex: Number(data.activePageIndex) || 0,
          thumbnail: data.thumbnail || undefined,
          shareId: data.shareId || undefined,
          isShared: Boolean(data.isShared),
          createdAt: Number(data.createdAt) || Date.now(),
          updatedAt: Number(data.updatedAt) || Date.now(),
        };
      });
      list.sort((a, b) => b.updatedAt - a.updatedAt);
      onNotes(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'notes')
  );

  const unsubFolders = onSnapshot(
    foldersQ,
    (snap) => {
      const list: FolderItem[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: data.ownerId,
          name: data.name || 'Folder',
          color: data.color || '#c8ff2e',
          createdAt: Number(data.createdAt) || Date.now(),
          updatedAt: Number(data.updatedAt) || Date.now(),
        };
      });
      list.sort((a, b) => a.createdAt - b.createdAt);
      onFolders(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'folders')
  );

  return () => {
    unsubNotes();
    unsubFolders();
  };
}

export async function migrateGuestWorkspaceToCloud(uid: string): Promise<number> {
  const guestNotes = await localDb.notes.where('ownerId').equals('guest').toArray();
  const guestFolders = await localDb.folders.where('ownerId').equals('guest').toArray();

  for (const f of guestFolders) {
    const updated: FolderItem = { ...f, ownerId: uid, updatedAt: Date.now() };
    await localDb.folders.put(updated);
    await syncFolderToCloud(updated);
  }

  for (const n of guestNotes) {
    const updated: NoteMeta = { ...n, ownerId: uid, updatedAt: Date.now() };
    await localDb.notes.put(updated);
    await syncNoteToCloud(updated);
    const pages = await localDb.pages.where('noteId').equals(n.id).toArray();
    for (const p of pages) {
      await syncPageToCloud(p);
    }
  }
  return guestNotes.length;
}

export interface LiveShareDoc {
  ownerId: string;
  noteId: string;
  title: string;
  isActive: boolean;
  activePageIndex: number;
  canvasMode: string;
  pagesSnapshotJson: string;
  updatedAt: number;
}

export async function publishLiveShare(
  shareId: string,
  note: NoteMeta,
  pages: BoardPage[],
  activePageIndex: number,
  isActive = true
): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const compactPages = pages.map((p) => ({
    id: p.id,
    order: p.order,
    background: p.background,
    width: p.width,
    height: p.height,
    elements: p.elements,
  }));
  let snapshotStr = JSON.stringify(compactPages);
  if (snapshotStr.length > 820000) {
    // Keep active page full fidelity if total exceeds doc size
    const activeOnly = compactPages.map((p, idx) =>
      idx === activePageIndex ? p : { ...p, elements: p.elements.slice(0, 60) }
    );
    snapshotStr = JSON.stringify(activeOnly).slice(0, 820000);
  }

  const payload: LiveShareDoc = {
    ownerId: user.uid,
    noteId: note.id,
    title: note.title.slice(0, 140),
    isActive,
    activePageIndex,
    canvasMode: note.canvasMode,
    pagesSnapshotJson: snapshotStr,
    updatedAt: Date.now(),
  };

  try {
    await setDoc(doc(db, 'liveShares', shareId), payload, { merge: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `liveShares/${shareId}`);
  }
}

export function subscribeLiveShare(
  shareId: string,
  onUpdate: (data: LiveShareDoc | null) => void,
  onError: (msg: string) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'liveShares', shareId),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      onUpdate(snap.data() as LiveShareDoc);
    },
    (err) => {
      onError(err.message || 'Unable to load live board.');
    }
  );
}
