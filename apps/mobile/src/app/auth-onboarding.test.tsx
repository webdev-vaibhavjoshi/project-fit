/**
 * @file Integration tests for Auth screens (Welcome, SignUp validation) and Onboarding flow.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { SignUpScreen, WelcomeScreen } from '../features/auth';
import { AgeGateStep, YourPlanStep, useOnboardingStore } from '../features/onboarding';

describe('Auth & Onboarding flows', () => {
  it('renders WelcomeScreen with Create account, Log in, and Continue without account', () => {
    render(
      <MemoryRouter>
        <WelcomeScreen />
      </MemoryRouter>,
    );
    expect(screen.getByRole('button', { name: 'Create free account' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Log in' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Continue without account' })).toBeTruthy();
  });

  it('shows 2.8 inline validation errors on SignUpScreen submit with empty fields', async () => {
    render(
      <MemoryRouter>
        <SignUpScreen />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    const alerts = await screen.findAllByRole('alert');
    expect(alerts.length).toBeGreaterThanOrEqual(2);
  });

  it('enforces 18+ age gate and renders live clinical calorie calculation in YourPlanStep', () => {
    const { rerender } = render(
      <MemoryRouter>
        <AgeGateStep />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'I am under 18' }));
    expect(screen.getByText(/Guardian or clinician guidance needed/i)).toBeTruthy();

    useOnboardingStore.getState().update({
      displayName: 'Aarav',
      sex: 'male',
      heightCm: 176,
      currentWeightKg: 95,
      targetWeightKg: 75,
      goalType: 'lose',
      pacePreset: 'moderate',
      activityLevel: 'moderate',
    });

    rerender(
      <MemoryRouter>
        <YourPlanStep />
      </MemoryRouter>,
    );
    expect(screen.getByText(/Your custom plan/i)).toBeTruthy();
    expect(screen.getAllByText(/kcal/i).length).toBeGreaterThanOrEqual(1);
  });
});
