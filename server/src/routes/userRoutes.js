import { Router } from 'express';
import {
  getMyProfile,
  updateMyProfile,
  verifyMyUpi,
} from '../controllers/userController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { updateProfileSchema } from '../validators/authValidators.js';

const router = Router();

router.use(requireAuth);
router
  .route('/me')
  .get(getMyProfile)
  .patch(validate({ body: updateProfileSchema }), updateMyProfile);

router.post('/me/upi/verify', verifyMyUpi);

export default router;
