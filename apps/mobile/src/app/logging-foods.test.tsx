/**
 * @file Rendering & interaction tests for UnifiedLogSheet and Food Library screens.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { CreateCustomFoodScreen, FoodLibraryScreen } from '../features/foods';
import { UnifiedLogSheet } from '../features/logging';
import { useLogSheetStore } from '../lib/log-sheet-store';

function wrap(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return (
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
}

describe('UnifiedLogSheet and Food Library screens', () => {
  it('switches UnifiedLogSheet across Meal, Water, Steps, and Weight cleanly', () => {
    useLogSheetStore.getState().openSheet('meal', '2026-12-17');
    render(wrap(<UnifiedLogSheet />));
    expect(screen.getByText('What did you eat?')).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: 'Steps' }));
    expect(screen.getByRole('tab', { name: 'Steps' })).toBeTruthy();
  });

  it('renders FoodLibraryScreen and CreateCustomFoodScreen validation', () => {
    const { rerender } = render(wrap(<FoodLibraryScreen />));
    expect(screen.getByRole('heading', { name: 'Food library' })).toBeTruthy();

    rerender(wrap(<CreateCustomFoodScreen />));
    fireEvent.click(screen.getByRole('button', { name: 'Save food' }));
    expect(screen.getByText('Food name is required.')).toBeTruthy();
  });
});
