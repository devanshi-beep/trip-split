import { z } from 'zod';

const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, 'Must be a valid 24-character MongoDB ObjectId');

const MAX_SAFE_PAISE = 100000000000;
const currencyEnum = z.enum(['INR', 'USD', 'EUR', 'GBP', 'THB', 'AED', 'SGD', 'JPY']);
const validDateStringSchema = z
  .string()
  .trim()
  .refine((val) => !Number.isNaN(Date.parse(val)), {
    message: 'Must be a valid date string',
  });

const splitEntrySchema = z.object({
  userId: objectIdSchema,
  amountPaise: z
    .number({ invalid_type_error: 'Split amountPaise must be a number' })
    .int('Split amountPaise must be an integer (paise)')
    .min(0, 'Split amountPaise cannot be negative')
    .max(MAX_SAFE_PAISE, 'Split amountPaise exceeds maximum supported amount'),
});

export const expenseIdParamSchema = z.object({
  expenseId: objectIdSchema,
});

export const listExpensesQuerySchema = z.object({
  tripId: objectIdSchema.optional(),
  category: z.enum(['Stay', 'Food', 'Transport', 'Activities', 'Shopping']).optional(),
  paidBy: objectIdSchema.optional(),
  splitMode: z.enum(['equal', 'custom']).optional(),
  search: z.string().trim().max(100).optional(),
  startDate: validDateStringSchema.optional(),
  endDate: validDateStringSchema.optional(),
  sortBy: z
    .enum(['date_desc', 'date_asc', 'amount_desc', 'amount_asc'])
    .optional(),
  page: z.coerce.number().int().min(1).max(10000).optional(),
  limit: z.coerce.number().int().min(1).max(500).optional(),
});

export const createExpenseSchema = z
  .object({
    tripId: objectIdSchema.optional(),
    title: z.string().trim().min(1, 'Expense title is required').max(140),
    category: z
      .enum(['Stay', 'Food', 'Transport', 'Activities', 'Shopping'])
      .optional(),
    amountPaise: z
      .number({ invalid_type_error: 'amountPaise must be a number' })
      .int('amountPaise must be an integer (paise, not floating-point rupees)')
      .positive('amountPaise must be greater than 0')
      .max(MAX_SAFE_PAISE, 'amountPaise exceeds maximum supported amount'),
    originalCurrency: currencyEnum.optional(),
    originalAmountMinor: z.number().int().positive().max(MAX_SAFE_PAISE).optional(),
    exchangeRateToInr: z.number().positive().max(100000).optional(),
    paidBy: objectIdSchema,
    splitMode: z.enum(['equal', 'custom']).default('equal'),
    participantIds: z.array(objectIdSchema).min(1).optional(),
    splits: z.array(splitEntrySchema).min(1).optional(),
    expenseDate: validDateStringSchema.optional(),
    notes: z.string().trim().max(400).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.splitMode === 'custom') {
      if (!data.splits || data.splits.length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['splits'],
          message: 'Custom split mode requires a non-empty splits array',
        });
        return;
      }
      const uniqueIds = new Set(data.splits.map((s) => s.userId));
      if (uniqueIds.size !== data.splits.length) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['splits'],
          message: 'Duplicate participant entries are not allowed in custom splits',
        });
        return;
      }
      const sum = data.splits.reduce((acc, s) => acc + s.amountPaise, 0);
      if (sum !== data.amountPaise) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['splits'],
          message: `Custom splits sum (${sum} paise) must equal amountPaise (${data.amountPaise} paise)`,
        });
      }
    }
  });

export const updateExpenseSchema = z
  .object({
    title: z.string().trim().min(1).max(140).optional(),
    category: z
      .enum(['Stay', 'Food', 'Transport', 'Activities', 'Shopping'])
      .optional(),
    amountPaise: z.number().int().positive().max(MAX_SAFE_PAISE).optional(),
    originalCurrency: currencyEnum.optional(),
    originalAmountMinor: z.number().int().positive().max(MAX_SAFE_PAISE).optional(),
    exchangeRateToInr: z.number().positive().max(100000).optional(),
    paidBy: objectIdSchema.optional(),
    splitMode: z.enum(['equal', 'custom']).optional(),
    participantIds: z.array(objectIdSchema).min(1).optional(),
    splits: z.array(splitEntrySchema).min(1).optional(),
    expenseDate: validDateStringSchema.optional(),
    notes: z.string().trim().max(400).optional(),
    version: z.number().int().min(0).optional(),
  })
  .superRefine((data, ctx) => {
    if (Array.isArray(data.splits)) {
      const uniqueIds = new Set(data.splits.map((s) => s.userId));
      if (uniqueIds.size !== data.splits.length) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['splits'],
          message: 'Duplicate participant entries are not allowed in custom splits',
        });
      }
    }
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });
