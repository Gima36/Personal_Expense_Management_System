import { Router } from 'express';
import { protect } from '../middleware/auth.js';
import {
  listGoals,
  createGoal,
  updateGoal,
  deleteGoal,
  listContributions,
  addContribution,
  deleteContribution,
} from '../controllers/goalController.js';

const router = Router();

router.use(protect);

router.route('/').get(listGoals).post(createGoal);
router.route('/:id').patch(updateGoal).delete(deleteGoal);
router.route('/:id/contributions').get(listContributions).post(addContribution);
router.delete('/:id/contributions/:cid', deleteContribution);

export default router;
