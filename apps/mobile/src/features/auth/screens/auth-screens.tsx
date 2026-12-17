/**
 * @file Auth flow screens (1.1 Splash, 1.2 Welcome, 2.1-2.8 Auth & Validation, 7.12-7.13 Log out).
 */
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ErrorCode,
  forgotPasswordSchema,
  resetPasswordSchema,
  signUpSchema,
  toAppError,
} from '@nutritrack/shared';
import { Eye, EyeOff, KeyRound, Mail, ShieldCheck, Sparkles, WifiOff } from 'lucide-react';
import { useEffect, useState, type ReactElement } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { HeaderBar, PageShell } from '../../../components/layout';
import {
  ApiServerCard,
  Banner,
  Button,
  Card,
  Dialog,
  IconButton,
  Input,
  showToast,
} from '../../../components/ui';
import { getApiBaseUrl } from '../../../lib/api-base-url';
import { mapErrorToUi } from '../../../lib/error-mapper';
import {
  bootstrapAppState,
  confirmPasswordReset,
  finalizeAuthenticatedSession,
  loginAccount,
  logoutAccount,
  requestPasswordReset,
  signUpAccount,
  startLocalOnlySession,
  useAuthStore,
  verifySignUpOtp,
} from '../hooks/use-auth';

const loginFormSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

const otpFormSchema = z.object({
  code: z.string().regex(/^\d{6}$/, 'Enter the 6-digit verification code'),
});

function mapAuthError(err: unknown): string {
  const appErr = toAppError(err);
  if (appErr.code === ErrorCode.OFFLINE) {
    return `Cannot reach API server (${getApiBaseUrl()}). Tap "Change API URL" below to enter your computer's LAN URL (e.g. http://172.16.22.60:4000), or go back and tap "Continue without account".`;
  }
  return mapErrorToUi(err).description;
}

/**
 * 1.1 Splash screen booting SQLite, IndexedDB migration, and routing cleanly.
 */
export function SplashScreen(): ReactElement {
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(async () => {
      try {
        const { session, onboarded } = await bootstrapAppState();
        if (!active) return;
        if (!session) navigate('/welcome', { replace: true });
        else if (!onboarded) navigate('/onboarding/age-gate', { replace: true });
        else navigate('/today', { replace: true });
      } catch {
        if (active) navigate('/welcome', { replace: true });
      }
    }, 150);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [navigate]);

  return (
    <main className="safe-top safe-bottom mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-page-margin text-center">
      <div className="cobalt-card flex h-24 w-24 items-center justify-center rounded-card animate-cobalt-enter">
        <Sparkles className="h-10 w-10 text-primary" aria-hidden="true" />
      </div>
      <h1 className="mt-5 font-display text-3xl font-extrabold tracking-tight text-ink">
        NutriTrack AI
      </h1>
      <p className="mt-1.5 text-sm text-ink-muted">Offline-first nutrition &amp; weight clarity</p>
    </main>
  );
}

/**
 * 1.2 Welcome screen offering account sign-up, log in, or local-only mode.
 */
export function WelcomeScreen(): ReactElement {
  const navigate = useNavigate();

  return (
    <PageShell className="flex flex-col justify-between gap-6">
      <div className="flex flex-col gap-5 pt-4">
        <div className="flex items-center gap-3">
          <div className="cobalt-card flex h-12 w-12 items-center justify-center rounded-md">
            <Sparkles className="h-6 w-6 text-primary" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-primary">NutriTrack AI</p>
            <p className="text-xs text-ink-muted">Clinical math · Private local storage</p>
          </div>
        </div>

        <Card className="flex flex-col gap-4">
          <h1 className="font-display text-3xl font-extrabold leading-tight tracking-tight text-ink">
            Track food, body &amp; trends effortlessly.
          </h1>
          <p className="text-sm leading-relaxed text-ink-muted">
            Log Indian &amp; global meals offline from a built-in food library, scan photos with
            your own Gemini key, and sync securely when you want.
          </p>
          <div className="cobalt-panel flex flex-col gap-2.5 rounded-md p-3.5 text-xs text-ink">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <span>Encrypted SQLite on-device · your Gemini key stays in Keystore</span>
            </div>
            <div className="flex items-center gap-2">
              <WifiOff className="h-4 w-4 shrink-0 text-water" aria-hidden="true" />
              <span>Works 100% offline with unlimited days &amp; Excel/JSON export</span>
            </div>
          </div>
        </Card>
      </div>

      <div className="flex flex-col gap-3">
        <Button size="lg" fullWidth onClick={() => navigate('/auth/signup')}>
          Create free account
        </Button>
        <Button size="lg" variant="secondary" fullWidth onClick={() => navigate('/auth/login')}>
          Log in
        </Button>
        <Button variant="ghost" fullWidth onClick={() => navigate('/auth/local-only')}>
          Continue without account
        </Button>
      </div>
    </PageShell>
  );
}

/**
 * 2.1 Sign Up screen with 2.8 inline Zod validation feedback.
 */
export function SignUpScreen(): ReactElement {
  const navigate = useNavigate();
  const setPendingEmail = useAuthStore((s) => s.setPendingEmail);
  const [showPw, setShowPw] = useState(false);
  const [serverErr, setServerErr] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof signUpSchema>>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { displayName: '', email: '', password: '' },
  });

  const onSubmit = async (values: z.infer<typeof signUpSchema>): Promise<void> => {
    setServerErr(null);
    try {
      await signUpAccount(values);
      setPendingEmail(values.email);
      showToast('Verification code sent to your email', { tone: 'success' });
      navigate('/auth/verify-email');
    } catch (err) {
      setServerErr(mapAuthError(err));
    }
  };

  return (
    <PageShell>
      <HeaderBar
        title="Create account"
        subtitle="Sync across devices securely"
        onBack={() => navigate('/welcome')}
      />
      <Card>
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
          {serverErr ? (
            <Banner tone="danger" title="Sign up failed" description={serverErr} />
          ) : null}
          <Input
            label="Full name"
            placeholder="Aarav Patel"
            error={errors.displayName?.message}
            {...register('displayName')}
          />
          <Input
            label="Email"
            type="email"
            placeholder="you@example.com"
            leftAdornment={<Mail className="h-4 w-4" aria-hidden="true" />}
            error={errors.email?.message}
            {...register('email')}
          />
          <Input
            label="Password"
            type={showPw ? 'text' : 'password'}
            placeholder="Minimum 8 characters"
            error={errors.password?.message}
            rightAdornment={
              <IconButton
                variant="ghost"
                aria-label={showPw ? 'Hide password' : 'Show password'}
                onClick={() => setShowPw((v) => !v)}
                icon={showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              />
            }
            {...register('password')}
          />
          <Button type="submit" size="lg" fullWidth loading={isSubmitting}>
            Create account
          </Button>
          <p className="text-center text-xs text-ink-muted">
            Already have an account?{' '}
            <Link to="/auth/login" className="font-semibold text-primary underline">
              Log in
            </Link>
          </p>
        </form>
      </Card>
      <div className="mt-3">
        <ApiServerCard collapsible />
      </div>
    </PageShell>
  );
}

/**
 * 2.2 Log In screen with Argon2id session exchange + 2.8 inline validation.
 */
export function LogInScreen(): ReactElement {
  const navigate = useNavigate();
  const [showPw, setShowPw] = useState(false);
  const [serverErr, setServerErr] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof loginFormSchema>>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (values: z.infer<typeof loginFormSchema>): Promise<void> => {
    setServerErr(null);
    try {
      const session = await loginAccount(values);
      const { onboarded } = await finalizeAuthenticatedSession(session);
      showToast('Signed in', { tone: 'success' });
      navigate(onboarded ? '/today' : '/onboarding/age-gate', { replace: true });
    } catch (err) {
      setServerErr(mapAuthError(err));
    }
  };

  return (
    <PageShell>
      <HeaderBar
        title="Welcome back"
        subtitle="Sign in to sync your logs"
        onBack={() => navigate('/welcome')}
      />
      <Card>
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
          {serverErr ? (
            <Banner tone="danger" title="Sign in failed" description={serverErr} />
          ) : null}
          <Input
            label="Email"
            type="email"
            placeholder="you@example.com"
            error={errors.email?.message}
            {...register('email')}
          />
          <Input
            label="Password"
            type={showPw ? 'text' : 'password'}
            placeholder="Enter your password"
            error={errors.password?.message}
            rightAdornment={
              <IconButton
                variant="ghost"
                aria-label={showPw ? 'Hide password' : 'Show password'}
                onClick={() => setShowPw((v) => !v)}
                icon={showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              />
            }
            {...register('password')}
          />
          <div className="flex justify-end">
            <Link
              to="/auth/forgot-password"
              className="text-xs font-semibold text-primary underline"
            >
              Forgot password?
            </Link>
          </div>
          <Button type="submit" size="lg" fullWidth loading={isSubmitting}>
            Log in
          </Button>
        </form>
      </Card>
      <div className="mt-3">
        <ApiServerCard collapsible />
      </div>
    </PageShell>
  );
}

/**
 * 2.3 Forgot password email request screen.
 */
export function ForgotPasswordScreen(): ReactElement {
  const navigate = useNavigate();
  const setPendingEmail = useAuthStore((s) => s.setPendingEmail);
  const [serverErr, setServerErr] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof forgotPasswordSchema>>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = async (values: z.infer<typeof forgotPasswordSchema>): Promise<void> => {
    setServerErr(null);
    try {
      await requestPasswordReset(values.email);
      setPendingEmail(values.email);
      navigate('/auth/check-email');
    } catch (err) {
      setServerErr(mapAuthError(err));
    }
  };

  return (
    <PageShell>
      <HeaderBar
        title="Reset password"
        subtitle="We'll email a 6-digit code"
        onBack={() => navigate('/auth/login')}
      />
      <Card>
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
          {serverErr ? (
            <Banner tone="danger" title="Request failed" description={serverErr} />
          ) : null}
          <Input
            label="Account email"
            type="email"
            placeholder="you@example.com"
            error={errors.email?.message}
            {...register('email')}
          />
          <Button type="submit" size="lg" fullWidth loading={isSubmitting}>
            Send reset code
          </Button>
        </form>
      </Card>
    </PageShell>
  );
}

/**
 * 2.4 Check your email confirmation screen.
 */
export function CheckEmailScreen(): ReactElement {
  const navigate = useNavigate();
  const pendingEmail = useAuthStore((s) => s.pendingEmail);

  return (
    <PageShell>
      <HeaderBar title="Check your email" onBack={() => navigate('/auth/forgot-password')} />
      <Card className="flex flex-col items-center gap-4 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/15 text-primary">
          <Mail className="h-7 w-7" aria-hidden="true" />
        </div>
        <p className="text-sm text-ink-muted">
          If an account exists for{' '}
          <strong className="text-ink">{pendingEmail ?? 'your email'}</strong>, a 6-digit code
          expires in 10 minutes.
        </p>
        <Button fullWidth onClick={() => navigate('/auth/reset-password')}>
          Enter reset code
        </Button>
      </Card>
    </PageShell>
  );
}

/**
 * 2.5 Reset password form validating 6-digit OTP and new password.
 */
export function ResetPasswordScreen(): ReactElement {
  const navigate = useNavigate();
  const pendingEmail = useAuthStore((s) => s.pendingEmail);
  const [serverErr, setServerErr] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof resetPasswordSchema>>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { email: pendingEmail ?? '', code: '', newPassword: '' },
  });

  const onSubmit = async (values: z.infer<typeof resetPasswordSchema>): Promise<void> => {
    setServerErr(null);
    try {
      await confirmPasswordReset(values);
      showToast('Password updated. Please log in.', { tone: 'success' });
      navigate('/auth/login', { replace: true });
    } catch (err) {
      setServerErr(mapAuthError(err));
    }
  };

  return (
    <PageShell>
      <HeaderBar title="Set new password" onBack={() => navigate('/auth/login')} />
      <Card>
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
          {serverErr ? <Banner tone="danger" title="Reset failed" description={serverErr} /> : null}
          <Input label="Email" type="email" error={errors.email?.message} {...register('email')} />
          <Input
            label="6-digit code"
            inputMode="numeric"
            maxLength={6}
            error={errors.code?.message}
            {...register('code')}
          />
          <Input
            label="New password"
            type="password"
            error={errors.newPassword?.message}
            {...register('newPassword')}
          />
          <Button type="submit" size="lg" fullWidth loading={isSubmitting}>
            Update password
          </Button>
        </form>
      </Card>
    </PageShell>
  );
}

/**
 * 2.6 Verify email 6-digit OTP screen.
 */
export function VerifyEmailScreen(): ReactElement {
  const navigate = useNavigate();
  const pendingEmail = useAuthStore((s) => s.pendingEmail);
  const [serverErr, setServerErr] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof otpFormSchema>>({
    resolver: zodResolver(otpFormSchema),
    defaultValues: { code: '' },
  });

  const onSubmit = async (values: z.infer<typeof otpFormSchema>): Promise<void> => {
    if (!pendingEmail) {
      setServerErr('Missing email address. Return to Sign up.');
      return;
    }
    setServerErr(null);
    try {
      const session = await verifySignUpOtp({ email: pendingEmail, code: values.code });
      const { onboarded } = await finalizeAuthenticatedSession(session);
      showToast('Email verified!', { tone: 'success' });
      navigate(onboarded ? '/today' : '/onboarding/age-gate', { replace: true });
    } catch (err) {
      setServerErr(mapAuthError(err));
    }
  };

  return (
    <PageShell>
      <HeaderBar
        title="Verify email"
        subtitle={pendingEmail ?? 'Enter your 6-digit code'}
        onBack={() => navigate('/auth/signup')}
      />
      <Card>
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
          {serverErr ? (
            <Banner tone="danger" title="Verification error" description={serverErr} />
          ) : null}
          <Input
            label="Verification code"
            inputMode="numeric"
            maxLength={6}
            placeholder="123456"
            leftAdornment={<KeyRound className="h-4 w-4" aria-hidden="true" />}
            error={errors.code?.message}
            {...register('code')}
          />
          <Button type="submit" size="lg" fullWidth loading={isSubmitting}>
            Verify &amp; continue
          </Button>
        </form>
      </Card>
    </PageShell>
  );
}

/**
 * 2.7 Continue without account screen activating offline encrypted local-only storage.
 */
export function ContinueLocalScreen(): ReactElement {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [localErr, setLocalErr] = useState<string | null>(null);

  const handleStartLocal = async (): Promise<void> => {
    setBusy(true);
    setLocalErr(null);
    try {
      const { onboarded } = await startLocalOnlySession();
      navigate(onboarded ? '/today' : '/onboarding/age-gate', { replace: true });
    } catch (err) {
      setLocalErr(mapErrorToUi(err).description);
    } finally {
      setBusy(false);
    }
  };

  return (
    <PageShell>
      <HeaderBar
        title="Local-only mode"
        subtitle="No account needed"
        onBack={() => navigate('/welcome')}
      />
      <Card className="flex flex-col gap-4">
        {localErr ? (
          <Banner tone="danger" title="Local storage error" description={localErr} />
        ) : null}
        <p className="text-sm leading-relaxed text-ink">
          All meals, weights, steps, water, and goals stay inside encrypted SQLite on this device.
          You can create an account later anytime without losing history.
        </p>
        <Banner
          tone="info"
          title="Backups are up to you in local mode"
          description="Use Settings -> Data & backups to export Excel or JSON snapshots regularly."
        />
        <Button size="lg" fullWidth loading={busy} onClick={handleStartLocal}>
          Start locally
        </Button>
      </Card>
    </PageShell>
  );
}

/**
 * 7.12 Confirmation dialog before signing out.
 */
export function LogOutConfirmDialog({
  open,
  onOpenChange,
  onConfirmed,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirmed: () => void;
}): ReactElement {
  const [busy, setBusy] = useState(false);

  const handleLogout = async (): Promise<void> => {
    setBusy(true);
    try {
      await logoutAccount();
      useAuthStore.getState().setSession(null);
      onOpenChange(false);
      onConfirmed();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Log out?"
      description="Local SQLite records stay safe on this device; sync pauses until you sign back in."
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant="danger" loading={busy} onClick={handleLogout}>
            Log out
          </Button>
        </>
      }
    >
      <p className="text-xs text-ink-muted">
        Any unpushed outbox changes will wait until next sign in.
      </p>
    </Dialog>
  );
}

/**
 * 7.13 Signed-out landing state with fast re-entry actions.
 */
export function SignedOutScreen(): ReactElement {
  const navigate = useNavigate();

  return (
    <PageShell className="flex flex-col justify-center">
      <Card className="flex flex-col items-center gap-4 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/15 text-primary">
          <Sparkles className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="font-display text-2xl font-extrabold text-ink">You are signed out</h1>
        <p className="text-xs text-ink-muted">Sign back in to sync or continue locally.</p>
        <Button fullWidth onClick={() => navigate('/auth/login', { replace: true })}>
          Log in
        </Button>
        <Button
          variant="secondary"
          fullWidth
          onClick={() => navigate('/welcome', { replace: true })}
        >
          Back to Welcome
        </Button>
      </Card>
    </PageShell>
  );
}
