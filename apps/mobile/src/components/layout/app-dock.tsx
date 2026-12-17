/**
 * @file Shared bottom navigation dock uniting FloatingLogButton and the 5-tab TabBar.
 */
import type { ReactElement } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLogSheetStore, type LogSheetTab } from '../../lib/log-sheet-store';
import { FloatingLogButton, TabBar, type MainTabId } from '../ui';

const TAB_ROUTES: Record<MainTabId, string> = {
  today: '/today',
  meals: '/meals',
  body: '/body',
  insights: '/insights',
  settings: '/settings',
};

/**
 * Sticky bottom dock rendered inside `PageShell.bottomDock` on main application tabs.
 */
export function MainTabDock({
  activeTab,
  logTab = 'meal',
}: {
  activeTab: MainTabId;
  logTab?: LogSheetTab;
}): ReactElement {
  const navigate = useNavigate();
  const openSheet = useLogSheetStore((s) => s.openSheet);

  return (
    <>
      <FloatingLogButton label="Log" onClick={() => openSheet(logTab)} />
      <TabBar activeTab={activeTab} onSelectTab={(tab) => navigate(TAB_ROUTES[tab])} />
    </>
  );
}
