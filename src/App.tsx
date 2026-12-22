import React, { useEffect } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from './lib/firebase';
import { migrateGuestWorkspaceToCloud, subscribeUserWorkspace } from './lib/cloudSync';
import { useBoardStore } from './store/boardStore';
import { Dashboard } from './components/Dashboard';
import { SmartboardEditor } from './components/SmartboardEditor';
import { OnboardingTourModal } from './components/OnboardingTourModal';
import { ShortcutsModal } from './components/ShortcutsModal';
import { LiveStudentView } from './components/LiveStudentView';

export const App: React.FC = () => {
  const {
    activeNoteId,
    setUser,
    setAuthReady,
    setSyncState,
    loadWorkspace,
    setNotesFromCloud,
    setFoldersFromCloud,
    setTourOpen,
  } = useBoardStore();

  // Check if visiting a read-only Live Student View route (/live/:shareId)
  const liveMatch = window.location.pathname.match(/^\/live\/([a-zA-Z0-9_-]+)$/);
  const liveShareId = liveMatch ? liveMatch[1] : null;

  useEffect(() => {
    if (liveShareId) return;

    // Show interactive onboarding tour once for first-time visitors
    if (!localStorage.getItem('notation_plus_tour_seen')) {
      setTourOpen(true, 0);
    }

    let unsubCloud: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      unsubCloud?.();
      unsubCloud = null;
      setUser(firebaseUser);
      setAuthReady(true);

      if (firebaseUser) {
        setSyncState('syncing');
        try {
          await migrateGuestWorkspaceToCloud(firebaseUser.uid);
        } catch {
          // Non-fatal if guest had no local notes
        }
        await loadWorkspace(firebaseUser.uid);
        unsubCloud = subscribeUserWorkspace(
          firebaseUser.uid,
          (cloudNotes) => setNotesFromCloud(cloudNotes),
          (cloudFolders) => setFoldersFromCloud(cloudFolders)
        );
      } else {
        setSyncState('local');
        await loadWorkspace('guest');
      }
    });

    return () => {
      unsubCloud?.();
      unsubAuth();
    };
  }, [
    liveShareId,
    loadWorkspace,
    setAuthReady,
    setFoldersFromCloud,
    setNotesFromCloud,
    setSyncState,
    setTourOpen,
    setUser,
  ]);

  if (liveShareId) {
    return <LiveStudentView shareId={liveShareId} />;
  }

  return (
    <>
      {activeNoteId ? <SmartboardEditor /> : <Dashboard />}
      <OnboardingTourModal />
      <ShortcutsModal />
    </>
  );
};

export default App;
