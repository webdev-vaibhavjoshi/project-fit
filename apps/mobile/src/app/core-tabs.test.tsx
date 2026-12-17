/**
 * @file Unit & rendering tests for Phase 6 core screens (Today, TargetRangePopover, Meals, Body Steps, Insights, Streak).
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { BodyStepsScreen } from '../features/body';
import { InsightsScreen } from '../features/insights';
import { MealsScreen } from '../features/meals';
import { StreakMilestonesScreen, TodayScreen, computeStreaks } from '../features/summary';

function wrapQuery(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return (
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
}

describe('Phase 6 Core tabs & streak logic', () => {
  it('computes consecutive streaks properly across dates', () => {
    const streak = computeStreaks(
      [
        {
          userId: 'u',
          localDate: '2026-12-15',
          mealsCount: 2,
          totalKcal: 1800,
          proteinG: 90,
          carbsG: 200,
          fatG: 60,
          waterMl: 2000,
          weightKg: null,
          steps: 8000,
          recomputedAt: '',
        },
        {
          userId: 'u',
          localDate: '2026-12-16',
          mealsCount: 3,
          totalKcal: 2200,
          proteinG: 120,
          carbsG: 220,
          fatG: 70,
          waterMl: 2500,
          weightKg: null,
          steps: 9000,
          recomputedAt: '',
        },
        {
          userId: 'u',
          localDate: '2026-12-17',
          mealsCount: 1,
          totalKcal: 700,
          proteinG: 40,
          carbsG: 80,
          fatG: 20,
          waterMl: 500,
          weightKg: null,
          steps: 2000,
          recomputedAt: '',
        },
      ],
      '2026-12-17',
    );
    expect(streak.currentStreak).toBe(3);
    expect(streak.bestStreak).toBe(3);
    expect(streak.totalDays).toBe(3);
  });

  it('renders TodayScreen, MealsScreen, BodyStepsScreen, InsightsScreen, and StreakScreen without errors', () => {
    const { rerender } = render(wrapQuery(<TodayScreen />));
    expect(screen.getByRole('heading', { name: 'Today' })).toBeTruthy();

    rerender(wrapQuery(<MealsScreen />));
    expect(screen.getByRole('heading', { name: 'Meals' })).toBeTruthy();

    rerender(wrapQuery(<BodyStepsScreen />));
    expect(screen.getAllByText(/Distance/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Active burn/i).length).toBeGreaterThanOrEqual(1);

    rerender(wrapQuery(<InsightsScreen />));
    expect(screen.getByRole('heading', { name: 'Insights' })).toBeTruthy();

    rerender(wrapQuery(<StreakMilestonesScreen />));
    expect(screen.getByRole('heading', { name: /Streaks/i })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Go back' }));
  });
});
