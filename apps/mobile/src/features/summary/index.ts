/**
 * @file Public barrel export for the `summary` feature.
 */
export { shiftIsoDate, useDashboardData } from './hooks/use-summary';
export {
  computeRollingAverage,
  computeStreaks,
  fetchAllRollups,
  fetchRollupsInRange,
  type RollingAverageSummary,
} from './repositories/summary-queries';
export { listAllRollups, listRollupsInRange } from './repositories/summary-repository';
export {
  CalendarHistoryScreen,
  DayDetailScreen,
  StreakMilestonesScreen,
} from './screens/history-screens';
export { TodayScreen } from './screens/today-screen';
