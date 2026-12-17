/**
 * @file Root React application shell mounting React Query, React Router, ToastViewport, and Auth/Onboarding routes.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactElement } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import { HeaderBar, PageShell } from '../components/layout';
import { Card, ToastViewport } from '../components/ui';
import { KitchenSinkScreen } from '../dev/kitchen-sink-screen';
import {
  CheckEmailScreen,
  ContinueLocalScreen,
  ForgotPasswordScreen,
  LogInScreen,
  ResetPasswordScreen,
  SignUpScreen,
  SignedOutScreen,
  SplashScreen,
  VerifyEmailScreen,
  WelcomeScreen,
} from '../features/auth';
import {
  AboutYouStep,
  ActivityStep,
  AgeGateStep,
  AllSetStep,
  CoachMarkTourOverlay,
  DailyRhythmStep,
  FoodPrefsStep,
  GoalStep,
  MeasurementsStep,
  PaceStep,
  RemindersStep,
  SmartLogSetupStep,
  YourPlanStep,
} from '../features/onboarding';

function TodayStubScreen(): ReactElement {
  const [showTour, setShowTour] = useState(
    typeof window !== 'undefined' && window.location.search.includes('tour=1'),
  );
  return (
    <PageShell>
      <HeaderBar title="Today" subtitle="Dashboard ready for Phase 6" />
      <Card className="flex flex-col gap-2">
        <p className="text-sm font-medium text-ink">
          Auth &amp; Onboarding active. Phase 6 will mount full Today, Meals, Body &amp; Insights
          tabs.
        </p>
        {import.meta.env.DEV ? (
          <Link
            to="/__kitchen-sink"
            className="inline-flex min-h-[44px] items-center text-xs font-semibold text-primary underline underline-offset-2"
          >
            Open /__kitchen-sink UI gallery
          </Link>
        ) : null}
      </Card>
      {showTour ? <CoachMarkTourOverlay onFinish={() => setShowTour(false)} /> : null}
    </PageShell>
  );
}

/**
 * Root application component mounted at app startup.
 */
export function App(): ReactElement {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: 1,
            staleTime: 30_000,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ToastViewport />
        <Routes>
          <Route path="/" element={<SplashScreen />} />
          <Route path="/splash" element={<SplashScreen />} />
          <Route path="/welcome" element={<WelcomeScreen />} />
          <Route path="/auth/signup" element={<SignUpScreen />} />
          <Route path="/auth/login" element={<LogInScreen />} />
          <Route path="/auth/forgot-password" element={<ForgotPasswordScreen />} />
          <Route path="/auth/check-email" element={<CheckEmailScreen />} />
          <Route path="/auth/reset-password" element={<ResetPasswordScreen />} />
          <Route path="/auth/verify-email" element={<VerifyEmailScreen />} />
          <Route path="/auth/local-only" element={<ContinueLocalScreen />} />
          <Route path="/signed-out" element={<SignedOutScreen />} />

          <Route path="/onboarding/age-gate" element={<AgeGateStep />} />
          <Route path="/onboarding/about-you" element={<AboutYouStep />} />
          <Route path="/onboarding/measurements" element={<MeasurementsStep />} />
          <Route path="/onboarding/goal" element={<GoalStep />} />
          <Route path="/onboarding/pace" element={<PaceStep />} />
          <Route path="/onboarding/activity" element={<ActivityStep />} />
          <Route path="/onboarding/food-prefs" element={<FoodPrefsStep />} />
          <Route path="/onboarding/rhythm" element={<DailyRhythmStep />} />
          <Route path="/onboarding/reminders" element={<RemindersStep />} />
          <Route path="/onboarding/smart-log" element={<SmartLogSetupStep />} />
          <Route path="/onboarding/plan" element={<YourPlanStep />} />
          <Route path="/onboarding/all-set" element={<AllSetStep />} />

          <Route path="/today" element={<TodayStubScreen />} />
          {import.meta.env.DEV ? (
            <Route path="/__kitchen-sink" element={<KitchenSinkScreen />} />
          ) : null}
          <Route path="*" element={<Navigate to="/splash" replace />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
