import { z } from 'zod';

const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, 'Must be a valid 24-character MongoDB ObjectId');

const isoDateOnlyRegex = /^\d{4}-\d{2}-\d{2}$/;

export const settlementIdParamSchema = z.object({
  settlementId: objectIdSchema,
});

export const listSettlementsQuerySchema = z.object({
  tripId: objectIdSchema.optional(),
  status: z
    .enum(['all', 'pending', 'awaiting_verification', 'completed', 'disputed', 'cancelled'])
    .optional(),
  memberId: objectIdSchema.optional(),
  fromDate: z.string().regex(isoDateOnlyRegex, 'fromDate must be YYYY-MM-DD').optional(),
  toDate: z.string().regex(isoDateOnlyRegex, 'toDate must be YYYY-MM-DD').optional(),
});

export const confirmSettlementSchema = z.object({
  tripId: objectIdSchema,
  fromUserId: objectIdSchema,
  toUserId: objectIdSchema,
  amountPaise: z
    .number({ invalid_type_error: 'amountPaise must be a number' })
    .int('amountPaise must be an integer (paise)')
    .positive('amountPaise must be greater than 0')
    .max(100000000000, 'amountPaise exceeds maximum supported amount'),
  upiRef: z.string().trim().max(80).optional(),
  note: z.string().trim().max(200).optional(),
  expectedSettlementVersion: z.number().int().min(0).optional(),
});

export const initiateSettlementSchema = z.object({
  tripId: objectIdSchema,
  fromUserId: objectIdSchema,
  toUserId: objectIdSchema,
  amountPaise: z
    .number({ invalid_type_error: 'amountPaise must be a number' })
    .int('amountPaise must be an integer (paise)')
    .positive('amountPaise must be greater than 0')
    .max(100000000000, 'amountPaise exceeds maximum supported amount'),
  note: z.string().trim().max(200).optional(),
  expectedSettlementVersion: z.number().int().min(0).optional(),
});

export const submitSettlementProofSchema = z.object({
  upiRef: z.string().trim().min(2, 'UPI reference / UTR is required').max(80),
  note: z.string().trim().max(200).optional(),
});

export const verifySettlementSchema = z
  .object({
    decision: z.enum(['approve', 'dispute']),
    disputeReason: z.string().trim().max(240).optional(),
    note: z.string().trim().max(200).optional(),
    expectedSettlementVersion: z.number().int().min(0).optional(),
  })
  .refine(
    (data) => data.decision !== 'dispute' || (data.disputeReason || '').trim().length >= 3,
    {
      message: 'Please enter a brief dispute reason (at least 3 characters)',
      path: ['disputeReason'],
    }
  );

export const cancelSettlementSchema = z.object({
  note: z.string().trim().max(200).optional(),
});

export const sendReminderSchema = z.object({
  tripId: objectIdSchema,
  fromUserId: objectIdSchema,
  toUserId: objectIdSchema,
  amountPaise: z
    .number({ invalid_type_error: 'amountPaise must be a number' })
    .int('amountPaise must be an integer (paise)')
    .positive('amountPaise must be greater than 0')
    .max(100000000000, 'amountPaise exceeds maximum supported amount'),
  message: z.string().trim().max(200).optional(),
});
