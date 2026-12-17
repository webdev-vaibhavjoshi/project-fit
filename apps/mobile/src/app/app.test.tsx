/**
 * @file Smoke test for the root NutriTrack AI shell.
 */
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { App } from './app';

describe('App shell', () => {
  it('renders NutriTrack AI heading', () => {
    render(<App />);
    expect(screen.getByText('Cobalt Glass Foundation')).toBeTruthy();
  });
});
