/**
 * @file Settings screens 7.8-7.17 (Data & Backups, Restore Dialog, Privacy, Account, Delete Account, Help, About, Feedback).
 */
import { LOCAL_ANON_USER_ID } from '@nutritrack/shared';
import { Download, ShieldAlert, Upload } from 'lucide-react';
import { useState, type ReactElement } from 'react';
import { useNavigate } from 'react-router-dom';
import { HeaderBar, PageShell } from '../../../components/layout';
import {
  ApiServerCard,
  Banner,
  Button,
  Card,
  Chip,
  Dialog,
  Input,
  Segmented,
  Switch,
  showToast,
} from '../../../components/ui';
import { isHardwareKeystoreAvailable } from '../../../lib/keystore';
import { useSyncStore } from '../../../sync';
import { useAuthStore } from '../../auth';
import { SuccessStateCard } from '../../system';
import {
  purgeEntireAccountAndDevice,
  runExcelExport,
  runJsonBackupExport,
  runJsonRestore,
  settingsApiClient,
  useSettingsBundle,
  useUpdateSettingsMutation,
} from '../hooks/use-settings';
import type { NutriTrackBackupPayload } from '../repositories/data-backup-repository';

/**
 * 7.8 Data & Backups + 7.9 Restore Confirm Dialog.
 */
export function DataBackupsScreen(): ReactElement {
  const navigate = useNavigate();
  const session = useAuthStore((s) => s.session);
  const userId = session?.userId ?? LOCAL_ANON_USER_ID;

  const [pendingBackup, setPendingBackup] = useState<NutriTrackBackupPayload | null>(null);
  const [restoreMode, setRestoreMode] = useState<'merge' | 'replace'>('merge');
  const [restoredMsg, setRestoredMsg] = useState<string | null>(null);

  const handleFilePick = async (file: File): Promise<void> => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as NutriTrackBackupPayload;
      if (!parsed || !Array.isArray(parsed.meals)) {
        showToast('Invalid NutriTrack backup file', { tone: 'danger' });
        return;
      }
      setPendingBackup(parsed);
    } catch {
      showToast('Could not read JSON file', { tone: 'danger' });
    }
  };

  return (
    <PageShell>
      <HeaderBar title="Data & backups" onBack={() => navigate('/settings')} />

      <div className="flex flex-col gap-3.5">
        {restoredMsg ? (
          <SuccessStateCard
            title="Restore complete"
            description={restoredMsg}
            ctaLabel="Back to Today"
            onCta={() => navigate('/today')}
          />
        ) : (
          <>
            <Card className="flex flex-col gap-3">
              <h2 className="font-display text-base font-bold text-ink">
                Export workbook &amp; backup
              </h2>
              <p className="text-xs text-ink-muted">
                Unlimited local history exports cleanly to a 3-tab Excel spreadsheet (`Daily
                Summary`, `Meal Log`, `Weight Log`) or portable JSON snapshot (excluding API keys).
              </p>
              <Button
                fullWidth
                leftIcon={<Download className="h-4 w-4" />}
                onClick={() => runExcelExport(userId)}
              >
                Export 3-tab Excel (.xlsx)
              </Button>
              <Button
                variant="secondary"
                fullWidth
                leftIcon={<Download className="h-4 w-4" />}
                onClick={() => runJsonBackupExport(userId)}
              >
                Export JSON backup
              </Button>
            </Card>

            <Card className="flex flex-col gap-3">
              <h2 className="font-display text-base font-bold text-ink">Restore backup</h2>
              <label className="cobalt-control flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold text-primary">
                <Upload className="h-4 w-4" aria-hidden="true" />
                <span>Select JSON backup file</span>
                <input
                  type="file"
                  accept="application/json,.json"
                  className="sr-only"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleFilePick(f);
                  }}
                />
              </label>
            </Card>
          </>
        )}
      </div>

      {/* 7.9 Restore Confirm Dialog */}
      <Dialog
        open={Boolean(pendingBackup)}
        onOpenChange={(open) => {
          if (!open) setPendingBackup(null);
        }}
        title="Restore backup?"
        description={`Found ${pendingBackup?.meals.length ?? 0} meals and ${pendingBackup?.weightLogs.length ?? 0} weights.`}
        footer={
          <>
            <Button variant="ghost" onClick={() => setPendingBackup(null)}>
              Cancel
            </Button>
            <Button
              onClick={async () => {
                if (!pendingBackup) return;
                const res = await runJsonRestore(pendingBackup, restoreMode, userId);
                setPendingBackup(null);
                setRestoredMsg(
                  `Imported ${res.importedMeals} meals and ${res.importedWeights} weight entries (${restoreMode}).`,
                );
              }}
            >
              Restore
            </Button>
          </>
        }
      >
        <Segmented<'merge' | 'replace'>
          ariaLabel="Restore strategy"
          value={restoreMode}
          onValueChange={setRestoreMode}
          options={[
            { value: 'merge', label: 'Merge' },
            { value: 'replace', label: 'Replace all' },
          ]}
        />
      </Dialog>
    </PageShell>
  );
}

/**
 * 7.10 Privacy & Security settings screen.
 */
export function PrivacySecurityScreen(): ReactElement {
  const navigate = useNavigate();
  const { data } = useSettingsBundle();
  const updateMut = useUpdateSettingsMutation();
  const s = data?.settings;
  const hw = isHardwareKeystoreAvailable();

  const toggleFlag = (key: 'appLockEnabled' | 'hideInRecents', value: boolean) => {
    void updateMut.mutateAsync({
      theme: s?.theme ?? 'light',
      density: s?.density ?? 'rich',
      weightUnit: s?.weightUnit ?? 'kg',
      waterUnit: s?.waterUnit ?? 'l',
      heightUnit: s?.heightUnit ?? 'cm',
      appLockEnabled: key === 'appLockEnabled' ? value : (s?.appLockEnabled ?? false),
      hideInRecents: key === 'hideInRecents' ? value : (s?.hideInRecents ?? false),
      smartLogEnabled: s?.smartLogEnabled ?? true,
    });
  };

  return (
    <PageShell>
      <HeaderBar title="Privacy & security" onBack={() => navigate('/settings')} />
      <div className="flex flex-col gap-3">
        <Banner
          tone={hw ? 'success' : 'info'}
          title={hw ? 'Hardware Keystore & SQLCipher active' : 'Web browser storage mode'}
          description={
            hw
              ? 'Database passphrase, auth tokens & Gemini key are locked inside Android Keystore.'
              : 'Install the Android APK for SQLCipher + hardware-backed Keystore encryption.'
          }
        />

        <Card className="flex flex-col gap-3">
          <div className="cobalt-panel flex items-center justify-between rounded-md p-3.5">
            <span className="text-sm font-semibold text-ink">App lock (Biometric / PIN)</span>
            <Switch
              checked={s?.appLockEnabled ?? false}
              onCheckedChange={(v) => toggleFlag('appLockEnabled', v)}
              ariaLabel="Toggle biometric app lock"
            />
          </div>
          <div className="cobalt-panel flex items-center justify-between rounded-md p-3.5">
            <span className="text-sm font-semibold text-ink">Hide preview in recents</span>
            <Switch
              checked={s?.hideInRecents ?? false}
              onCheckedChange={(v) => toggleFlag('hideInRecents', v)}
              ariaLabel="Toggle hide screen in recents"
            />
          </div>
        </Card>

        <Banner
          tone="info"
          title="Gemini AI & DPDP Privacy Notice"
          description="Only unknown food text or resized meal photos leave your device directly to Google AI Studio under your own API key. You may purge all data anytime."
        />
      </div>
    </PageShell>
  );
}

/**
 * 7.11 Account & Sync status screen.
 */
export function AccountScreen(): ReactElement {
  const navigate = useNavigate();
  const session = useAuthStore((s) => s.session);
  const sync = useSyncStore();

  return (
    <PageShell>
      <HeaderBar title="Account" onBack={() => navigate('/settings')} />
      <div className="flex flex-col gap-3.5">
        <Card className="flex flex-col gap-2">
          <h2 className="font-display text-base font-bold text-ink">
            {session?.isGuest ? 'Guest local mode' : (session?.email ?? 'Signed out')}
          </h2>
          <p className="text-xs text-ink-muted">
            Sync status: <strong>{sync.status}</strong> · Pending mutations: {sync.pendingCount}
          </p>
          {session?.isGuest ? (
            <Button onClick={() => navigate('/auth/signup')}>
              Upgrade &amp; enable cloud sync
            </Button>
          ) : null}
        </Card>

        <ApiServerCard />

        <Button variant="danger" fullWidth onClick={() => navigate('/settings/delete-account')}>
          Delete account &amp; purge data
        </Button>
      </div>
    </PageShell>
  );
}

/**
 * 7.14 Complete data & account deletion confirmation screen.
 */
export function DeleteAccountScreen(): ReactElement {
  const navigate = useNavigate();
  const session = useAuthStore((s) => s.session);
  const [confirmWord, setConfirmWord] = useState('');
  const [busy, setBusy] = useState(false);

  const handlePurge = async (): Promise<void> => {
    setBusy(true);
    try {
      await purgeEntireAccountAndDevice(
        session?.userId ?? LOCAL_ANON_USER_ID,
        session?.isGuest ?? true,
      );
      showToast('All data deleted', { tone: 'default' });
      navigate('/welcome', { replace: true });
    } finally {
      setBusy(false);
    }
  };

  return (
    <PageShell>
      <HeaderBar title="Delete all data" onBack={() => navigate('/settings/account')} />
      <Card className="flex flex-col gap-4">
        <div className="flex items-center gap-2 text-danger">
          <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          <h2 className="font-display text-base font-bold">Permanent erasure</h2>
        </div>
        <p className="text-xs leading-relaxed text-ink-muted">
          This permanently deletes all local SQLite logs, Keystore secrets, and remote MySQL cloud
          backups. Type <strong>DELETE</strong> below to confirm.
        </p>
        <Input
          label="Confirmation"
          placeholder="Type DELETE"
          value={confirmWord}
          onChange={(e) => setConfirmWord(e.target.value)}
        />
        <Button
          variant="danger"
          fullWidth
          disabled={confirmWord.trim().toUpperCase() !== 'DELETE'}
          loading={busy}
          onClick={handlePurge}
        >
          Permanently erase everything
        </Button>
      </Card>
    </PageShell>
  );
}

/**
 * 7.15 Help & Support FAQ screen.
 */
export function HelpSupportScreen(): ReactElement {
  const navigate = useNavigate();
  const faqs = [
    {
      q: 'Why does Smart Log work offline?',
      a: 'NutriTrack checks your local Indian & global food library first before ever calling Gemini.',
    },
    {
      q: 'How are calorie targets calculated?',
      a: 'We use Mifflin-St Jeor BMR * activity multiplier, bounded by safe adult calorie floors and 1.0%/wk pace caps.',
    },
    {
      q: 'Where is my Gemini API key stored?',
      a: 'Only inside Android Keystore / secure storage on your device — never uploaded or synced.',
    },
  ];
  return (
    <PageShell>
      <HeaderBar title="Help & FAQ" onBack={() => navigate('/settings')} />
      <div className="flex flex-col gap-3">
        {faqs.map((item) => (
          <Card key={item.q} padding="sm" className="flex flex-col gap-1">
            <h2 className="text-sm font-bold text-ink">{item.q}</h2>
            <p className="text-xs leading-relaxed text-ink-muted">{item.a}</p>
          </Card>
        ))}
      </div>
    </PageShell>
  );
}

/**
 * 7.16 About NutriTrack AI screen.
 */
export function AboutScreen(): ReactElement {
  const navigate = useNavigate();
  return (
    <PageShell>
      <HeaderBar title="About" onBack={() => navigate('/settings')} />
      <Card className="flex flex-col gap-2">
        <h2 className="font-display text-lg font-extrabold text-ink">NutriTrack AI v2.0.0</h2>
        <p className="text-xs leading-relaxed text-ink-muted">
          Offline-first Android &amp; PWA nutrition tracker built with React, Capacitor SQLCipher,
          Fastify, MySQL 8.4, and Cobalt Glass design tokens.
        </p>
      </Card>
    </PageShell>
  );
}

/**
 * 7.17 Send Feedback screen.
 */
export function SendFeedbackScreen(): ReactElement {
  const navigate = useNavigate();
  const session = useAuthStore((s) => s.session);
  const [category, setCategory] = useState<'bug' | 'feature' | 'nutrition' | 'other'>('feature');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  const handleSubmit = async (): Promise<void> => {
    if (message.trim().length < 5) {
      showToast('Enter at least 5 characters', { tone: 'warning' });
      return;
    }
    if (session && !session.isGuest) {
      await settingsApiClient.submitFeedback({ category, message });
    }
    setSent(true);
  };

  return (
    <PageShell>
      <HeaderBar title="Send feedback" onBack={() => navigate('/settings')} />
      {sent ? (
        <SuccessStateCard
          title="Thank you!"
          description="Your feedback has been recorded."
          ctaLabel="Back to Settings"
          onCta={() => navigate('/settings')}
        />
      ) : (
        <Card className="flex flex-col gap-3.5">
          <div className="flex flex-wrap gap-2">
            {(['feature', 'bug', 'nutrition', 'other'] as const).map((cat) => (
              <Chip key={cat} selected={category === cat} onClick={() => setCategory(cat)}>
                {cat}
              </Chip>
            ))}
          </div>
          <Input
            label="Message"
            placeholder="Share what's working well or what to improve..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
          <Button fullWidth size="lg" onClick={handleSubmit}>
            Submit feedback
          </Button>
        </Card>
      )}
    </PageShell>
  );
}
