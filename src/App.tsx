import { useCallback, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import type { ScriptMode } from './types/curriculum';
import { syllabusIndex } from './data/curriculumLoader';
import { authService } from './lib/authService';
import {
  applyCheckpoint,
  applyDrillPass,
  applyScriptMode,
  applyUnitCompletion,
  applyWeakItem,
  createDefaultState,
  storageService,
  type UserProgressState,
} from './lib/storageService';
import { Header } from './components/Header';
import { KeyboardSetupModal } from './components/KeyboardSetupModal';
import { AuthModal } from './components/AuthModal';
import { Home } from './pages/Home';
import { LessonRunner } from './pages/LessonRunner';

export function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isGuest, setIsGuest] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [pendingUnitLaunch, setPendingUnitLaunch] = useState<{
    unitId: string;
    itemIndex: number;
  } | null>(null);

  const [progress, setProgress] = useState<UserProgressState>(() =>
    createDefaultState()
  );
  const [syncStatus, setSyncStatus] = useState<
    'idle' | 'syncing' | 'synced' | 'error'
  >('idle');
  const [activeUnit, setActiveUnit] = useState<{
    unitId: string;
    itemIndex: number;
  } | null>(null);
  const [keyboardModalOpen, setKeyboardModalOpen] = useState(false);

  const userId = session?.user?.id ?? null;
  const userEmail = session?.user?.email ?? null;

  const loadForSession = useCallback(async (nextSession: Session | null) => {
    setSession(nextSession);
    if (nextSession?.user?.id) {
      setIsGuest(false);
      setAuthModalOpen(false);
      setSyncStatus('syncing');
      const cloudState = await storageService.loadCloudProgress(
        nextSession.user.id
      );
      setProgress(cloudState);
      setSyncStatus('synced');
    } else {
      setProgress(createDefaultState());
      setSyncStatus('idle');
    }
    setAuthReady(true);
  }, []);

  useEffect(() => {
    let mounted = true;
    authService.getSession().then((initial) => {
      if (!mounted) return;
      loadForSession(initial).then(() => {
        if (mounted && !initial) {
          // Prompt learner to log in or sign up before starting (with Guest option)
          setAuthModalOpen(true);
        }
      });
    });

    const unsubscribe = authService.onAuthStateChange((nextSession) => {
      if (!mounted) return;
      loadForSession(nextSession);
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [loadForSession]);

  const updateProgress = useCallback(
    (updater: (prev: UserProgressState) => UserProgressState) => {
      setProgress((prev) => {
        const next = updater(prev);
        if (userId) {
          setSyncStatus('syncing');
          storageService.syncCloudProgress(userId, next).then((res) => {
            setSyncStatus(res.ok ? 'synced' : 'error');
          });
        }
        return next;
      });
    },
    [userId]
  );

  const handleScriptModeChange = (mode: ScriptMode) => {
    updateProgress((prev) => applyScriptMode(prev, mode));
  };

  const handleCheckpoint = useCallback(
    (unitId: string, itemIndex: number) => {
      updateProgress((prev) => applyCheckpoint(prev, unitId, itemIndex));
    },
    [updateProgress]
  );

  const handleDrillPass = useCallback(
    (itemId: string, xpEarned: number) => {
      updateProgress((prev) => applyDrillPass(prev, itemId, xpEarned));
    },
    [updateProgress]
  );

  const handleDrillMiss = useCallback(
    (unitId: string, itemId: string) => {
      updateProgress((prev) => applyWeakItem(prev, unitId, itemId));
    },
    [updateProgress]
  );

  const handleUnitComplete = useCallback(
    (unitId: string, accuracyPercent: number) => {
      updateProgress((prev) =>
        applyUnitCompletion(prev, unitId, accuracyPercent)
      );
    },
    [updateProgress]
  );

  const handleSelectUnit = (unitId: string, resumeFromItemIndex = 0) => {
    if (!userId && !isGuest) {
      setPendingUnitLaunch({ unitId, itemIndex: resumeFromItemIndex });
      setAuthModalOpen(true);
      return;
    }
    setActiveUnit({ unitId, itemIndex: resumeFromItemIndex });
  };

  const handleContinueAsGuest = () => {
    setIsGuest(true);
    setAuthModalOpen(false);
    if (pendingUnitLaunch) {
      setActiveUnit(pendingUnitLaunch);
      setPendingUnitLaunch(null);
    }
  };

  const handleAuthSuccess = () => {
    setAuthModalOpen(false);
    if (pendingUnitLaunch) {
      setActiveUnit(pendingUnitLaunch);
      setPendingUnitLaunch(null);
    }
  };

  const handleSignOut = async () => {
    await authService.signOut();
    setActiveUnit(null);
    setIsGuest(false);
    setProgress(createDefaultState());
    setAuthModalOpen(true);
  };

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-black text-xs text-[#8A8A8A]">
        Loading Slovo...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-[#F5F5F5]">
      <Header
        scriptMode={progress.scriptMode}
        onChangeScriptMode={handleScriptModeChange}
        xp={progress.xp}
        streakDays={progress.streakDays}
        userEmail={userEmail}
        isGuest={isGuest}
        onOpenAuthModal={() => setAuthModalOpen(true)}
        onSignOut={handleSignOut}
        onOpenKeyboardModal={() => setKeyboardModalOpen(true)}
        onGoHome={() => setActiveUnit(null)}
        inLesson={Boolean(activeUnit)}
      />

      {activeUnit ? (
        <LessonRunner
          unitId={activeUnit.unitId}
          initialItemIndex={activeUnit.itemIndex}
          scriptMode={progress.scriptMode}
          isGuest={isGuest && !userEmail}
          onCheckpoint={handleCheckpoint}
          onDrillPass={handleDrillPass}
          onDrillMiss={handleDrillMiss}
          onUnitComplete={handleUnitComplete}
          onExit={() => setActiveUnit(null)}
          onOpenKeyboardModal={() => setKeyboardModalOpen(true)}
          onOpenAuthModal={() => setAuthModalOpen(true)}
        />
      ) : (
        <Home
          syllabus={syllabusIndex}
          progress={progress}
          userEmail={userEmail}
          isGuest={isGuest}
          syncStatus={syncStatus}
          onSelectUnit={handleSelectUnit}
          onOpenAuthModal={() => setAuthModalOpen(true)}
          onOpenKeyboardModal={() => setKeyboardModalOpen(true)}
        />
      )}

      <AuthModal
        isOpen={authModalOpen}
        canDismiss={Boolean(userEmail || isGuest)}
        onClose={() => setAuthModalOpen(false)}
        onContinueAsGuest={handleContinueAsGuest}
        onAuthSuccess={handleAuthSuccess}
      />

      <KeyboardSetupModal
        isOpen={keyboardModalOpen}
        onClose={() => setKeyboardModalOpen(false)}
      />
    </div>
  );
}

export default App;
