import { z } from 'zod';
import { UPI_REGEX } from '../utils/money.js';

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
  avatarColor: z.string().trim().optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Please provide a valid email address').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Please provide a valid email address').toLowerCase(),
  name: z.string().trim().min(2, 'Please provide your registered full name').max(80),
  upiId: z
    .string()
    .trim()
    .regex(UPI_REGEX, 'Please provide your registered UPI ID (e.g. aarav@okicici)'),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(16, 'Reset token is invalid or missing'),
  newPassword: z
    .string()
    .min(6, 'New password must be at least 6 characters')
    .max(128),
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
    avatarColor: z.string().trim().optional(),
    defaultSplitMode: z.enum(['equal', 'custom']).optional(),
    notifyOnExpense: z.boolean().optional(),
    notifyOnSettlement: z.boolean().optional(),
    allowInviteLinks: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one profile field must be provided',
  });
