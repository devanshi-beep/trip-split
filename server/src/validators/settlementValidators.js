import { z } from 'zod';

const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, 'Must be a valid 24-character MongoDB ObjectId');

export const confirmSettlementSchema = z.object({
  tripId: objectIdSchema,
  fromUserId: objectIdSchema,
  toUserId: objectIdSchema,
  amountPaise: z
    .number({ invalid_type_error: 'amountPaise must be a number' })
    .int('amountPaise must be an integer (paise)')
    .positive('amountPaise must be greater than 0'),
  upiRef: z.string().trim().max(80).optional(),
  note: z.string().trim().max(200).optional(),
  expectedSettlementVersion: z.number().int().min(0).optional(),
});
