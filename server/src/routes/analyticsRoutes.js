import { Router } from 'express';
import { getAnalytics } from '../controllers/analyticsController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { analyticsQuerySchema } from '../validators/tripValidators.js';

const router = Router();

router.use(requireAuth);
router.get('/', validate({ query: analyticsQuerySchema }), getAnalytics);

export default router;
