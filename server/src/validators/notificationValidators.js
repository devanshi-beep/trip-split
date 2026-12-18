import { z } from 'zod';
import { NOTIFICATION_CATEGORIES } from '../models/Notification.js';

export const notificationIdParamSchema = z.object({
  notificationId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Must be a valid 24-character MongoDB ObjectId'),
});

export const listNotificationsQuerySchema = z.object({
  unreadOnly: z.enum(['true', 'false']).optional(),
  category: z.enum(['all', ...NOTIFICATION_CATEGORIES]).optional(),
  page: z.coerce.number().int().min(1).max(1000).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});
