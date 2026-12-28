import { z } from 'zod';
import { UPI_REGEX } from '../utils/money.js';

const hexColorSchema = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{6}$/, 'avatarColor must be a 6-digit hex color');

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Please provide a valid email address').toLowerCase(),
  upiId: z
    .string()
    .trim()
    .regex(UPI_REGEX, 'Please provide a valid UPI ID (e.g. aarav@okicici)'),
  password: z
    .string()
    .min(6, 'Password must be at least 6 characters')
    .max(128),
  avatarColor: hexColorSchema.optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Please provide a valid email address').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Please provide a valid email address').toLowerCase(),
});

export const resetPasswordSchema = z
  .object({
    token: z.string().trim().min(16, 'Reset token is invalid or missing'),
    newPassword: z
      .string()
      .min(6, 'New password must be at least 6 characters')
      .max(128),
    confirmPassword: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (
      data.confirmPassword !== undefined &&
      data.confirmPassword !== data.newPassword
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['confirmPassword'],
        message: 'Passwords do not match',
      });
    }
  });

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    email: z.string().trim().email().toLowerCase().optional(),
    upiId: z
      .string()
      .trim()
      .regex(UPI_REGEX, 'Invalid UPI ID format (expected handle@bank)')
      .optional(),
    avatarColor: hexColorSchema.optional(),
    defaultSplitMode: z.enum(['equal', 'custom']).optional(),
    notifyOnExpense: z.boolean().optional(),
    notifyOnSettlement: z.boolean().optional(),
    notifyOnReminder: z.boolean().optional(),
    notifyOnBudget: z.boolean().optional(),
    allowInviteLinks: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one profile field must be provided',
  });

export const verifyUpiSchema = z.object({
  upiId: z
    .string()
    .trim()
    .regex(UPI_REGEX, 'Please provide a valid UPI ID (e.g. name@okicici)')
    .optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z
    .string()
    .min(6, 'New password must be at least 6 characters')
    .max(128),
});

export const deleteAccountSchema = z.object({
  password: z.string().min(1, 'Password is required to delete your account'),
});
