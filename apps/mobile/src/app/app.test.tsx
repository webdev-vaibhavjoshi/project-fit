/**
 * @file Smoke test for root NutriTrack AI router mounting SplashScreen cleanly.
 */
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { App } from './app';

describe('App shell', () => {
  it('renders NutriTrack AI splash screen at root', () => {
    render(<App />);
    expect(screen.getByText('NutriTrack AI')).toBeTruthy();
  });
});
