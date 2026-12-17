/**
 * @file Public barrel export for the `auth` feature.
 */
export {
  bootstrapAppState,
  finalizeAuthenticatedSession,
  startLocalOnlySession,
  useAuthStore,
} from './hooks/use-auth';
export {
  CheckEmailScreen,
  ContinueLocalScreen,
  ForgotPasswordScreen,
  LogInScreen,
  LogOutConfirmDialog,
  ResetPasswordScreen,
  SignUpScreen,
  SignedOutScreen,
  SplashScreen,
  VerifyEmailScreen,
  WelcomeScreen,
} from './screens/auth-screens';
export type { ActiveSessionState } from './services/auth-client-service';
