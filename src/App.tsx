import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ScriptMode, UnitData } from './types/curriculum';
import {
  isUnitAvailable,
  loadUnitData,
  syllabusIndex,
} from './data/curriculumLoader';
import {
  authService,
  type AuthSessionSnapshot,
  type SlovoUser,
} from './lib/authService';
import {
  applyCheckpoint,
  applyDrillPass,
  applyPreferences,
  applyScriptMode,
  applyUnitCompletion,
  applyWeakItem,
  createDefaultState,
  getUnitLockInfo,
  getUnitResumeIndex,
  storageService,
  type UserProgressState,
} from './lib/storageService';
import {
  countLearnedItems,
  extractLearnedVocabulary,
} from './lib/serbian/learnedVocabulary';
import { Header, type ActiveTab } from './components/Header';
import { MobileBottomNav } from './components/MobileBottomNav';
import { Footer } from './components/Footer';
import type { LegalDocType } from './components/LegalModal';
import { AuthModal } from './components/AuthModal';
import { Home } from './pages/Home';

const Learned = lazy(() =>
  import('./pages/Learned').then((m) => ({ default: m.Learned }))
);
const Roadmap = lazy(() =>
  import('./pages/Roadmap').then((m) => ({ default: m.Roadmap }))
);
const LessonRunner = lazy(() =>
  import('./pages/LessonRunner').then((m) => ({ default: m.LessonRunner }))
);
const SettingsModal = lazy(() =>
  import('./components/SettingsModal').then((m) => ({
    default: m.SettingsModal,
  }))
);
const KeyboardSetupModal = lazy(() =>
  import('./components/KeyboardSetupModal').then((m) => ({
    default: m.KeyboardSetupModal,
  }))
);
const LegalModal = lazy(() =>
  import('./components/LegalModal').then((m) => ({ default: m.LegalModal }))
);

function RouteLoadingFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[50vh] items-center justify-center bg-[#000000] text-xs text-[#B3B3B3]"
    >
      Loading...
    </div>
  );
}

type AppRoute =
  | { view: 'today' }
  | { view: 'learned' }
  | { view: 'roadmap' }
  | { view: 'unit'; unitId: string; itemIndex: number; autoStart?: boolean };

const PREFS_STORAGE_KEY = 'slovo_local_prefs_v2';
const GUEST_SESSION_KEY = 'slovo_guest_session_v1';
const CHECKPOINTS_STORAGE_PREFIX = 'slovo_unit_checkpoints_v1:';

function loadSavedUnitCheckpoints(scopeKey: string): Record<string, number> {
  try {
    const raw = window.localStorage.getItem(
      `${CHECKPOINTS_STORAGE_PREFIX}${scopeKey}`
    );
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const clean: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        clean[k] = Math.round(v);
      }
    }
    return clean;
  } catch {
    return {};
  }
}

function saveUnitCheckpoints(
  scopeKey: string,
  checkpoints: Record<string, number> | undefined
) {
  try {
    window.localStorage.setItem(
      `${CHECKPOINTS_STORAGE_PREFIX}${scopeKey}`,
      JSON.stringify(checkpoints ?? {})
    );
  } catch {
    // Ignore storage quota restrictions
  }
}

function loadGuestSession(): {
  active: boolean;
  progress?: UserProgressState;
} {
  try {
    const raw = window.sessionStorage.getItem(GUEST_SESSION_KEY);
    if (!raw) return { active: false };
    const parsed = JSON.parse(raw) as {
      active?: boolean;
      progress?: UserProgressState;
    };
    return { active: Boolean(parsed.active), progress: parsed.progress };
  } catch {
    return { active: false };
  }
}

function saveGuestSession(active: boolean, progress?: UserProgressState) {
  try {
    if (!active) {
      window.sessionStorage.removeItem(GUEST_SESSION_KEY);
      return;
    }
    window.sessionStorage.setItem(
      GUEST_SESSION_KEY,
      JSON.stringify({ active: true, progress })
    );
  } catch {
    // Ignore sessionStorage restrictions
  }
}

function loadLocalPrefs(): {
  scriptMode?: ScriptMode;
  quietMode?: boolean;
  defaultSlowAudio?: boolean;
} {
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as {
      scriptMode?: ScriptMode;
      quietMode?: boolean;
      defaultSlowAudio?: boolean;
    };
  } catch {
    return {};
  }
}

function saveLocalPrefs(prefs: {
  scriptMode: ScriptMode;
  quietMode: boolean;
  defaultSlowAudio: boolean;
}) {
  try {
    window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

function parseRouteFromLocation(): AppRoute {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  if (path === '/roadmap') {
    return { view: 'roadmap' };
  }
  if (path === '/learned') {
    return { view: 'learned' };
  }
  const unitMatch = /^\/unit\/([A-Za-z0-9-]+)$/.exec(path);
  if (unitMatch) {
    const unitId = unitMatch[1].toUpperCase();
    if (isUnitAvailable(unitId)) {
      const stateIdx =
        typeof window.history.state?.itemIndex === 'number'
          ? window.history.state.itemIndex
          : 0;
      const autoStart = Boolean(window.history.state?.autoStart);
      return {
        view: 'unit',
        unitId,
        itemIndex: Math.max(0, stateIdx),
        autoStart,
      };
    }
  }
  return { view: 'today' };
}

function hasAnyProgress(state: UserProgressState | null | undefined): boolean {
  if (!state) return false;
  return (
    state.xp > 0 ||
    Object.keys(state.completedItems ?? {}).length > 0 ||
    Object.keys(state.completedUnits ?? {}).length > 0
  );
}

export function App() {
  const [route, setRoute] = useState<AppRoute>(() => parseRouteFromLocation());
  const [returnTab, setReturnTab] = useState<ActiveTab>('today');
  const [user, setUser] = useState<SlovoUser | null>(null);
  const [mailConfigured, setMailConfigured] = useState(true);
  const [serviceReady, setServiceReady] = useState(true);
  const [fromEmail, setFromEmail] = useState('alert@sarojparajuli.com.np');
  const [authReady, setAuthReady] = useState(false);
  const [isGuest, setIsGuest] = useState(() => loadGuestSession().active);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [keyboardModalOpen, setKeyboardModalOpen] = useState(false);
  const [legalDoc, setLegalDoc] = useState<LegalDocType>(null);

  const [pendingUnitLaunch, setPendingUnitLaunch] = useState<{
    unitId: string;
    itemIndex: number;
    autoStart?: boolean;
  } | null>(null);

  const [progress, setProgress] = useState<UserProgressState>(() => {
    const local = loadLocalPrefs();
    const guest = loadGuestSession();
    return {
      ...createDefaultState(),
      ...(guest.active && guest.progress ? guest.progress : {}),
      ...(local.scriptMode ? { scriptMode: local.scriptMode } : {}),
      quietMode: Boolean(local.quietMode),
      defaultSlowAudio: Boolean(local.defaultSlowAudio),
    };
  });

  const progressRef = useRef(progress);
  progressRef.current = progress;

  const [syncStatus, setSyncStatus] = useState<
    'idle' | 'syncing' | 'synced' | 'error'
  >('idle');

  const userId = user?.id ?? null;
  const userEmail = user?.email ?? null;
  const userDisplayName = user?.displayName ?? null;

  const [loadedUnits, setLoadedUnits] = useState<UnitData[]>([]);

  // Dynamically load ONLY units that the learner has actually practiced so initial
  // page load stays fast and never eagerly downloads all curriculum JSONs.
  const touchedUnitIds = useMemo(() => {
    const ids = new Set<string>();
    for (const unitId of Object.keys(progress.completedUnits ?? {})) {
      if (isUnitAvailable(unitId)) ids.add(unitId);
    }
    for (const itemId of Object.keys(progress.completedItems ?? {})) {
      const m = /^([A-Z]\d-U\d{2})-/.exec(itemId);
      if (m && isUnitAvailable(m[1])) ids.add(m[1]);
    }
    return Array.from(ids).sort();
  }, [progress.completedItems, progress.completedUnits]);

  const touchedUnitKey = touchedUnitIds.join(',');

  useEffect(() => {
    if (!touchedUnitKey) {
      setLoadedUnits([]);
      return;
    }
    let mounted = true;
    const ids = touchedUnitKey.split(',');
    Promise.all(ids.map((id) => loadUnitData(id))).then((loaded) => {
      if (!mounted) return;
      setLoadedUnits(loaded.filter((u): u is UnitData => u !== null));
    });
    return () => {
      mounted = false;
    };
  }, [touchedUnitKey]);

  const unitItemCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const u of syllabusIndex.units) {
      map[u.unit_id] = u.item_count ?? 18;
    }
    return map;
  }, []);

  // Match the exact unique learned word count shown in My Words (1..N)
  const learnedCount = useMemo(() => {
    if (!touchedUnitKey) return 0;
    if (loadedUnits.length > 0) {
      return extractLearnedVocabulary(loadedUnits, progress).words.length;
    }
    return countLearnedItems(progress, unitItemCounts);
  }, [loadedUnits, progress, touchedUnitKey, unitItemCounts]);

  const navigate = useCallback((next: AppRoute, replace = false) => {
    const url =
      next.view === 'today'
        ? '/'
        : next.view === 'learned'
          ? '/learned'
          : next.view === 'roadmap'
            ? '/roadmap'
            : `/unit/${next.unitId}`;
    const state =
      next.view === 'unit'
        ? { itemIndex: next.itemIndex, autoStart: Boolean(next.autoStart) }
        : undefined;
    if (replace) {
      window.history.replaceState(state, '', url);
    } else if (window.location.pathname !== url) {
      window.history.pushState(state, '', url);
    }
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setRoute(parseRouteFromLocation());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Keep page <title>, meta description, Open Graph, and <link rel="canonical"> in sync per route
  useEffect(() => {
    const base = 'https://serbian.sarojparajuli.com.np';
    let title = 'Learn Serbian With Ease — Free Cyrillic & Audio | Slovo';
    let ogTitle = 'Learn Serbian With Ease';
    let description =
      'Learn Serbian free online with Slovo. Master 30 Cyrillic & Latin letters, A0–A2 grammar & all 7 cases, 904 native audio tracks, and speaking drills.';
    let canonicalPath = '/';

    if (route.view === 'learned') {
      title = 'My Serbian Words & Azbuka — Learn Serbian With Ease';
      ogTitle = 'My Learned Serbian Words — Learn Serbian With Ease';
      description =
        'Review every Serbian word and Cyrillic letter you have learned with Cyrillic, Latin, English, visual flashcards, and native 1.0x/0.7x Serbian audio.';
      canonicalPath = '/learned';
    } else if (route.view === 'roadmap') {
      title = 'Serbian A0–C1 Roadmap — Learn Serbian With Ease';
      ogTitle = 'Serbian A0–C1 Roadmap — Learn Serbian With Ease';
      description =
        'Explore the 48-unit CEFR A0 to C1 Serbian curriculum covering the 30-letter Cyrillic Azbuka, false friends, minimal pairs, and everyday phrases.';
      canonicalPath = '/roadmap';
    } else if (route.view === 'unit') {
      const meta = syllabusIndex.units.find((u) => u.unit_id === route.unitId);
      title = meta
        ? `${meta.title} (${route.unitId}) | Slovo Serbian`
        : `${route.unitId} — Learn Serbian With Ease`;
      ogTitle = title;
      description = meta
        ? `Practice ${meta.title} (${route.unitId}) with Serbian flashcards, native 1.0x/0.7x audio, speaking checks, and interactive quizzes.`
        : `Interactive Serbian lesson ${route.unitId} with native audio, speaking practice, and contextual quizzes.`;
      canonicalPath = `/unit/${route.unitId}`;
    }

    const fullUrl = `${base}${canonicalPath}`;
    document.title = title;

    const setMeta = (selector: string, content: string) => {
      const el = document.querySelector<HTMLMetaElement>(selector);
      if (el) el.content = content;
    };

    setMeta('meta[name="description"]', description);
    setMeta('meta[property="og:title"]', ogTitle);
    setMeta('meta[property="og:description"]', description);
    setMeta('meta[property="og:url"]', fullUrl);
    setMeta('meta[name="twitter:title"]', ogTitle);
    setMeta('meta[name="twitter:description"]', description);

    const canonicalEl = document.querySelector<HTMLLinkElement>(
      'link[rel="canonical"]'
    );
    if (canonicalEl) {
      canonicalEl.href = fullUrl;
    }
  }, [route]);

  const loadForSnapshot = useCallback(async (snapshot: AuthSessionSnapshot) => {
    setUser(snapshot.user);
    setMailConfigured(snapshot.mailConfigured);
    setServiceReady(snapshot.serviceReady);
    setFromEmail(snapshot.fromEmail);
    const local = loadLocalPrefs();

    if (snapshot.authenticated && snapshot.user) {
      setIsGuest(false);
      saveGuestSession(false);
      setAuthModalOpen(false);
      const rawCloud =
        snapshot.progress ?? (await storageService.loadCloudProgress());

      // If signing into a brand-new account right after practicing in Guest Mode,
      // carry over the guest progress into their cloud account instead of discarding it.
      const guestCarryover =
        !hasAnyProgress(rawCloud) && hasAnyProgress(progressRef.current)
          ? progressRef.current
          : null;

      const savedUserCheckpoints = loadSavedUnitCheckpoints(snapshot.user.id);
      const baseState = guestCarryover ?? rawCloud;
      const mergedCheckpoints: Record<string, number> = {
        ...savedUserCheckpoints,
        ...(baseState.unitCheckpoints ?? {}),
      };
      if (
        baseState.lastUnitId &&
        baseState.lastItemIndex > 0 &&
        !(mergedCheckpoints[baseState.lastUnitId] > 0)
      ) {
        mergedCheckpoints[baseState.lastUnitId] = baseState.lastItemIndex;
      }

      const resolved: UserProgressState = {
        ...createDefaultState(),
        ...baseState,
        unitCheckpoints: mergedCheckpoints,
        quietMode: baseState.quietMode ?? Boolean(local.quietMode),
        defaultSlowAudio:
          baseState.defaultSlowAudio ?? Boolean(local.defaultSlowAudio),
      };

      saveUnitCheckpoints(snapshot.user.id, mergedCheckpoints);
      setProgress(resolved);

      if (guestCarryover) {
        setSyncStatus('syncing');
        const syncRes = await storageService.syncCloudProgress(resolved);
        setSyncStatus(syncRes.ok ? 'synced' : 'error');
      } else {
        setSyncStatus('synced');
      }
    } else {
      const guest = loadGuestSession();
      setProgress({
        ...createDefaultState(),
        ...(guest.active && guest.progress ? guest.progress : {}),
        ...(local.scriptMode ? { scriptMode: local.scriptMode } : {}),
        quietMode: Boolean(local.quietMode),
        defaultSlowAudio: Boolean(local.defaultSlowAudio),
      });
      setSyncStatus('idle');
    }
    setAuthReady(true);
  }, []);

  useEffect(() => {
    let mounted = true;
    authService.getSession().then((initial) => {
      if (!mounted) return;
      loadForSnapshot(initial).then(() => {
        if (mounted && !initial.authenticated && !loadGuestSession().active) {
          setAuthModalOpen(true);
        }
      });
    });

    const unsubscribe = authService.onAuthStateChange((nextSnapshot) => {
      if (!mounted) return;
      void loadForSnapshot(nextSnapshot);
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [loadForSnapshot]);

  const updateProgress = useCallback(
    (updater: (prev: UserProgressState) => UserProgressState) => {
      setProgress((prev) => {
        const next = updater(prev);
        saveLocalPrefs({
          scriptMode: next.scriptMode,
          quietMode: Boolean(next.quietMode),
          defaultSlowAudio: Boolean(next.defaultSlowAudio),
        });
        if (userId) {
          saveUnitCheckpoints(userId, next.unitCheckpoints);
          setSyncStatus('syncing');
          storageService.syncCloudProgress(next).then((res) => {
            setSyncStatus(res.ok ? 'synced' : 'error');
          });
        } else if (loadGuestSession().active) {
          saveGuestSession(true, next);
        }
        return next;
      });
    },
    [userId]
  );

  const handleScriptModeChange = useCallback(
    (mode: ScriptMode) => {
      updateProgress((prev) => applyScriptMode(prev, mode));
    },
    [updateProgress]
  );

  const handleToggleQuietMode = useCallback(
    (quietMode: boolean) => {
      updateProgress((prev) => applyPreferences(prev, { quietMode }));
    },
    [updateProgress]
  );

  const handleToggleDefaultSlowAudio = useCallback(
    (defaultSlowAudio: boolean) => {
      updateProgress((prev) => applyPreferences(prev, { defaultSlowAudio }));
    },
    [updateProgress]
  );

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

  const handleNavigateTab = useCallback(
    (tab: ActiveTab) => {
      setSettingsModalOpen(false);
      setReturnTab(tab);
      navigate(
        tab === 'roadmap'
          ? { view: 'roadmap' }
          : tab === 'learned'
            ? { view: 'learned' }
            : { view: 'today' }
      );
    },
    [navigate]
  );

  const handleSelectUnit = useCallback(
    (unitId: string, resumeFromItemIndex?: number, autoStart = false) => {
      if (
        route.view === 'today' ||
        route.view === 'learned' ||
        route.view === 'roadmap'
      ) {
        setReturnTab(route.view);
      }

      const unitMeta = syllabusIndex.units.find((u) => u.unit_id === unitId);
      const itemCount = unitMeta?.item_count ?? 18;
      const targetIndex =
        typeof resumeFromItemIndex === 'number'
          ? Math.max(0, resumeFromItemIndex)
          : getUnitResumeIndex(unitId, itemCount, progressRef.current);

      // Strict sequential logic gate for logged-in learners: never jump past unpassed chapters
      if (userId) {
        const lockInfo = getUnitLockInfo(
          syllabusIndex,
          progressRef.current,
          unitId,
          true
        );
        if (!lockInfo.unlocked) {
          return;
        }
      }

      if (!userId && !isGuest) {
        setPendingUnitLaunch({
          unitId,
          itemIndex: targetIndex,
          autoStart,
        });
        setAuthModalOpen(true);
        return;
      }
      navigate({
        view: 'unit',
        unitId,
        itemIndex: targetIndex,
        autoStart,
      });
    },
    [isGuest, navigate, route.view, userId]
  );

  const handleExitLesson = useCallback(() => {
    navigate(
      returnTab === 'roadmap'
        ? { view: 'roadmap' }
        : returnTab === 'learned'
          ? { view: 'learned' }
          : { view: 'today' }
    );
  }, [navigate, returnTab]);

  const handleContinueAsGuest = () => {
    setIsGuest(true);
    saveGuestSession(true, progressRef.current);
    setAuthModalOpen(false);
    if (pendingUnitLaunch) {
      navigate({
        view: 'unit',
        unitId: pendingUnitLaunch.unitId,
        itemIndex: pendingUnitLaunch.itemIndex,
        autoStart: pendingUnitLaunch.autoStart,
      });
      setPendingUnitLaunch(null);
    }
  };

  const handleAuthSuccess = () => {
    setAuthModalOpen(false);
    if (pendingUnitLaunch) {
      navigate({
        view: 'unit',
        unitId: pendingUnitLaunch.unitId,
        itemIndex: pendingUnitLaunch.itemIndex,
        autoStart: pendingUnitLaunch.autoStart,
      });
      setPendingUnitLaunch(null);
    }
  };

  const handleResetGuestProgress = () => {
    const fresh: UserProgressState = {
      ...createDefaultState(),
      scriptMode: progressRef.current.scriptMode,
      quietMode: false,
      defaultSlowAudio: Boolean(progressRef.current.defaultSlowAudio),
    };
    setProgress(fresh);
    saveLocalPrefs({
      scriptMode: fresh.scriptMode,
      quietMode: false,
      defaultSlowAudio: Boolean(fresh.defaultSlowAudio),
    });
    saveGuestSession(true, fresh);
    navigate({ view: 'today' }, true);
  };

  const handleSignOut = async () => {
    await authService.signOut();
    setIsGuest(false);
    saveGuestSession(false);
    setProgress(createDefaultState());
    navigate({ view: 'today' }, true);
    setAuthModalOpen(true);
  };

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#000000] text-xs text-[#B3B3B3]">
        Loading Slovo...
      </div>
    );
  }

  const inLesson = route.view === 'unit';
  const activeTab: ActiveTab =
    route.view === 'roadmap'
      ? 'roadmap'
      : route.view === 'learned'
        ? 'learned'
        : 'today';

  const enforceSequentialLock = Boolean(userEmail);
  const currentUnitLockInfo =
    route.view === 'unit'
      ? getUnitLockInfo(
          syllabusIndex,
          progress,
          route.unitId,
          enforceSequentialLock
        )
      : null;

  return (
    <div className="flex min-h-screen flex-col bg-[#000000] text-[#FFFFFF]">
      {!inLesson && (
        <Header
          activeTab={activeTab}
          learnedCount={learnedCount}
          onNavigateTab={handleNavigateTab}
          scriptMode={progress.scriptMode}
          onChangeScriptMode={handleScriptModeChange}
          userEmail={userEmail}
          isGuest={isGuest}
          onOpenAuthModal={() => setAuthModalOpen(true)}
          onSignOut={handleSignOut}
          onOpenSettings={() => setSettingsModalOpen(true)}
        />
      )}

      <div className="flex-1">
        <Suspense fallback={<RouteLoadingFallback />}>
          {route.view === 'unit' && currentUnitLockInfo ? (
            <LessonRunner
              unitId={route.unitId}
              initialItemIndex={
                route.itemIndex > 0
                  ? route.itemIndex
                  : getUnitResumeIndex(
                      route.unitId,
                      unitItemCounts[route.unitId] ?? 18,
                      progress
                    )
              }
              autoStart={Boolean(route.autoStart)}
              scriptMode={progress.scriptMode}
              quietMode={Boolean(progress.quietMode)}
              defaultSlowAudio={Boolean(progress.defaultSlowAudio)}
              isGuest={isGuest && !userEmail}
              progress={progress}
              lockInfo={currentUnitLockInfo}
              onChangeScriptMode={handleScriptModeChange}
              onCheckpoint={handleCheckpoint}
              onDrillPass={handleDrillPass}
              onDrillMiss={handleDrillMiss}
              onUnitComplete={handleUnitComplete}
              onOpenUnit={(uid, idx, start) => handleSelectUnit(uid, idx, start)}
              onExit={handleExitLesson}
              onOpenAuthModal={() => setAuthModalOpen(true)}
            />
          ) : route.view === 'learned' ? (
            <Learned
              progress={progress}
              userEmail={userEmail}
              isGuest={isGuest}
              onStartUnit={(id) => handleSelectUnit(id, undefined, false)}
              onBackToToday={() => handleNavigateTab('today')}
              onOpenAuthModal={() => setAuthModalOpen(true)}
            />
          ) : route.view === 'roadmap' ? (
            <Roadmap
              syllabus={syllabusIndex}
              progress={progress}
              scriptMode={progress.scriptMode}
              isGuest={isGuest && !userEmail}
              enforceSequentialLock={enforceSequentialLock}
              syncStatus={syncStatus}
              onSelectUnit={(id) => handleSelectUnit(id, undefined, false)}
              onBackToToday={() => handleNavigateTab('today')}
            />
          ) : (
            <Home
              syllabus={syllabusIndex}
              progress={progress}
              scriptMode={progress.scriptMode}
              learnedCount={learnedCount}
              userEmail={userEmail}
              userDisplayName={userDisplayName}
              isGuest={isGuest}
              enforceSequentialLock={enforceSequentialLock}
              syncStatus={syncStatus}
              onSelectUnit={handleSelectUnit}
              onOpenLearned={() => handleNavigateTab('learned')}
              onOpenRoadmap={() => handleNavigateTab('roadmap')}
              onOpenAuthModal={() => setAuthModalOpen(true)}
            />
          )}
        </Suspense>
      </div>

      {!inLesson && <Footer onOpenLegal={(doc) => setLegalDoc(doc)} />}

      {!inLesson && (
        <MobileBottomNav
          activeTab={activeTab}
          learnedCount={learnedCount}
          settingsOpen={settingsModalOpen}
          onNavigateTab={handleNavigateTab}
          onOpenSettings={() => setSettingsModalOpen(true)}
        />
      )}

      {settingsModalOpen && (
        <Suspense fallback={null}>
          <SettingsModal
            isOpen={settingsModalOpen}
            quietMode={Boolean(progress.quietMode)}
            defaultSlowAudio={Boolean(progress.defaultSlowAudio)}
            userEmail={userEmail}
            userDisplayName={userDisplayName}
            isGuest={isGuest}
            hasGuestProgress={hasAnyProgress(progress)}
            onClose={() => setSettingsModalOpen(false)}
            onToggleQuietMode={handleToggleQuietMode}
            onToggleDefaultSlowAudio={handleToggleDefaultSlowAudio}
            onOpenAuthModal={() => setAuthModalOpen(true)}
            onSignOut={handleSignOut}
            onResetGuestProgress={handleResetGuestProgress}
            onOpenKeyboardGuide={() => setKeyboardModalOpen(true)}
          />
        </Suspense>
      )}

      <AuthModal
        isOpen={authModalOpen}
        canDismiss={Boolean(userEmail || isGuest)}
        mailConfigured={mailConfigured}
        serviceReady={serviceReady}
        fromEmail={fromEmail}
        onClose={() => setAuthModalOpen(false)}
        onContinueAsGuest={handleContinueAsGuest}
        onAuthSuccess={handleAuthSuccess}
      />

      {keyboardModalOpen && (
        <Suspense fallback={null}>
          <KeyboardSetupModal
            isOpen={keyboardModalOpen}
            onClose={() => setKeyboardModalOpen(false)}
          />
        </Suspense>
      )}

      {legalDoc && (
        <Suspense fallback={null}>
          <LegalModal doc={legalDoc} onClose={() => setLegalDoc(null)} />
        </Suspense>
      )}
    </div>
  );
}

export default App;
