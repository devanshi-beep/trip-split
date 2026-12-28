import { Router } from 'express';
import {
  deleteTripConversation,
  getAiProviderStatus,
  getTripConversation,
  getTripInsights,
  postCheckDuplicate,
  postSearchExpenses,
  postSuggestExpense,
  postTripChat,
  postTripSummary,
} from '../controllers/aiController.js';
import { requireAuth, requireTripRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  aiChatBodySchema,
  aiCheckDuplicateBodySchema,
  aiSearchExpensesBodySchema,
  aiSuggestExpenseBodySchema,
  aiTripIdParamSchema,
} from '../validators/aiValidators.js';

const router = Router();

router.use(requireAuth);

router.get('/status', getAiProviderStatus);

router.post(
  '/suggest-expense',
  validate({ body: aiSuggestExpenseBodySchema }),
  postSuggestExpense
);

router.get(
  '/trips/:tripId/conversation',
  validate({ params: aiTripIdParamSchema }),
  requireTripRole(['organizer', 'member']),
  getTripConversation
);

router.delete(
  '/trips/:tripId/conversation',
  validate({ params: aiTripIdParamSchema }),
  requireTripRole(['organizer', 'member']),
  deleteTripConversation
);

router.post(
  '/trips/:tripId/chat',
  validate({ params: aiTripIdParamSchema, body: aiChatBodySchema }),
  requireTripRole(['organizer', 'member']),
  postTripChat
);

router.get(
  '/trips/:tripId/insights',
  validate({ params: aiTripIdParamSchema }),
  requireTripRole(['organizer', 'member']),
  getTripInsights
);

router.post(
  '/trips/:tripId/summary',
  validate({ params: aiTripIdParamSchema }),
  requireTripRole(['organizer', 'member']),
  postTripSummary
);

router.post(
  '/trips/:tripId/check-duplicate',
  validate({ params: aiTripIdParamSchema, body: aiCheckDuplicateBodySchema }),
  requireTripRole(['organizer', 'member']),
  postCheckDuplicate
);

router.post(
  '/trips/:tripId/search-expenses',
  validate({ params: aiTripIdParamSchema, body: aiSearchExpensesBodySchema }),
  requireTripRole(['organizer', 'member']),
  postSearchExpenses
);

export default router;
