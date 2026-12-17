/**
 * @file Root React application shell mounting React Query, React Router, ToastViewport, and all 73 mapped routes/states.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Suspense, lazy, useEffect, useState, type ReactElement } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useSearchParams } from 'react-router-dom';
import { ToastViewport } from '../components/ui';
import { getDatabase } from '../db';
import { NutriTrackApiClient } from '../lib/api-client';
import { SyncEngine } from '../sync';

const KitchenSinkScreen = lazy(() =>
  import('../dev/kitchen-sink-screen').then((m) => ({ default: m.KitchenSinkScreen })),
);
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
  bootstrapAppState,
} from '../features/auth';
import { BodyStepsScreen, BodyWaterScreen, BodyWeightScreen } from '../features/body';
import { CreateCustomFoodScreen, FoodDetailScreen, FoodLibraryScreen } from '../features/foods';
import { UnifiedLogSheet } from '../features/logging';
import { MealDetailScreen, MealsScreen } from '../features/meals';
import {
  CalendarHistoryScreen,
  DayDetailScreen,
  StreakMilestonesScreen,
  TodayScreen,
} from '../features/summary';
import { MaintenanceUpdateScreen, OfflineBanner, SessionExpiredScreen } from '../features/system';

const InsightsScreen = lazy(() =>
  import('../features/insights').then((m) => ({ default: m.InsightsScreen })),
);
const AgeGateStep = lazy(() =>
  import('../features/onboarding').then((m) => ({ default: m.AgeGateStep })),
);
const AboutYouStep = lazy(() =>
  import('../features/onboarding').then((m) => ({ default: m.AboutYouStep })),
);
const MeasurementsStep = lazy(() =>
  import('../features/onboarding').then((m) => ({ default: m.MeasurementsStep })),
);
const GoalStep = lazy(() =>
  import('../features/onboarding').then((m) => ({ default: m.GoalStep })),
);
const PaceStep = lazy(() =>
  import('../features/onboarding').then((m) => ({ default: m.PaceStep })),
);
const ActivityStep = lazy(() =>
  import('../features/onboarding').then((m) => ({ default: m.ActivityStep })),
);
const FoodPrefsStep = lazy(() =>
  import('../features/onboarding').then((m) => ({ default: m.FoodPrefsStep })),
);
const DailyRhythmStep = lazy(() =>
  import('../features/onboarding').then((m) => ({ default: m.DailyRhythmStep })),
);
const RemindersStep = lazy(() =>
  import('../features/onboarding').then((m) => ({ default: m.RemindersStep })),
);
const SmartLogSetupStep = lazy(() =>
  import('../features/onboarding').then((m) => ({ default: m.SmartLogSetupStep })),
);
const YourPlanStep = lazy(() =>
  import('../features/onboarding').then((m) => ({ default: m.YourPlanStep })),
);
const AllSetStep = lazy(() =>
  import('../features/onboarding').then((m) => ({ default: m.AllSetStep })),
);
const CoachMarkTourOverlay = lazy(() =>
  import('../features/onboarding').then((m) => ({ default: m.CoachMarkTourOverlay })),
);
const SettingsHomeScreen = lazy(() =>
  import('../features/settings').then((m) => ({ default: m.SettingsHomeScreen })),
);
const EditProfileScreen = lazy(() =>
  import('../features/settings').then((m) => ({ default: m.EditProfileScreen })),
);
const GoalsSettingsScreen = lazy(() =>
  import('../features/settings').then((m) => ({ default: m.GoalsSettingsScreen })),
);
const UnitsPreferencesScreen = lazy(() =>
  import('../features/settings').then((m) => ({ default: m.UnitsPreferencesScreen })),
);
const RemindersSettingsScreen = lazy(() =>
  import('../features/settings').then((m) => ({ default: m.RemindersSettingsScreen })),
);
const AppearanceScreen = lazy(() =>
  import('../features/settings').then((m) => ({ default: m.AppearanceScreen })),
);
const SmartLogSettingsScreen = lazy(() =>
  import('../features/settings').then((m) => ({ default: m.SmartLogSettingsScreen })),
);
const DataBackupsScreen = lazy(() =>
  import('../features/settings').then((m) => ({ default: m.DataBackupsScreen })),
);
const PrivacySecurityScreen = lazy(() =>
  import('../features/settings').then((m) => ({ default: m.PrivacySecurityScreen })),
);
const AccountScreen = lazy(() =>
  import('../features/settings').then((m) => ({ default: m.AccountScreen })),
);
const DeleteAccountScreen = lazy(() =>
  import('../features/settings').then((m) => ({ default: m.DeleteAccountScreen })),
);
const HelpSupportScreen = lazy(() =>
  import('../features/settings').then((m) => ({ default: m.HelpSupportScreen })),
);
const AboutScreen = lazy(() =>
  import('../features/settings').then((m) => ({ default: m.AboutScreen })),
);
const SendFeedbackScreen = lazy(() =>
  import('../features/settings').then((m) => ({ default: m.SendFeedbackScreen })),
);

function TodayRoute(): ReactElement {
  const [params, setParams] = useSearchParams();
  const showTour = params.get('tour') === '1';

  return (
    <>
      <TodayScreen />
      {showTour ? (
        <CoachMarkTourOverlay
          onFinish={() => {
            params.delete('tour');
            setParams(params, { replace: true });
          }}
        />
      ) : null}
    </>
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
            networkMode: 'always',
            retry: 1,
            staleTime: 30_000,
          },
          mutations: {
            networkMode: 'always',
          },
        },
      }),
  );

  useEffect(() => {
    // Only start background sync lifecycle outside Vitest/SSR unit tests.
    if (import.meta.env.MODE === 'test') return;
    let engine: SyncEngine | null = null;
    let cancelled = false;

    void Promise.all([bootstrapAppState(), getDatabase()]).then(([, db]) => {
      if (cancelled) return;
      engine = new SyncEngine(db, new NutriTrackApiClient());
      engine.start();
    });

    return () => {
      cancelled = true;
      engine?.stop();
    };
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ToastViewport />
        <OfflineBanner />
        <UnifiedLogSheet />
        <Suspense fallback={null}>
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
            <Route path="/session-expired" element={<SessionExpiredScreen />} />
            <Route path="/maintenance" element={<MaintenanceUpdateScreen />} />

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

            <Route path="/today" element={<TodayRoute />} />
            <Route path="/meals" element={<MealsScreen />} />
            <Route path="/meals/:id" element={<MealDetailScreen />} />
            <Route path="/foods" element={<FoodLibraryScreen />} />
            <Route path="/foods/new" element={<CreateCustomFoodScreen />} />
            <Route path="/foods/:id" element={<FoodDetailScreen />} />
            <Route path="/body" element={<BodyWeightScreen />} />
            <Route path="/body/water" element={<BodyWaterScreen />} />
            <Route path="/body/steps" element={<BodyStepsScreen />} />
            <Route path="/insights" element={<InsightsScreen />} />
            <Route path="/history" element={<CalendarHistoryScreen />} />
            <Route path="/history/:date" element={<DayDetailScreen />} />
            <Route path="/streak" element={<StreakMilestonesScreen />} />

            <Route path="/settings" element={<SettingsHomeScreen />} />
            <Route path="/settings/profile" element={<EditProfileScreen />} />
            <Route path="/settings/goals" element={<GoalsSettingsScreen />} />
            <Route path="/settings/units" element={<UnitsPreferencesScreen />} />
            <Route path="/settings/reminders" element={<RemindersSettingsScreen />} />
            <Route path="/settings/appearance" element={<AppearanceScreen />} />
            <Route path="/settings/smart-log" element={<SmartLogSettingsScreen />} />
            <Route path="/settings/data" element={<DataBackupsScreen />} />
            <Route path="/settings/privacy" element={<PrivacySecurityScreen />} />
            <Route path="/settings/account" element={<AccountScreen />} />
            <Route path="/settings/delete-account" element={<DeleteAccountScreen />} />
            <Route path="/settings/help" element={<HelpSupportScreen />} />
            <Route path="/settings/about" element={<AboutScreen />} />
            <Route path="/settings/feedback" element={<SendFeedbackScreen />} />

            {import.meta.env.DEV ? (
              <Route path="/__kitchen-sink" element={<KitchenSinkScreen />} />
            ) : null}
            <Route path="*" element={<Navigate to="/splash" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
