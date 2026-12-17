/**
 * @file Onboarding draft state and atomic SQLite persistence hook calling shared nutrition math.
 */
import {
  LOCAL_ANON_USER_ID,
  calculatePlanTargets,
  computeAgeYears,
  type ActivityLevel,
  type BiologicalSex,
  type CalculatedPlanTargets,
  type GoalType,
  type PacePreset,
} from '@nutritrack/shared';
import { create } from 'zustand';
import { getOrCreateDeviceId, setSecret } from '../../../lib/keystore';
import { useAuthStore } from '../../auth';
import { persistOnboardingBundle } from '../repositories/onboarding-repository';

export interface OnboardingDraft {
  isAdultConfirmed: boolean;
  displayName: string;
  sex: BiologicalSex;
  birthDate: string;
  heightCm: number;
  currentWeightKg: number;
  goalType: GoalType;
  targetWeightKg: number;
  pacePreset: PacePreset;
  activityLevel: ActivityLevel;
  dietPreference: string;
  cuisineFocus: string;
  mealRhythm: string;
  remindersMeals: boolean;
  remindersWater: boolean;
  remindersWeight: boolean;
  geminiApiKeyDraft: string;
}

interface OnboardingStore {
  draft: OnboardingDraft;
  update: (patch: Partial<OnboardingDraft>) => void;
  reset: () => void;
}

const DEFAULT_DRAFT: OnboardingDraft = {
  isAdultConfirmed: true,
  displayName: '',
  sex: 'male',
  birthDate: '1996-05-14',
  heightCm: 175,
  currentWeightKg: 88,
  goalType: 'lose',
  targetWeightKg: 76,
  pacePreset: 'moderate',
  activityLevel: 'moderate',
  dietPreference: 'Standard',
  cuisineFocus: 'Indian / Homemade',
  mealRhythm: '3 meals + 1 snack',
  remindersMeals: true,
  remindersWater: true,
  remindersWeight: true,
  geminiApiKeyDraft: '',
};

export const useOnboardingStore = create<OnboardingStore>((set) => ({
  draft: DEFAULT_DRAFT,
  update: (patch) => set((state) => ({ draft: { ...state.draft, ...patch } })),
  reset: () => set({ draft: DEFAULT_DRAFT }),
}));

/**
 * Compute live Mifflin-St Jeor plan targets and clinical warnings from onboarding draft.
 */
export function computeDraftTargets(draft: OnboardingDraft): CalculatedPlanTargets {
  const ageYears = Math.max(18, computeAgeYears(draft.birthDate));
  return calculatePlanTargets({
    sex: draft.sex,
    ageYears,
    heightCm: draft.heightCm,
    currentWeightKg: draft.currentWeightKg,
    targetWeightKg: draft.goalType === 'maintain' ? draft.currentWeightKg : draft.targetWeightKg,
    activityLevel: draft.activityLevel,
    goalType: draft.goalType,
    pacePreset: draft.pacePreset,
  });
}

/**
 * Save complete onboarding profile, settings, active goal, starting weight, and optional Gemini key.
 */
export async function commitOnboardingPlan(draft: OnboardingDraft): Promise<CalculatedPlanTargets> {
  const deviceId = await getOrCreateDeviceId();
  const userId = useAuthStore.getState().session?.userId ?? LOCAL_ANON_USER_ID;
  const targets = computeDraftTargets(draft);

  await persistOnboardingBundle({
    userId,
    deviceId,
    displayName: draft.displayName,
    sex: draft.sex,
    birthDate: draft.birthDate,
    heightCm: draft.heightCm,
    currentWeightKg: draft.currentWeightKg,
    targetWeightKg: draft.goalType === 'maintain' ? draft.currentWeightKg : draft.targetWeightKg,
    goalType: draft.goalType,
    pacePreset: draft.pacePreset,
    activityLevel: draft.activityLevel,
    dietPreference: draft.dietPreference,
    cuisineFocus: draft.cuisineFocus,
    targets,
  });

  if (draft.geminiApiKeyDraft.trim().length > 0) {
    await setSecret('gemini_api_key', draft.geminiApiKeyDraft.trim());
    await setSecret('gemini_model', 'gemini-2.5-flash-lite');
  }

  useAuthStore.getState().setBootState({ onboarded: true });
  return targets;
}
