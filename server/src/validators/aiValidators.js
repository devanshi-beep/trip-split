import { z } from 'zod';

const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, 'Must be a valid 24-character MongoDB ObjectId');

export const aiTripIdParamSchema = z.object({
  tripId: objectIdSchema,
});

export const aiChatBodySchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, 'Please enter a message for TripMate AI')
    .max(1000, 'Prompt must be 1000 characters or fewer'),
  regenerate: z.boolean().optional(),
});

export const aiSuggestExpenseBodySchema = z.object({
  title: z.string().trim().max(200).optional().default(''),
  notes: z.string().trim().max(400).optional().default(''),
  rawText: z.string().trim().max(2000).optional().default(''),
  amountMajor: z.number().positive().max(1000000000).nullable().optional(),
});

export const aiCheckDuplicateBodySchema = z.object({
  title: z.string().trim().min(1, 'Expense title is required').max(140),
  amountPaise: z.number().int().positive('amountPaise must be a positive integer'),
  expenseDate: z
    .string()
    .trim()
    .refine((val) => !Number.isNaN(Date.parse(val)), 'Invalid expenseDate')
    .optional(),
  excludeExpenseId: objectIdSchema.optional(),
});

export const aiSearchExpensesBodySchema = z.object({
  query: z
    .string()
    .trim()
    .min(2, 'Search query must be at least 2 characters')
    .max(240, 'Search query must be 240 characters or fewer'),
});
