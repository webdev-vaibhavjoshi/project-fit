/**
 * @file Global appearance theme state (`light` | `dark` | `system`) synced to `data-theme`.
 */
import { create } from 'zustand';

export type ThemePreference = 'light' | 'dark' | 'system';

interface ThemeState {
  preference: ThemePreference;
  resolved: 'light' | 'dark';
  setPreference: (pref: ThemePreference) => void;
}

function resolveSystemTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return 'light';
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function applyDocumentTheme(resolved: 'light' | 'dark'): void {
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', resolved);
  }
}

export const useThemeStore = create<ThemeState>((set) => ({
  preference: 'light',
  resolved: 'light',
  setPreference: (preference) => {
    const resolved = preference === 'system' ? resolveSystemTheme() : preference;
    applyDocumentTheme(resolved);
    set({ preference, resolved });
  },
}));
