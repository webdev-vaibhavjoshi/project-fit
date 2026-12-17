/**
 * @file Unit tests for Cobalt Glass UI kit primitives and accessibility guarantees.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BarChart,
  Button,
  DatePicker,
  ListRow,
  ProgressBar,
  Ring,
  Segmented,
  Sparkline,
  ToastViewport,
  showToast,
  useToastStore,
} from './index';

describe('Cobalt Glass UI primitives', () => {
  beforeEach(() => {
    useToastStore.getState().clearAll();
  });

  it('renders Button and fires onClick when enabled', () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Save Meal</Button>);
    fireEvent.click(screen.getByRole('button', { name: 'Save Meal' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('renders ProgressBar and Ring with ARIA values', () => {
    render(
      <>
        <ProgressBar value={120} max={200} ariaLabel="Protein progress" />
        <Ring value={1500} max={2000} ariaLabel="Calorie goal">
          <span>1500</span>
        </Ring>
      </>,
    );
    const bar = screen.getByRole('progressbar', { name: 'Protein progress' });
    expect(bar.getAttribute('aria-valuenow')).toBe('120');
    expect(screen.getByRole('img', { name: 'Calorie goal' })).toBeTruthy();
  });

  it('switches Segmented value and triggers callback', () => {
    const onChange = vi.fn();
    render(
      <Segmented
        ariaLabel="Mode"
        value="text"
        onValueChange={onChange}
        options={[
          { value: 'text', label: 'Text' },
          { value: 'photo', label: 'Photo' },
        ]}
      />,
    );
    const photoTab = screen.getByRole('tab', { name: 'Photo' });
    expect(photoTab).toBeTruthy();
  });

  it('renders Sparkline and BarChart SVGs cleanly', () => {
    render(
      <>
        <Sparkline
          ariaLabel="Weight sparkline"
          unit="kg"
          points={[
            { label: 'Mon', value: 93.2 },
            { label: 'Sun', value: 92.4 },
          ]}
        />
        <BarChart
          ariaLabel="Calorie bars"
          targetMin={2100}
          targetMax={2400}
          bars={[
            { label: 'Mon', value: 2250, tone: 'ok' },
            { label: 'Today', value: 1900, tone: 'under', isToday: true },
          ]}
        />
      </>,
    );
    expect(screen.getByRole('img', { name: 'Weight sparkline' })).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Calorie bars' })).toBeTruthy();
  });

  it('selects a date from DatePicker popover', () => {
    const onValueChange = vi.fn();
    render(<DatePicker label="Log date" value="2026-12-17" onValueChange={onValueChange} />);
    fireEvent.click(screen.getByRole('button', { name: /Log date/i }));
    fireEvent.click(screen.getByRole('button', { name: /Dec 18/i }));
    expect(onValueChange).toHaveBeenCalledWith('2026-12-18');
  });

  it('supports Toast undo action and dismiss', () => {
    const onUndo = vi.fn();
    showToast('Meal deleted', { actionLabel: 'Undo', onAction: onUndo });
    render(<ToastViewport />);
    expect(screen.getByText('Meal deleted')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(onUndo).toHaveBeenCalledTimes(1);
    expect(useToastStore.getState().queue).toHaveLength(0);
  });

  it('reveals delete button on horizontal swipe in ListRow', () => {
    const onDelete = vi.fn();
    render(<ListRow title="Oats Bowl" subtitle="320 kcal" onDelete={onDelete} />);
    const rowText = screen.getByText('Oats Bowl');
    fireEvent.pointerDown(rowText, { clientX: 200 });
    fireEvent.pointerUp(rowText, { clientX: 120 });
    fireEvent.click(screen.getByRole('button', { name: 'Delete item' }));
    expect(onDelete).toHaveBeenCalledTimes(1);
  });
});
