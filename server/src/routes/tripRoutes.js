import { Router } from 'express';
import {
  addTripMember,
  createTrip,
  deleteTrip,
  getTripById,
  getTripSettlementPlan,
  listTrips,
  manageTripInvite,
  removeTripMember,
  updateTrip,
} from '../controllers/tripController.js';
import { createExpense, listExpenses } from '../controllers/expenseController.js';
import {
  exportTripCsvReport,
  exportTripPdfReport,
  getShareableTripSummary,
} from '../controllers/analyticsController.js';
import { requireAuth, requireTripRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  addTripMemberSchema,
  createTripSchema,
  listTripsQuerySchema,
  tripIdParamSchema,
  tripMemberParamSchema,
  updateInviteSchema,
  updateTripSchema,
} from '../validators/tripValidators.js';
import { createExpenseSchema, listExpensesQuerySchema } from '../validators/expenseValidators.js';

const router = Router();

router.use(requireAuth);

router
  .route('/')
  .get(validate({ query: listTripsQuerySchema }), listTrips)
  .post(validate({ body: createTripSchema }), createTrip);

router
  .route('/:tripId')
  .get(
    validate({ params: tripIdParamSchema }),
    requireTripRole(['organizer', 'member']),
    getTripById
  )
  .patch(
    validate({ params: tripIdParamSchema, body: updateTripSchema }),
    requireTripRole(['organizer']),
    updateTrip
  )
  .put(
    validate({ params: tripIdParamSchema, body: updateTripSchema }),
    requireTripRole(['organizer']),
    updateTrip
  )
  .delete(
    validate({ params: tripIdParamSchema }),
    requireTripRole(['organizer']),
    deleteTrip
  );

router.post(
  '/:tripId/members',
  validate({ params: tripIdParamSchema, body: addTripMemberSchema }),
  requireTripRole(['organizer']),
  addTripMember
);

router.delete(
  '/:tripId/members/:memberUserId',
  validate({ params: tripMemberParamSchema }),
  requireTripRole(['organizer', 'member']),
  removeTripMember
);

router.post(
  '/:tripId/invite',
  validate({ params: tripIdParamSchema, body: updateInviteSchema }),
  requireTripRole(['organizer']),
  manageTripInvite
);

router.get(
  '/:tripId/settlement-plan',
  validate({ params: tripIdParamSchema }),
  requireTripRole(['organizer', 'member']),
  getTripSettlementPlan
);

router.get(
  '/:tripId/summary',
  validate({ params: tripIdParamSchema }),
  requireTripRole(['organizer', 'member']),
  getShareableTripSummary
);

router.get(
  '/:tripId/report.pdf',
  validate({ params: tripIdParamSchema }),
  requireTripRole(['organizer', 'member']),
  exportTripPdfReport
);

router.get(
  '/:tripId/report.csv',
  validate({ params: tripIdParamSchema }),
  requireTripRole(['organizer', 'member']),
  exportTripCsvReport
);

router
  .route('/:tripId/expenses')
  .get(
    validate({ params: tripIdParamSchema, query: listExpensesQuerySchema }),
    requireTripRole(['organizer', 'member']),
    listExpenses
  )
  .post(
    validate({ params: tripIdParamSchema, body: createExpenseSchema }),
    requireTripRole(['organizer', 'member']),
    createExpense
  );

export default router;
