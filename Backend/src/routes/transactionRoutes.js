import { Router } from 'express';
import { protect } from '../middleware/auth.js';
import {
  listTransactions,
  createTransaction,
  updateTransaction,
  deleteTransaction,
  getSummary,
  exportCsv,
} from '../controllers/transactionController.js';

const router = Router();

router.use(protect);

router.get('/summary', getSummary);
router.get('/export', exportCsv);
router.route('/').get(listTransactions).post(createTransaction);
router.route('/:id').patch(updateTransaction).delete(deleteTransaction);

export default router;
