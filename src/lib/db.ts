import Dexie, { type Table } from 'dexie';
import type { BoardPage, FolderItem, NoteMeta } from '../types/board';

class NotationLocalDB extends Dexie {
  notes!: Table<NoteMeta, string>;
  pages!: Table<BoardPage, string>;
  folders!: Table<FolderItem, string>;

  constructor() {
    super('NotationPlusStudioDB');
    this.version(1).stores({
      notes: 'id, ownerId, folderId, trashed, pinned, updatedAt',
      pages: 'id, noteId, order, updatedAt',
      folders: 'id, ownerId, updatedAt',
    });
  }
}

export const localDb = new NotationLocalDB();

export async function loadLocalWorkspace(ownerId: string) {
  const [notes, folders] = await Promise.all([
    localDb.notes.where('ownerId').equals(ownerId).toArray(),
    localDb.folders.where('ownerId').equals(ownerId).toArray(),
  ]);
  return {
    notes: notes.sort((a, b) => b.updatedAt - a.updatedAt),
    folders: folders.sort((a, b) => a.createdAt - b.createdAt),
  };
}

export async function loadLocalPages(noteId: string): Promise<BoardPage[]> {
  const pages = await localDb.pages.where('noteId').equals(noteId).toArray();
  return pages.sort((a, b) => a.order - b.order);
}

export async function saveLocalNote(note: NoteMeta): Promise<void> {
  await localDb.notes.put(note);
}

export async function saveLocalPage(page: BoardPage): Promise<void> {
  await localDb.pages.put(page);
}

export async function saveLocalPagesBulk(pages: BoardPage[]): Promise<void> {
  await localDb.pages.bulkPut(pages);
}

export async function deleteLocalPage(pageId: string): Promise<void> {
  await localDb.pages.delete(pageId);
}

export async function deleteLocalNotePermanently(noteId: string): Promise<void> {
  await localDb.transaction('rw', localDb.notes, localDb.pages, async () => {
    await localDb.notes.delete(noteId);
    await localDb.pages.where('noteId').equals(noteId).delete();
  });
}

export async function saveLocalFolder(folder: FolderItem): Promise<void> {
  await localDb.folders.put(folder);
}

export async function deleteLocalFolder(folderId: string): Promise<void> {
  await localDb.folders.delete(folderId);
}

export async function purgeExpiredTrash(ownerId: string): Promise<void> {
  const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
  const cutoff = Date.now() - thirtyDaysMs;
  const notes = await localDb.notes.where('ownerId').equals(ownerId).toArray();
  for (const n of notes) {
    if (n.trashed && n.trashedAt && n.trashedAt < cutoff) {
      await deleteLocalNotePermanently(n.id);
    }
  }
}
