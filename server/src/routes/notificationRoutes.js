import { Router } from 'express';
import {
  listMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../controllers/notificationController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  listNotificationsQuerySchema,
  notificationIdParamSchema,
} from '../validators/notificationValidators.js';

const router = Router();

router.use(requireAuth);

router.get('/', validate({ query: listNotificationsQuerySchema }), listMyNotifications);
router.patch('/read-all', markAllNotificationsRead);
router.patch(
  '/:notificationId/read',
  validate({ params: notificationIdParamSchema }),
  markNotificationRead
);

export default router;
