import { Router } from 'express';
import {
  cancelSettlement,
  confirmSettlement,
  initiateSettlement,
  listSettlements,
  sendPaymentReminder,
  submitSettlementProof,
  verifySettlement,
} from '../controllers/settlementController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  cancelSettlementSchema,
  confirmSettlementSchema,
  initiateSettlementSchema,
  listSettlementsQuerySchema,
  sendReminderSchema,
  settlementIdParamSchema,
  submitSettlementProofSchema,
  verifySettlementSchema,
} from '../validators/settlementValidators.js';

const router = Router();

router.use(requireAuth);

router.get('/', validate({ query: listSettlementsQuerySchema }), listSettlements);
router.post(
  '/initiate',
  validate({ body: initiateSettlementSchema }),
  initiateSettlement
);
router.patch(
  '/:settlementId/submit',
  validate({ params: settlementIdParamSchema, body: submitSettlementProofSchema }),
  submitSettlementProof
);
router.patch(
  '/:settlementId/verify',
  validate({ params: settlementIdParamSchema, body: verifySettlementSchema }),
  verifySettlement
);
router.patch(
  '/:settlementId/cancel',
  validate({ params: settlementIdParamSchema, body: cancelSettlementSchema }),
  cancelSettlement
);
router.post(
  '/confirm',
  validate({ body: confirmSettlementSchema }),
  confirmSettlement
);
router.post(
  '/remind',
  validate({ body: sendReminderSchema }),
  sendPaymentReminder
);

export default router;
