import { Router } from 'express';
import {
  createExpense,
  deleteExpense,
  getExpenseById,
  listExpenses,
  parseReceiptUpload,
  updateExpense,
} from '../controllers/expenseController.js';
import { requireAuth } from '../middleware/auth.js';
import { uploadReceiptImage } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import {
  createExpenseSchema,
  expenseIdParamSchema,
  listExpensesQuerySchema,
  updateExpenseSchema,
} from '../validators/expenseValidators.js';

const router = Router();

router.use(requireAuth);

router.post(
  '/parse-receipt',
  uploadReceiptImage.single('receipt'),
  parseReceiptUpload
);

router
  .route('/')
  .get(validate({ query: listExpensesQuerySchema }), listExpenses)
  .post(validate({ body: createExpenseSchema }), createExpense);

router
  .route('/:expenseId')
  .get(validate({ params: expenseIdParamSchema }), getExpenseById)
  .patch(validate({ params: expenseIdParamSchema, body: updateExpenseSchema }), updateExpense)
  .put(validate({ params: expenseIdParamSchema, body: updateExpenseSchema }), updateExpense)
  .delete(validate({ params: expenseIdParamSchema }), deleteExpense);

export default router;
