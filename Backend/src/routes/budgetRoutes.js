import { Router } from 'express';
import { protect } from '../middleware/auth.js';
import { listBudgets, createBudget, updateBudget, deleteBudget } from '../controllers/budgetController.js';

const router = Router();

router.use(protect);

router.route('/').get(listBudgets).post(createBudget);
router.route('/:id').patch(updateBudget).delete(deleteBudget);

export default router;
