/**
 * @file Root React application shell mounting React Query, React Router, ToastViewport, and all 73 mapped routes/states.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactElement } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useSearchParams } from 'react-router-dom';
import { ToastViewport } from '../components/ui';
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
import { BodyStepsScreen, BodyWaterScreen, BodyWeightScreen } from '../features/body';
import { CreateCustomFoodScreen, FoodDetailScreen, FoodLibraryScreen } from '../features/foods';
import { InsightsScreen } from '../features/insights';
import { UnifiedLogSheet } from '../features/logging';
import { MealDetailScreen, MealsScreen } from '../features/meals';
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
import {
  AboutScreen,
  AccountScreen,
  AppearanceScreen,
  DataBackupsScreen,
  DeleteAccountScreen,
  EditProfileScreen,
  GoalsSettingsScreen,
  HelpSupportScreen,
  PrivacySecurityScreen,
  RemindersSettingsScreen,
  SendFeedbackScreen,
  SettingsHomeScreen,
  SmartLogSettingsScreen,
  UnitsPreferencesScreen,
} from '../features/settings';
import {
  CalendarHistoryScreen,
  DayDetailScreen,
  StreakMilestonesScreen,
  TodayScreen,
} from '../features/summary';
import { MaintenanceUpdateScreen, OfflineBanner, SessionExpiredScreen } from '../features/system';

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
        <OfflineBanner />
        <UnifiedLogSheet />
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
      </BrowserRouter>
    </QueryClientProvider>
  );
}
