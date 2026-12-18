import { z } from 'zod';

const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, 'Must be a valid 24-character MongoDB ObjectId');

const MAX_SAFE_PAISE = 100000000000;

export const listTripsQuerySchema = z.object({
  status: z.enum(['active', 'settling', 'settled']).optional(),
  page: z.coerce.number().int().min(1).max(10000).optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
});

export const analyticsQuerySchema = z.object({
  tripId: objectIdSchema.optional(),
});

export const tripIdParamSchema = z.object({
  tripId: objectIdSchema,
});

export const tripMemberParamSchema = z.object({
  tripId: objectIdSchema,
  memberUserId: objectIdSchema,
});

export const createTripSchema = z.object({
  title: z.string().trim().min(2, 'Title must be at least 2 characters').max(100),
  subtitle: z.string().trim().max(120).optional(),
  location: z.string().trim().max(100).optional(),
  budgetPaise: z
    .number({ invalid_type_error: 'budgetPaise must be a number' })
    .int('budgetPaise must be an integer (paise)')
    .min(0, 'budgetPaise cannot be negative')
    .max(MAX_SAFE_PAISE, 'budgetPaise exceeds maximum supported amount')
    .optional(),
  currency: z.enum(['INR', 'USD', 'EUR', 'GBP', 'THB', 'AED', 'SGD', 'JPY']).optional(),
  theme: z.enum(['mint', 'sage', 'slate', 'blush', 'apricot']).optional(),
  illustration: z.enum(['mountains', 'forests', 'coastal', 'heritage']).optional(),
  category: z.enum(['Mountains', 'Forests', 'Coastal', 'Heritage']).optional(),
  dateRange: z.string().trim().max(80).optional(),
  memberIds: z.array(objectIdSchema).optional(),
  memberEmails: z.array(z.string().trim().email().toLowerCase()).optional(),
});

export const updateTripSchema = z
  .object({
    title: z.string().trim().min(2).max(100).optional(),
    subtitle: z.string().trim().max(120).optional(),
    location: z.string().trim().max(100).optional(),
    budgetPaise: z
      .number({ invalid_type_error: 'budgetPaise must be a number' })
      .int('budgetPaise must be an integer (paise)')
      .min(0, 'budgetPaise cannot be negative')
      .max(MAX_SAFE_PAISE, 'budgetPaise exceeds maximum supported amount')
      .optional(),
    currency: z.enum(['INR', 'USD', 'EUR', 'GBP', 'THB', 'AED', 'SGD', 'JPY']).optional(),
    theme: z.enum(['mint', 'sage', 'slate', 'blush', 'apricot']).optional(),
    illustration: z.enum(['mountains', 'forests', 'coastal', 'heritage']).optional(),
    category: z.enum(['Mountains', 'Forests', 'Coastal', 'Heritage']).optional(),
    dateRange: z.string().trim().max(80).optional(),
    status: z.enum(['active', 'settling', 'settled']).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const addTripMemberSchema = z
  .object({
    userId: objectIdSchema.optional(),
    email: z.string().trim().email().toLowerCase().optional(),
    role: z.enum(['organizer', 'member']).optional(),
  })
  .refine((data) => Boolean(data.userId || data.email), {
    message: 'Either userId or email is required to add a member',
  });

export const updateInviteSchema = z.object({
  regenerate: z.boolean().optional(),
  inviteEnabled: z.boolean().optional(),
  expiresInDays: z.number().int().min(1).max(30).optional(),
});
