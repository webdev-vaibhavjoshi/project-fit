/**
 * @file Settings feature hooks wiring SQLite preferences, notifications, Gemini Keystore, and backups.
 */
import { LocalNotifications } from '@capacitor/local-notifications';
import {
  LOCAL_ANON_USER_ID,
  calculatePlanTargets,
  computeAgeYears,
  type ActivityLevel,
  type BiologicalSex,
  type DensityMode,
  type GoalType,
  type HeightUnit,
  type ThemeMode,
  type UserGoal,
  type WaterUnit,
  type WeightUnit,
} from '@nutritrack/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { showToast } from '../../../components/ui';
import { NutriTrackApiClient } from '../../../lib/api-client';
import {
  clearAuthTokens,
  getOrCreateDeviceId,
  getSecret,
  removeSecret,
  setSecret,
} from '../../../lib/keystore';
import { useThemeStore } from '../../../lib/theme-store';
import { useAuthStore } from '../../auth';
import { saveActiveGoal, saveUserProfile, saveUserSettings } from '../../profile';
import { useDashboardData } from '../../summary';
import {
  exportLocalBackupSnapshot,
  restoreLocalBackupSnapshot,
  wipeAllLocalUserData,
  type NutriTrackBackupPayload,
} from '../repositories/data-backup-repository';
import {
  exportJsonBackupFile,
  exportThreeTabExcel,
  testGeminiConnection,
} from '../services/export-service';

const api = new NutriTrackApiClient();

/**
 * Convenience hook reading the unified profile/goal/settings bundle via summary dashboard query.
 */
export function useSettingsBundle() {
  const todayIso = new Date().toISOString().slice(0, 10);
  return useDashboardData(todayIso, todayIso);
}

/**
 * Save updated profile demographics (`7.2`) and optionally sync theme/settings.
 */
export function useSaveProfileMutation() {
  const qc = useQueryClient();
  const userId = useAuthStore((s) => s.session?.userId ?? LOCAL_ANON_USER_ID);
  return useMutation({
    mutationFn: async (input: {
      displayName: string;
      sex: BiologicalSex;
      birthDate: string;
      heightCm: number;
      activityLevel: ActivityLevel;
      dietPreference: string;
      cuisineFocus: string;
    }) => {
      const deviceId = await getOrCreateDeviceId();
      return saveUserProfile(undefined, { ...input, userId, deviceId });
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['dashboard'] });
      showToast('Profile saved', { tone: 'success' });
    },
  });
}

/**
 * Save manual goal overrides or auto-reset targets via Mifflin-St Jeor (`7.3`).
 */
export function useSaveGoalMutation() {
  const qc = useQueryClient();
  const userId = useAuthStore((s) => s.session?.userId ?? LOCAL_ANON_USER_ID);
  return useMutation({
    mutationFn: async (input: {
      goalType: GoalType;
      startWeightKg: number;
      targetWeightKg: number;
      kcalMin: number;
      kcalMax: number;
      proteinG: number;
      carbsG: number;
      fatG: number;
      waterL: number;
      stepsTarget: number;
      weeklyPaceMinKg: number;
      weeklyPaceMaxKg: number;
      isManualOverride: boolean;
    }) => {
      const deviceId = await getOrCreateDeviceId();
      return saveActiveGoal(undefined, {
        ...input,
        userId,
        pacePreset: input.isManualOverride ? 'custom' : 'moderate',
        effectiveFrom: new Date().toISOString().slice(0, 10),
        deviceId,
      });
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['dashboard'] });
      showToast('Goals updated', { tone: 'success' });
    },
  });
}

/**
 * Compute clinical defaults from current profile & latest weight for "Reset to auto".
 */
export function computeAutoGoalFromProfile(input: {
  sex: BiologicalSex;
  birthDate: string;
  heightCm: number;
  currentWeightKg: number;
  targetWeightKg: number;
  activityLevel: ActivityLevel;
  goalType: GoalType;
}): Omit<
  UserGoal,
  'id' | 'userId' | 'isActive' | 'version' | 'createdAt' | 'updatedAt' | 'deletedAt' | 'deviceId'
> {
  const targets = calculatePlanTargets({
    sex: input.sex,
    ageYears: Math.max(18, computeAgeYears(input.birthDate)),
    heightCm: input.heightCm,
    currentWeightKg: input.currentWeightKg,
    targetWeightKg: input.targetWeightKg,
    activityLevel: input.activityLevel,
    goalType: input.goalType,
    pacePreset: 'moderate',
  });
  return {
    goalType: input.goalType,
    pacePreset: 'moderate',
    startWeightKg: input.currentWeightKg,
    targetWeightKg: input.targetWeightKg,
    kcalMin: targets.kcalMin,
    kcalMax: targets.kcalMax,
    proteinG: targets.proteinG,
    carbsG: targets.carbsG,
    fatG: targets.fatG,
    waterL: targets.waterL,
    stepsTarget: targets.stepsTarget,
    weeklyPaceMinKg: targets.weeklyPaceMinKg,
    weeklyPaceMaxKg: targets.weeklyPaceMaxKg,
    isManualOverride: false,
    effectiveFrom: new Date().toISOString().slice(0, 10),
  };
}

/**
 * Persist unit, theme, density, or privacy flags (`7.4`, `7.6`, `7.10`).
 */
export function useUpdateSettingsMutation() {
  const qc = useQueryClient();
  const userId = useAuthStore((s) => s.session?.userId ?? LOCAL_ANON_USER_ID);
  const setThemePref = useThemeStore((s) => s.setPreference);

  return useMutation({
    mutationFn: async (input: {
      theme: ThemeMode;
      density: DensityMode;
      weightUnit: WeightUnit;
      waterUnit: WaterUnit;
      heightUnit: HeightUnit;
      appLockEnabled: boolean;
      hideInRecents: boolean;
      smartLogEnabled: boolean;
    }) => {
      const deviceId = await getOrCreateDeviceId();
      setThemePref(input.theme);
      return saveUserSettings(undefined, { ...input, userId, deviceId });
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['dashboard'] });
      showToast('Preferences saved', { tone: 'success' });
    },
  });
}

/**
 * Request OS notification permissions cleanly via Capacitor LocalNotifications (`7.5`, `8.7`).
 */
export async function checkOrRequestReminderPermission(): Promise<boolean> {
  try {
    const perm = await LocalNotifications.checkPermissions();
    if (perm.display === 'granted') return true;
    const req = await LocalNotifications.requestPermissions();
    return req.display === 'granted';
  } catch {
    return false;
  }
}

/**
 * Export 3-tab Excel, JSON backup, or perform Restore / Purge (`7.8`, `7.9`, `7.14`).
 */
export async function runExcelExport(userId: string): Promise<void> {
  const snap = await exportLocalBackupSnapshot(userId);
  await exportThreeTabExcel(snap);
  showToast('Excel workbook ready', { tone: 'success' });
}

export async function runJsonBackupExport(userId: string): Promise<void> {
  const snap = await exportLocalBackupSnapshot(userId);
  await exportJsonBackupFile(snap);
  showToast('Backup exported', { tone: 'success' });
}

export async function runJsonRestore(
  payload: NutriTrackBackupPayload,
  mode: 'merge' | 'replace',
  userId: string,
): Promise<{ importedMeals: number; importedWeights: number }> {
  return restoreLocalBackupSnapshot(payload, mode, userId);
}

export async function purgeEntireAccountAndDevice(userId: string, isGuest: boolean): Promise<void> {
  if (!isGuest) {
    await api.deleteAccount();
  }
  await wipeAllLocalUserData(userId);
  await clearAuthTokens();
  await removeSecret('gemini_api_key');
  useAuthStore.getState().setSession(null);
  useAuthStore.getState().setBootState({ onboarded: false });
}

export { getSecret, setSecret, removeSecret, testGeminiConnection, api as settingsApiClient };
