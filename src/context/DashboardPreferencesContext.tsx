import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { ActiveDashboard } from '../components/shared/DashboardSwitcher';
import {
  isValidYearMonth,
  loadPersistedPreferences,
  resolveCompetenceAfterDataLoad,
  savePersistedPreferences,
} from '../data/competence';

interface DashboardPreferencesContextValue {
  activeDashboard: ActiveDashboard;
  setActiveDashboard: (next: ActiveDashboard) => void;
  isTvMode: boolean;
  enterTvMode: () => void;
  exitTvMode: () => void;
  toggleTvMode: () => void;
  selectedMonth: string;
  selectMonth: (month: string) => void;
  isMonthPinned: boolean;
  toggleMonthPin: (latestValidMonth: string) => void;
  storageAvailable: boolean;
  syncWithLatestValidMonth: (latestValidMonth: string) => void;
}

const DashboardPreferencesContext = createContext<DashboardPreferencesContextValue | null>(null);

function detectUrlTvMode(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.pathname.startsWith('/tv') || window.location.hash === '#tv';
}

export const DashboardPreferencesProvider: React.FC<{
  initialLatestValidMonth: string;
  children: React.ReactNode;
}> = ({ initialLatestValidMonth, children }) => {
  const initialBoot = useMemo(() => {
    const urlTv = detectUrlTvMode();
    return loadPersistedPreferences(urlTv);
  }, []);

  const [storageAvailable, setStorageAvailable] = useState<boolean>(initialBoot.storageAvailable);
  const [activeDashboard, setActiveDashboardState] = useState<ActiveDashboard>(
    initialBoot.prefs.activeDashboard
  );
  const [isTvMode, setIsTvModeState] = useState<boolean>(initialBoot.prefs.isTvMode);
  const [isMonthPinned, setIsMonthPinnedState] = useState<boolean>(
    initialBoot.prefs.isMonthPinned && isValidYearMonth(initialBoot.prefs.selectedMonth)
  );
  const [selectedMonth, setSelectedMonthState] = useState<string>(() => {
    if (initialBoot.prefs.isMonthPinned && isValidYearMonth(initialBoot.prefs.selectedMonth)) {
      return initialBoot.prefs.selectedMonth;
    }
    return initialLatestValidMonth;
  });

  const hasManualSelectionRef = useRef<boolean>(false);
  const prevLatestValidRef = useRef<string | null>(initialLatestValidMonth);

  // Keep storage synchronized whenever any preference changes
  const persistState = useCallback(
    (
      nextDashboard: ActiveDashboard,
      nextTv: boolean,
      nextMonth: string,
      nextPinned: boolean
    ) => {
      const ok = savePersistedPreferences({
        activeDashboard: nextDashboard,
        isTvMode: nextTv,
        selectedMonth: nextPinned ? nextMonth : null,
        isMonthPinned: nextPinned,
      });
      setStorageAvailable(ok);
    },
    []
  );

  // Sync browser back/forward history if user navigates /tv
  useEffect(() => {
    const onPopState = () => {
      const urlTv = detectUrlTvMode();
      setIsTvModeState(urlTv);
      persistState(activeDashboard, urlTv, selectedMonth, isMonthPinned);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [activeDashboard, selectedMonth, isMonthPinned, persistState]);

  const setActiveDashboard = useCallback(
    (next: ActiveDashboard) => {
      setActiveDashboardState(next);
      persistState(next, isTvMode, selectedMonth, isMonthPinned);
    },
    [isTvMode, selectedMonth, isMonthPinned, persistState]
  );

  const enterTvMode = useCallback(() => {
    setIsTvModeState(true);
    persistState(activeDashboard, true, selectedMonth, isMonthPinned);
    try {
      if (!window.location.pathname.startsWith('/tv')) {
        window.history.pushState(null, '', '/tv');
      }
    } catch {
      window.location.hash = '#tv';
    }
  }, [activeDashboard, selectedMonth, isMonthPinned, persistState]);

  const exitTvMode = useCallback(() => {
    setIsTvModeState(false);
    persistState(activeDashboard, false, selectedMonth, isMonthPinned);
    try {
      if (window.location.pathname.startsWith('/tv')) {
        window.history.pushState(null, '', '/');
      } else if (window.location.hash === '#tv') {
        window.location.hash = '';
      }
    } catch {
      window.location.hash = '';
    }
  }, [activeDashboard, selectedMonth, isMonthPinned, persistState]);

  const toggleTvMode = useCallback(() => {
    if (isTvMode) {
      exitTvMode();
    } else {
      enterTvMode();
    }
  }, [isTvMode, enterTvMode, exitTvMode]);

  const selectMonth = useCallback(
    (nextMonth: string) => {
      if (!isValidYearMonth(nextMonth)) return;
      hasManualSelectionRef.current = true;
      setSelectedMonthState(nextMonth);
      persistState(activeDashboard, isTvMode, nextMonth, isMonthPinned);
    },
    [activeDashboard, isTvMode, isMonthPinned, persistState]
  );

  const toggleMonthPin = useCallback(
    (latestValidMonth: string) => {
      const nextPinned = !isMonthPinned;
      setIsMonthPinnedState(nextPinned);
      if (nextPinned) {
        persistState(activeDashboard, isTvMode, selectedMonth, true);
      } else {
        hasManualSelectionRef.current = false;
        const target = isValidYearMonth(latestValidMonth) ? latestValidMonth : selectedMonth;
        setSelectedMonthState(target);
        persistState(activeDashboard, isTvMode, target, false);
      }
    },
    [isMonthPinned, activeDashboard, isTvMode, selectedMonth, persistState]
  );

  const syncWithLatestValidMonth = useCallback(
    (latestValidMonth: string) => {
      if (!isValidYearMonth(latestValidMonth)) return;
      setSelectedMonthState((prevSelected) => {
        const resolved = resolveCompetenceAfterDataLoad({
          currentSelectedMonth: prevSelected,
          isMonthPinned,
          latestValidMonth,
          previousLatestValidMonth: prevLatestValidRef.current,
          hasManualSelectionInSession: hasManualSelectionRef.current,
        });
        prevLatestValidRef.current = latestValidMonth;
        return resolved;
      });
    },
    [isMonthPinned]
  );

  const value = useMemo<DashboardPreferencesContextValue>(
    () => ({
      activeDashboard,
      setActiveDashboard,
      isTvMode,
      enterTvMode,
      exitTvMode,
      toggleTvMode,
      selectedMonth,
      selectMonth,
      isMonthPinned,
      toggleMonthPin,
      storageAvailable,
      syncWithLatestValidMonth,
    }),
    [
      activeDashboard,
      setActiveDashboard,
      isTvMode,
      enterTvMode,
      exitTvMode,
      toggleTvMode,
      selectedMonth,
      selectMonth,
      isMonthPinned,
      toggleMonthPin,
      storageAvailable,
      syncWithLatestValidMonth,
    ]
  );

  return (
    <DashboardPreferencesContext.Provider value={value}>
      {children}
    </DashboardPreferencesContext.Provider>
  );
};

export function useDashboardPreferences(): DashboardPreferencesContextValue {
  const ctx = useContext(DashboardPreferencesContext);
  if (!ctx) {
    throw new Error('useDashboardPreferences must be used inside DashboardPreferencesProvider');
  }
  return ctx;
}
