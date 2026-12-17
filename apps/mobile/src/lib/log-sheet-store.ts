/**
 * @file Global reactive trigger for opening the unified quick-log bottom sheet across all screens.
 */
import { create } from 'zustand';

export type LogSheetTab = 'meal' | 'water' | 'steps' | 'weight';

interface LogSheetState {
  open: boolean;
  initialTab: LogSheetTab;
  targetDate: string;
  openSheet: (tab?: LogSheetTab, targetDate?: string) => void;
  setTab: (tab: LogSheetTab) => void;
  setTargetDate: (date: string) => void;
  closeSheet: () => void;
}

const todayIso = (): string => new Date().toISOString().slice(0, 10);

export const useLogSheetStore = create<LogSheetState>((set) => ({
  open: false,
  initialTab: 'meal',
  targetDate: todayIso(),
  openSheet: (tab = 'meal', date) =>
    set({ open: true, initialTab: tab, targetDate: date ?? todayIso() }),
  setTab: (initialTab) => set({ initialTab }),
  setTargetDate: (targetDate) => set({ targetDate }),
  closeSheet: () => set({ open: false }),
}));
