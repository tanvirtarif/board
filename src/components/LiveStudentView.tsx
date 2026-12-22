import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Radio } from 'lucide-react';
import { Logo } from './Logo';
import { ThemeToggleButton } from './ThemeToggle';
import { SmartboardCanvas } from './SmartboardCanvas';
import { subscribeLiveShare, type LiveShareDoc } from '../lib/cloudSync';
import { exportNoteAsPdf } from '../lib/pdfAndExport';
import type { BoardPage } from '../types/board';

export const LiveStudentView: React.FC<{ shareId: string }> = ({ shareId }) => {
  const [liveDoc, setLiveDoc] = useState<LiveShareDoc | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [followTeacher, setFollowTeacher] = useState(true);
  const [manualIndex, setManualIndex] = useState(0);

  useEffect(() => {
    const unsub = subscribeLiveShare(
      shareId,
      (data) => {
        setLiveDoc(data);
        setLoading(false);
        setError(null);
      },
      (msg) => {
        setError(msg);
        setLoading(false);
      }
    );
    return () => unsub();
  }, [shareId]);

  const pages: BoardPage[] = useMemo(() => {
    if (!liveDoc?.pagesSnapshotJson) return [];
    try {
      const parsed = JSON.parse(liveDoc.pagesSnapshotJson);
      return Array.isArray(parsed)
        ? parsed.map((p, idx) => ({
            id: p.id || `p_${idx}`,
            noteId: liveDoc.noteId,
            order: p.order ?? idx,
            background: p.background || 'black',
            width: p.width || 1600,
            height: p.height || 900,
            elements: Array.isArray(p.elements) ? p.elements : [],
            updatedAt: liveDoc.updatedAt,
          }))
        : [];
    } catch {
      return [];
    }
  }, [liveDoc]);

  const pageIdx = followTeacher
    ? Math.min(liveDoc?.activePageIndex || 0, Math.max(0, pages.length - 1))
    : Math.min(manualIndex, Math.max(0, pages.length - 1));
  const activePage = pages[pageIdx];

  if (loading) {
    return (
      <div className="h-screen w-screen studio-shell flex flex-col items-center justify-center gap-4">
        <Logo size="lg" />
        <p className="text-sm text-[var(--text-muted)]">Connecting to live classroom board...</p>
      </div>
    );
  }

  if (error || !liveDoc || !liveDoc.isActive || !activePage) {
    return (
      <div className="h-screen w-screen studio-shell flex flex-col items-center justify-center p-6 text-center gap-4">
        <Logo size="lg" />
        <h1 className="text-lg font-semibold">Live session unavailable</h1>
        <p className="text-sm text-[var(--text-muted)] max-w-md">
          {error || 'This live board broadcast has ended or the link is no longer active.'}
        </p>
        <a
          href="/"
          className="px-4 py-2 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold"
        >
          Open Notation+ Studio
        </a>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen flex flex-col bg-[var(--bg-canvas-well)]">
      <header className="h-14 px-4 flex items-center justify-between bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
        <div className="flex items-center gap-3 min-w-0">
          <Logo size="sm" showText={false} />
          <div className="min-w-0">
            <div className="text-sm font-semibold truncate text-[var(--text-primary)]">{liveDoc.title}</div>
            <div className="flex items-center gap-1.5 text-[11px] text-emerald-500 font-medium">
              <Radio className="w-3 h-3 animate-pulse" />
              <span>Live · Student View</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <label className="hidden sm:flex items-center gap-1.5 text-xs text-[var(--text-secondary)] cursor-pointer">
            <input
              type="checkbox"
              checked={followTeacher}
              onChange={(e) => {
                setFollowTeacher(e.target.checked);
                setManualIndex(liveDoc.activePageIndex || 0);
              }}
              className="accent-[var(--accent)]"
            />
            Follow teacher
          </label>
          <ThemeToggleButton />
          <button
            onClick={() =>
              void exportNoteAsPdf(
                {
                  id: liveDoc.noteId,
                  ownerId: liveDoc.ownerId,
                  title: liveDoc.title,
                  folderId: null,
                  tags: [],
                  pinned: false,
                  trashed: false,
                  trashedAt: null,
                  canvasMode: 'slides',
                  defaultBg: activePage.background,
                  pageCount: pages.length,
                  activePageIndex: pageIdx,
                  createdAt: liveDoc.updatedAt,
                  updatedAt: liveDoc.updatedAt,
                },
                pages
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5" />
            Download PDF
          </button>
        </div>
      </header>

      <div className="flex-1 relative overflow-hidden">
        <SmartboardCanvas page={activePage} readOnly />
      </div>

      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 px-2.5 py-1.5 rounded-xl studio-glass text-xs">
        <button
          disabled={pageIdx === 0}
          onClick={() => {
            setFollowTeacher(false);
            setManualIndex(Math.max(0, pageIdx - 1));
          }}
          className="p-1.5 rounded-lg hover:bg-[var(--bg-hover)] disabled:opacity-30"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <span className="font-medium px-1">
          Slide {pageIdx + 1} / {pages.length}
        </span>
        <button
          disabled={pageIdx >= pages.length - 1}
          onClick={() => {
            setFollowTeacher(false);
            setManualIndex(Math.min(pages.length - 1, pageIdx + 1));
          }}
          className="p-1.5 rounded-lg hover:bg-[var(--bg-hover)] disabled:opacity-30"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
