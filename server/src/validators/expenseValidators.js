import { z } from 'zod';

const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, 'Must be a valid 24-character MongoDB ObjectId');

const currencyEnum = z.enum(['INR', 'USD', 'EUR', 'GBP', 'THB', 'AED', 'SGD', 'JPY']);

const splitEntrySchema = z.object({
  userId: objectIdSchema,
  amountPaise: z
    .number({ invalid_type_error: 'Split amountPaise must be a number' })
    .int('Split amountPaise must be an integer (paise)')
    .min(0, 'Split amountPaise cannot be negative'),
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
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  sortBy: z
    .enum(['date_desc', 'date_asc', 'amount_desc', 'amount_asc'])
    .optional(),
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
      .positive('amountPaise must be greater than 0'),
    originalCurrency: currencyEnum.optional(),
    originalAmountMinor: z.number().int().positive().optional(),
    exchangeRateToInr: z.number().positive().optional(),
    paidBy: objectIdSchema,
    splitMode: z.enum(['equal', 'custom']).default('equal'),
    participantIds: z.array(objectIdSchema).min(1).optional(),
    splits: z.array(splitEntrySchema).min(1).optional(),
    expenseDate: z.string().optional(),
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
    amountPaise: z.number().int().positive().optional(),
    originalCurrency: currencyEnum.optional(),
    originalAmountMinor: z.number().int().positive().optional(),
    exchangeRateToInr: z.number().positive().optional(),
    paidBy: objectIdSchema.optional(),
    splitMode: z.enum(['equal', 'custom']).optional(),
    participantIds: z.array(objectIdSchema).min(1).optional(),
    splits: z.array(splitEntrySchema).min(1).optional(),
    expenseDate: z.string().optional(),
    notes: z.string().trim().max(400).optional(),
    version: z.number().int().min(0).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });
