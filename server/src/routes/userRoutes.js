import { Router } from 'express';
import {
  changeMyPassword,
  deleteMyAccount,
  exportMyData,
  getMyProfile,
  updateMyProfile,
  verifyMyUpi,
} from '../controllers/userController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  changePasswordSchema,
  deleteAccountSchema,
  updateProfileSchema,
  verifyUpiSchema,
} from '../validators/authValidators.js';

const router = Router();

router.use(requireAuth);
router
  .route('/me')
  .get(getMyProfile)
  .patch(validate({ body: updateProfileSchema }), updateMyProfile)
  .delete(validate({ body: deleteAccountSchema }), deleteMyAccount);

router.post('/me/upi/verify', validate({ body: verifyUpiSchema }), verifyMyUpi);
router.post('/me/password', validate({ body: changePasswordSchema }), changeMyPassword);
router.get('/me/export', exportMyData);

export default router;
