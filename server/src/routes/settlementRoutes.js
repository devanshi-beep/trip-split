import { Router } from 'express';
import {
  confirmSettlement,
  listSettlements,
} from '../controllers/settlementController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { confirmSettlementSchema } from '../validators/settlementValidators.js';

const router = Router();

router.use(requireAuth);

router.get('/', listSettlements);
router.post(
  '/confirm',
  validate({ body: confirmSettlementSchema }),
  confirmSettlement
);

export default router;
