/**
 * @file Shared Zod v4 schemas and DTO types across mobile and API.
 */
import { z } from 'zod';

export const uuidSchema = z
  .string()
  .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, 'Invalid UUID');

export const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD');
export const utcTimestampSchema = z.string().datetime({ offset: true });

export const mealSlotSchema = z.enum(['breakfast', 'lunch', 'dinner', 'snack']);
export const mealSourceSchema = z.enum(['manual', 'text_ai', 'photo_ai', 'library']);
export const foodSourceSchema = z.enum(['seed', 'user', 'ai']);
export const stepSourceSchema = z.enum(['manual', 'health_connect', 'pedometer']);
export const resolutionSourceSchema = z.enum(['exact', 'alias', 'fuzzy', 'ai', 'manual']);

export const signUpSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(320),
  password: z.string().min(8).max(128),
  displayName: z.string().trim().min(1).max(80),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(320),
  password: z.string().min(1).max(128),
  deviceId: uuidSchema,
  deviceName: z.string().trim().min(1).max(120).default('Android Device'),
  platform: z.enum(['android', 'web', 'ios']).default('android'),
  appVersion: z.string().trim().min(1).max(32).default('2.0.0'),
});

export const verifyEmailSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  code: z.string().regex(/^\d{6}$/, 'Enter 6-digit code'),
  deviceId: uuidSchema,
  deviceName: z.string().trim().min(1).max(120).default('Android Device'),
  platform: z.enum(['android', 'web', 'ios']).default('android'),
  appVersion: z.string().trim().min(1).max(32).default('2.0.0'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
});

export const resetPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  code: z.string().regex(/^\d{6}$/, 'Enter 6-digit code'),
  newPassword: z.string().min(8).max(128),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(20).max(512),
  deviceId: uuidSchema,
});

export const syncEntityEnum = z.enum([
  'profile',
  'settings',
  'goals',
  'reminders',
  'foods',
  'food_aliases',
  'meals',
  'meal_items',
  'water_logs',
  'weight_logs',
  'step_logs',
  'milestones',
]);

export type SyncEntityType = z.infer<typeof syncEntityEnum>;

export const syncMutationSchema = z.object({
  clientMutationId: uuidSchema,
  entity: syncEntityEnum,
  entityId: uuidSchema,
  op: z.enum(['upsert', 'delete']),
  updatedAt: utcTimestampSchema,
  deletedAt: utcTimestampSchema.nullable().optional(),
  version: z.number().int().min(1),
  deviceId: uuidSchema,
  payload: z.record(z.string(), z.unknown()),
});

export const syncPushRequestSchema = z.object({
  mutations: z.array(syncMutationSchema).max(50),
});

export const feedbackSchema = z.object({
  category: z.enum(['bug', 'feature', 'nutrition', 'other']),
  message: z.string().trim().min(5).max(2000),
  appVersion: z.string().trim().min(1).max(32),
});

export type SyncEntity = z.infer<typeof syncEntityEnum>;
export type SyncMutation = z.infer<typeof syncMutationSchema>;
export type MealSlot = z.infer<typeof mealSlotSchema>;
export type MealSource = z.infer<typeof mealSourceSchema>;
export type FoodSource = z.infer<typeof foodSourceSchema>;
export type StepSource = z.infer<typeof stepSourceSchema>;
export type ResolutionSource = z.infer<typeof resolutionSourceSchema>;
