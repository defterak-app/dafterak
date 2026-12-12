import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { dismissToast, init, lockApp, useApp } from './store';
import { Icon } from './ui/icons';
import { ToastBar } from './ui/primitives';
import type { ScreenName } from './core/types';
import HomeScreen from './screens/Home';
import HistoryScreen from './screens/History';
import ExpensesScreen from './screens/Expenses';
import ReportsScreen from './screens/Reports';
import SettingsScreen from './screens/Settings';
import OnboardingScreen from './screens/Onboarding';
import LockScreen from './screens/Lock';
import ShiftsScreen from './screens/Shifts';
import VehicleScreen from './screens/Vehicle';
import MoneyScreen from './screens/Money';
import ProfilesScreen from './screens/Profiles';
import EntrySheet from './screens/EntrySheet';

export interface Route {
  screen: ScreenName;
  day?: string;
}

interface NavApi {
  route: Route;
  go: (screen: ScreenName, day?: string) => void;
  openEntry: (txnId?: string) => void;
}

const NavContext = createContext<NavApi>({ route: { screen: 'home' }, go: () => {}, openEntry: () => {} });

export function useNav() {
  return useContext(NavContext);
}

const TABS: { screen: ScreenName; label: string; icon: string }[] = [
  { screen: 'home', label: 'الرئيسية', icon: 'home' },
  { screen: 'history', label: 'السجل', icon: 'book' },
  { screen: 'expenses', label: 'المصاريف', icon: 'wallet' },
  { screen: 'reports', label: 'التقارير', icon: 'chart' },
  { screen: 'settings', label: 'الإعدادات', icon: 'gear' },
];

export default function App() {
  const state = useApp();
  const [route, setRoute] = useState<Route>({ screen: 'home' });
  const [entryOpen, setEntryOpen] = useState(false);
  const [editingTxn, setEditingTxn] = useState<string | undefined>(undefined);

  useEffect(() => {
    void init();
  }, []);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden' && state.settings.pinHash) lockApp();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [state.settings.pinHash]);

  const go = useCallback((screen: ScreenName, day?: string) => {
    setRoute({ screen, day });
    window.scrollTo({ top: 0 });
  }, []);

  const openEntry = useCallback((txnId?: string) => {
    setEditingTxn(txnId);
    setEntryOpen(true);
  }, []);

  if (!state.ready) {
    return (
      <div className="app-shell">
        <div className="app-frame" style={{ alignItems: 'center', justifyContent: 'center', display: 'flex' }}>
          <div className="col" style={{ alignItems: 'center', gap: 12 }}>
            <div style={{ fontSize: 28, fontWeight: 700 }}>دفترك</div>
            <div className="muted tiny">بنجهّز أرقامك…</div>
          </div>
        </div>
      </div>
    );
  }

  if (!state.settings.onboarded) {
    return <OnboardingScreen />;
  }

  if (state.locked && state.settings.pinHash) {
    return <LockScreen />;
  }

  const isTab = TABS.some((tab) => tab.screen === route.screen);

  return (
    <NavContext.Provider value={{ route, go, openEntry }}>
      <div className="app-shell">
        <div className="app-frame">
          {renderScreen(route)}
          {state.toast ? (
            <ToastBar
              text={state.toast.text}
              actionLabel={state.toast.actionLabel}
              onAction={state.toast.onAction}
              onClose={dismissToast}
            />
          ) : null}
          {route.screen === 'home' ? (
            <button className="fab" onClick={() => openEntry()} aria-label="أوردر جديد">
              <Icon name="plus" size={22} />
              أوردر
            </button>
          ) : null}
          {isTab ? (
            <nav className="tabbar" aria-label="التنقل">
              <div className="tabbar-inner">
                {TABS.map((tab) => (
                  <button
                    key={tab.screen}
                    className={`tab ${route.screen === tab.screen ? 'is-active' : ''}`}
                    onClick={() => go(tab.screen)}
                    aria-current={route.screen === tab.screen ? 'page' : undefined}
                  >
                    <Icon name={tab.icon} size={22} />
                    <span>{tab.label}</span>
                  </button>
                ))}
              </div>
            </nav>
          ) : null}
          <EntrySheet
            open={entryOpen}
            txnId={editingTxn}
            onClose={() => {
              setEntryOpen(false);
              setEditingTxn(undefined);
            }}
          />
        </div>
      </div>
    </NavContext.Provider>
  );

  function renderScreen(current: Route) {
    switch (current.screen) {
      case 'home':
        return <HomeScreen />;
      case 'history':
        return <HistoryScreen day={current.day} />;
      case 'expenses':
        return <ExpensesScreen />;
      case 'reports':
        return <ReportsScreen />;
      case 'settings':
        return <SettingsScreen />;
      case 'shifts':
        return <ShiftsScreen />;
      case 'vehicle':
        return <VehicleScreen />;
      case 'deductions':
        return <MoneyScreen />;
      case 'profiles':
        return <ProfilesScreen />;
      default:
        return <HomeScreen />;
    }
  }
}
