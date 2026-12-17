/**
 * @file Cobalt Glass bottom navigation TabBar for the 5 core app tabs.
 */
import { BarChart3, Home, Scale, Settings, Utensils } from 'lucide-react';
import type { ReactElement } from 'react';
import { cn } from '../../lib/cn';

export type MainTabId = 'today' | 'meals' | 'body' | 'insights' | 'settings';

export interface TabBarProps {
  activeTab: MainTabId;
  onSelectTab: (tab: MainTabId) => void;
  className?: string;
}

const TABS: ReadonlyArray<{
  id: MainTabId;
  label: string;
  Icon: typeof Home;
}> = [
  { id: 'today', label: 'Today', Icon: Home },
  { id: 'meals', label: 'Meals', Icon: Utensils },
  { id: 'body', label: 'Body', Icon: Scale },
  { id: 'insights', label: 'Insights', Icon: BarChart3 },
  { id: 'settings', label: 'Settings', Icon: Settings },
];

/**
 * Floating pill dock rendering the 5 core navigation tabs with >=44px targets.
 */
export function TabBar({ activeTab, onSelectTab, className }: TabBarProps): ReactElement {
  return (
    <nav
      aria-label="Primary navigation"
      className={cn(
        'cobalt-card flex w-full max-w-md items-center justify-between gap-1 rounded-full p-1.5',
        className,
      )}
    >
      {TABS.map(({ id, label, Icon }) => {
        const isActive = activeTab === id;
        return (
          <button
            key={id}
            type="button"
            aria-current={isActive ? 'page' : undefined}
            onClick={() => onSelectTab(id)}
            className={cn(
              'flex min-h-[48px] flex-1 flex-col items-center justify-center gap-0.5 rounded-full px-1 text-[11px] font-semibold transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
              isActive ? 'cobalt-tab-active shadow-sm' : 'text-ink-muted hover:text-ink',
            )}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            <span>{label}</span>
          </button>
        );
      })}
    </nav>
  );
}
