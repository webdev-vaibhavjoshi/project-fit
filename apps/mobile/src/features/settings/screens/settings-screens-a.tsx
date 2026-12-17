/**
 * @file Settings screens 7.1-7.7 (Home, Edit Profile, Goals, Units, Reminders, Appearance, Smart Log).
 */
import {
  Bell,
  ChevronRight,
  Database,
  HelpCircle,
  Info,
  KeyRound,
  LogOut,
  MessageSquare,
  Palette,
  Scale,
  Shield,
  Sliders,
  Sparkles,
  User,
} from 'lucide-react';
import { useEffect, useState, type ReactElement } from 'react';
import { useNavigate } from 'react-router-dom';
import { HeaderBar, MainTabDock, PageShell } from '../../../components/layout';
import {
  Avatar,
  Badge,
  Banner,
  Button,
  Card,
  Chip,
  Input,
  ListRow,
  NumberField,
  Segmented,
  Switch,
  showToast,
} from '../../../components/ui';
import { useThemeStore, type ThemePreference } from '../../../lib/theme-store';
import { LogOutConfirmDialog, useAuthStore } from '../../auth';
import { NotificationDeniedBanner } from '../../system';
import {
  checkOrRequestReminderPermission,
  computeAutoGoalFromProfile,
  getSecret,
  removeSecret,
  setSecret,
  testGeminiConnection,
  useSaveGoalMutation,
  useSaveProfileMutation,
  useSettingsBundle,
  useUpdateSettingsMutation,
} from '../hooks/use-settings';

/**
 * 7.1 Settings Home navigation hub.
 */
export function SettingsHomeScreen(): ReactElement {
  const navigate = useNavigate();
  const session = useAuthStore((s) => s.session);
  const { data } = useSettingsBundle();
  const [logoutOpen, setLogoutOpen] = useState(false);

  const displayName = data?.profile?.displayName ?? 'NutriTrack User';
  const rows = [
    {
      path: '/settings/profile',
      title: 'Edit profile',
      sub: 'Demographics, height & activity',
      Icon: User,
    },
    {
      path: '/settings/goals',
      title: 'Goals & targets',
      sub: 'Manual overrides or auto-recalculate',
      Icon: Sliders,
    },
    {
      path: '/settings/units',
      title: 'Units & layout',
      sub: 'kg/lb, L/ml/oz, Rich/Compact',
      Icon: Scale,
    },
    {
      path: '/settings/appearance',
      title: 'Appearance',
      sub: 'Light, Dark & System theme',
      Icon: Palette,
    },
    {
      path: '/settings/reminders',
      title: 'Reminders',
      sub: 'Local meal, water & weight alerts',
      Icon: Bell,
    },
    {
      path: '/settings/smart-log',
      title: 'Smart Log & Gemini AI',
      sub: 'Free AI Studio key in Keystore',
      Icon: Sparkles,
    },
    {
      path: '/settings/data',
      title: 'Data & backups',
      sub: '3-tab Excel export, JSON backup/restore',
      Icon: Database,
    },
    {
      path: '/settings/privacy',
      title: 'Privacy & security',
      sub: 'App lock, Keystore & DPDP controls',
      Icon: Shield,
    },
    {
      path: '/settings/account',
      title: 'Account & sync',
      sub: session?.isGuest ? 'Local-only guest mode' : (session?.email ?? 'Manage account'),
      Icon: KeyRound,
    },
    {
      path: '/settings/help',
      title: 'Help & FAQ',
      sub: 'Formulas, offline DB & setup guide',
      Icon: HelpCircle,
    },
    {
      path: '/settings/feedback',
      title: 'Send feedback',
      sub: 'Report bugs or request features',
      Icon: MessageSquare,
    },
    {
      path: '/settings/about',
      title: 'About NutriTrack AI',
      sub: 'Version 2.0.0 · Cobalt Glass',
      Icon: Info,
    },
  ];

  return (
    <PageShell bottomDock={<MainTabDock activeTab="settings" />}>
      <HeaderBar title="Settings" />
      <div className="flex flex-col gap-3">
        <Card className="flex items-center gap-3">
          <Avatar name={displayName} size="lg" />
          <div className="min-w-0 flex-1">
            <h2 className="truncate font-display text-lg font-extrabold text-ink">{displayName}</h2>
            <p className="truncate text-xs text-ink-muted">
              {session?.isGuest ? 'Local-only mode' : (session?.email ?? 'NutriTrack Profile')}
            </p>
          </div>
          <Badge tone={session?.isGuest ? 'neutral' : 'primary'}>
            {session?.isGuest ? 'Offline' : 'Synced'}
          </Badge>
        </Card>

        <div className="flex flex-col gap-2">
          {rows.map(({ path, title, sub, Icon }) => (
            <ListRow
              key={path}
              title={title}
              subtitle={sub}
              leading={<Icon className="h-4 w-4 text-primary" aria-hidden="true" />}
              trailing={<ChevronRight className="h-4 w-4 text-ink-muted" aria-hidden="true" />}
              onPress={() => navigate(path)}
            />
          ))}
        </div>

        <Button
          variant="secondary"
          fullWidth
          leftIcon={<LogOut className="h-4 w-4" />}
          onClick={() => setLogoutOpen(true)}
        >
          Log out
        </Button>
      </div>

      <LogOutConfirmDialog
        open={logoutOpen}
        onOpenChange={setLogoutOpen}
        onConfirmed={() => navigate('/signed-out', { replace: true })}
      />
    </PageShell>
  );
}

/**
 * 7.2 Edit Profile screen.
 */
export function EditProfileScreen(): ReactElement {
  const navigate = useNavigate();
  const { data } = useSettingsBundle();
  const saveMut = useSaveProfileMutation();

  const [name, setName] = useState<string | null>(null);
  const [height, setHeight] = useState<string | null>(null);

  const curName = name ?? data?.profile?.displayName ?? '';
  const curHeight = height ?? String(data?.profile?.heightCm ?? 175);

  return (
    <PageShell>
      <HeaderBar title="Edit profile" onBack={() => navigate('/settings')} />
      <Card className="flex flex-col gap-3.5">
        <Input label="Display name" value={curName} onChange={(e) => setName(e.target.value)} />
        <NumberField
          label="Height"
          unit="cm"
          value={curHeight}
          onValueChange={setHeight}
          showSteppers
          min={90}
          max={260}
        />
        <Button
          fullWidth
          size="lg"
          loading={saveMut.isPending}
          onClick={async () => {
            const p = data?.profile;
            await saveMut.mutateAsync({
              displayName: curName.trim() || 'NutriTrack User',
              sex: p?.sex ?? 'male',
              birthDate: p?.birthDate ?? '1996-05-14',
              heightCm: Math.max(90, Math.min(260, Number(curHeight) || 175)),
              activityLevel: p?.activityLevel ?? 'moderate',
              dietPreference: p?.dietPreference ?? 'Standard',
              cuisineFocus: p?.cuisineFocus ?? 'Indian / Homemade',
            });
            navigate('/settings');
          }}
        >
          Save profile
        </Button>
      </Card>
    </PageShell>
  );
}

/**
 * 7.3 Goals Settings screen with manual overrides and Reset to Auto button.
 */
export function GoalsSettingsScreen(): ReactElement {
  const navigate = useNavigate();
  const { data } = useSettingsBundle();
  const saveGoal = useSaveGoalMutation();
  const g = data?.goal;

  const [edits, setEdits] = useState<Record<string, string>>({});
  const val = (key: string, fallback: number): string => edits[key] ?? String(fallback);

  const handleSave = async (): Promise<void> => {
    await saveGoal.mutateAsync({
      goalType: g?.goalType ?? 'lose',
      startWeightKg: g?.startWeightKg ?? 85,
      targetWeightKg: Number(val('targetWt', g?.targetWeightKg ?? 75)),
      kcalMin: Math.round(Number(val('kcalMin', g?.kcalMin ?? 2200))),
      kcalMax: Math.round(Number(val('kcalMax', g?.kcalMax ?? 2450))),
      proteinG: Math.round(Number(val('protein', g?.proteinG ?? 150))),
      carbsG: Math.round(Number(val('carbs', g?.carbsG ?? 250))),
      fatG: Math.round(Number(val('fat', g?.fatG ?? 70))),
      waterL: Number(val('water', g?.waterL ?? 3.5)),
      stepsTarget: Math.round(Number(val('steps', g?.stepsTarget ?? 10000))),
      weeklyPaceMinKg: g?.weeklyPaceMinKg ?? 0.5,
      weeklyPaceMaxKg: g?.weeklyPaceMaxKg ?? 0.9,
      isManualOverride: true,
    });
  };

  const handleResetAuto = async (): Promise<void> => {
    const p = data?.profile;
    const latestWt = data?.todayRollup?.weightKg ?? g?.startWeightKg ?? 85;
    const auto = computeAutoGoalFromProfile({
      sex: p?.sex ?? 'male',
      birthDate: p?.birthDate ?? '1996-05-14',
      heightCm: p?.heightCm ?? 175,
      currentWeightKg: latestWt,
      targetWeightKg: Number(val('targetWt', g?.targetWeightKg ?? 75)),
      activityLevel: p?.activityLevel ?? 'moderate',
      goalType: g?.goalType ?? 'lose',
    });
    await saveGoal.mutateAsync(auto);
    setEdits({});
  };

  return (
    <PageShell>
      <HeaderBar title="Goals & targets" onBack={() => navigate('/settings')} />
      <Card className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-2">
          <NumberField
            label="Target weight"
            unit="kg"
            value={val('targetWt', g?.targetWeightKg ?? 75)}
            onValueChange={(v) => setEdits((e) => ({ ...e, targetWt: v }))}
          />
          <NumberField
            label="Steps target"
            value={val('steps', g?.stepsTarget ?? 10000)}
            onValueChange={(v) => setEdits((e) => ({ ...e, steps: v }))}
          />
          <NumberField
            label="Calorie floor"
            unit="kcal"
            value={val('kcalMin', g?.kcalMin ?? 2200)}
            onValueChange={(v) => setEdits((e) => ({ ...e, kcalMin: v }))}
          />
          <NumberField
            label="Calorie ceiling"
            unit="kcal"
            value={val('kcalMax', g?.kcalMax ?? 2450)}
            onValueChange={(v) => setEdits((e) => ({ ...e, kcalMax: v }))}
          />
          <NumberField
            label="Protein"
            unit="g"
            value={val('protein', g?.proteinG ?? 150)}
            onValueChange={(v) => setEdits((e) => ({ ...e, protein: v }))}
          />
          <NumberField
            label="Carbs"
            unit="g"
            value={val('carbs', g?.carbsG ?? 250)}
            onValueChange={(v) => setEdits((e) => ({ ...e, carbs: v }))}
          />
          <NumberField
            label="Fat"
            unit="g"
            value={val('fat', g?.fatG ?? 70)}
            onValueChange={(v) => setEdits((e) => ({ ...e, fat: v }))}
          />
          <NumberField
            label="Water"
            unit="L"
            step={0.1}
            value={val('water', g?.waterL ?? 3.5)}
            onValueChange={(v) => setEdits((e) => ({ ...e, water: v }))}
          />
        </div>
        <Button fullWidth loading={saveGoal.isPending} onClick={handleSave}>
          Save overrides
        </Button>
        <Button
          variant="secondary"
          fullWidth
          loading={saveGoal.isPending}
          onClick={handleResetAuto}
        >
          Reset to clinical auto-plan
        </Button>
      </Card>
    </PageShell>
  );
}

/**
 * 7.4 Units & layout preferences screen.
 */
export function UnitsPreferencesScreen(): ReactElement {
  const navigate = useNavigate();
  const { data } = useSettingsBundle();
  const updateMut = useUpdateSettingsMutation();
  const s = data?.settings;

  const saveUnit = (patch: Partial<NonNullable<typeof s>>) => {
    void updateMut.mutateAsync({
      theme: s?.theme ?? 'light',
      density: patch.density ?? s?.density ?? 'rich',
      weightUnit: patch.weightUnit ?? s?.weightUnit ?? 'kg',
      waterUnit: patch.waterUnit ?? s?.waterUnit ?? 'l',
      heightUnit: patch.heightUnit ?? s?.heightUnit ?? 'cm',
      appLockEnabled: s?.appLockEnabled ?? false,
      hideInRecents: s?.hideInRecents ?? false,
      smartLogEnabled: s?.smartLogEnabled ?? true,
    });
  };

  return (
    <PageShell>
      <HeaderBar title="Units & layout" onBack={() => navigate('/settings')} />
      <Card className="flex flex-col gap-4">
        <div>
          <span className="mb-1.5 block text-xs font-semibold text-ink-muted">Weight unit</span>
          <Segmented<'kg' | 'lb'>
            ariaLabel="Weight unit"
            value={s?.weightUnit ?? 'kg'}
            onValueChange={(weightUnit) => saveUnit({ weightUnit })}
            options={[
              { value: 'kg', label: 'Kilograms (kg)' },
              { value: 'lb', label: 'Pounds (lb)' },
            ]}
          />
        </div>
        <div>
          <span className="mb-1.5 block text-xs font-semibold text-ink-muted">Water unit</span>
          <Segmented<'l' | 'ml' | 'oz'>
            ariaLabel="Water unit"
            value={s?.waterUnit ?? 'l'}
            onValueChange={(waterUnit) => saveUnit({ waterUnit })}
            options={[
              { value: 'l', label: 'Liters' },
              { value: 'ml', label: 'mL' },
              { value: 'oz', label: 'oz' },
            ]}
          />
        </div>
      </Card>
    </PageShell>
  );
}

/**
 * 7.5 Reminders settings screen with 8.7 notification denied handling.
 */
export function RemindersSettingsScreen(): ReactElement {
  const navigate = useNavigate();
  const [granted, setGranted] = useState(true);
  const [mealsOn, setMealsOn] = useState(true);
  const [waterOn, setWaterOn] = useState(true);

  const checkPerm = async (): Promise<void> => {
    const ok = await checkOrRequestReminderPermission();
    setGranted(ok);
    showToast(ok ? 'Notifications enabled' : 'Notifications denied on OS', {
      tone: ok ? 'success' : 'warning',
    });
  };

  return (
    <PageShell>
      <HeaderBar title="Reminders" onBack={() => navigate('/settings')} />
      <div className="flex flex-col gap-3">
        {!granted ? <NotificationDeniedBanner onRequestPermission={checkPerm} /> : null}
        <Card className="flex flex-col gap-3">
          <div className="cobalt-panel flex items-center justify-between rounded-md p-3.5">
            <span className="text-sm font-semibold text-ink">Meal reminders</span>
            <Switch
              checked={mealsOn}
              onCheckedChange={setMealsOn}
              ariaLabel="Toggle meal reminders"
            />
          </div>
          <div className="cobalt-panel flex items-center justify-between rounded-md p-3.5">
            <span className="text-sm font-semibold text-ink">Hydration check-ins</span>
            <Switch
              checked={waterOn}
              onCheckedChange={setWaterOn}
              ariaLabel="Toggle water reminders"
            />
          </div>
          <Button variant="secondary" onClick={checkPerm}>
            Verify OS notification permission
          </Button>
        </Card>
      </div>
    </PageShell>
  );
}

/**
 * 7.6 Appearance theme screen (Light / Dark / System Cobalt Glass parity).
 */
export function AppearanceScreen(): ReactElement {
  const navigate = useNavigate();
  const { preference, setPreference } = useThemeStore();
  const { data } = useSettingsBundle();
  const updateMut = useUpdateSettingsMutation();

  const onSelect = (theme: ThemePreference): void => {
    setPreference(theme);
    const s = data?.settings;
    void updateMut.mutateAsync({
      theme,
      density: s?.density ?? 'rich',
      weightUnit: s?.weightUnit ?? 'kg',
      waterUnit: s?.waterUnit ?? 'l',
      heightUnit: s?.heightUnit ?? 'cm',
      appLockEnabled: s?.appLockEnabled ?? false,
      hideInRecents: s?.hideInRecents ?? false,
      smartLogEnabled: s?.smartLogEnabled ?? true,
    });
  };

  return (
    <PageShell>
      <HeaderBar title="Appearance" onBack={() => navigate('/settings')} />
      <Card className="flex flex-col gap-4">
        <p className="text-xs text-ink-muted">
          Cobalt Glass uses deep navy translucency in Dark mode and frosty azure glass in Light
          mode.
        </p>
        <Segmented<ThemePreference>
          ariaLabel="Theme preference"
          value={preference}
          onValueChange={onSelect}
          options={[
            { value: 'light', label: 'Light' },
            { value: 'dark', label: 'Dark' },
            { value: 'system', label: 'System' },
          ]}
        />
      </Card>
    </PageShell>
  );
}

/**
 * 7.7 Smart Log & free Google AI Studio Keystore configuration screen.
 */
export function SmartLogSettingsScreen(): ReactElement {
  const navigate = useNavigate();
  const [apiKey, setApiKey] = useState('');
  const [hasStoredKey, setHasStoredKey] = useState(false);
  const [model, setModel] = useState('gemini-2.5-flash');
  const [testing, setTesting] = useState(false);

  const models = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-2.5-flash-lite'];

  useEffect(() => {
    let active = true;
    void Promise.all([getSecret('gemini_api_key'), getSecret('gemini_model')]).then(
      ([storedKey, storedModel]) => {
        if (!active) return;
        setHasStoredKey(Boolean(storedKey?.trim()));
        if (storedModel?.trim()) {
          setModel(storedModel.trim());
        }
      },
    );
    return () => {
      active = false;
    };
  }, []);

  const handleLoadAndTest = async (): Promise<void> => {
    setTesting(true);
    try {
      const candidate = apiKey.trim() || (await getSecret('gemini_api_key')) || '';
      const ok = await testGeminiConnection(candidate, model);
      if (ok && apiKey.trim()) {
        await setSecret('gemini_api_key', apiKey.trim());
        setHasStoredKey(true);
      }
      await setSecret('gemini_model', model);
      showToast(ok ? 'Gemini API connected!' : 'Invalid key or offline', {
        tone: ok ? 'success' : 'danger',
      });
    } finally {
      setTesting(false);
    }
  };

  return (
    <PageShell>
      <HeaderBar title="Smart Log AI" onBack={() => navigate('/settings')} />
      <div className="flex flex-col gap-3">
        <Card className="flex flex-col gap-3.5">
          <Input
            label="Google AI Studio API key (Keystore only)"
            type="password"
            placeholder={hasStoredKey ? 'Saved in Keystore (enter new to replace)' : 'AIza...'}
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
          />
          <div className="flex flex-wrap gap-2">
            {models.map((m) => (
              <Chip
                key={m}
                selected={model === m}
                onClick={async () => {
                  setModel(m);
                  await setSecret('gemini_model', m);
                }}
              >
                {m}
              </Chip>
            ))}
          </div>
          <Button
            fullWidth
            onClick={async () => {
              await setSecret('gemini_model', model);
              if (apiKey.trim()) {
                await setSecret('gemini_api_key', apiKey.trim());
                setHasStoredKey(true);
                setApiKey('');
                showToast('Saved key & model to Keystore', { tone: 'success' });
                return;
              }
              showToast('Saved model preference', { tone: 'success' });
            }}
          >
            Save to Keystore
          </Button>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" loading={testing} onClick={handleLoadAndTest}>
              Test connection
            </Button>
            <Button
              variant="ghost"
              onClick={async () => {
                await removeSecret('gemini_api_key');
                setHasStoredKey(false);
                showToast('Key removed from Keystore', { tone: 'default' });
              }}
            >
              Remove key
            </Button>
          </div>
        </Card>

        <Banner
          tone="info"
          title="Free Gemini setup steps"
          description="Visit aistudio.google.com -> Sign in with Google (no card needed) -> Create API key -> Paste above and use gemini-2.5-flash."
        />
      </div>
    </PageShell>
  );
}
