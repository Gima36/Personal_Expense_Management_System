import { Router } from 'express';
import { protect } from '../middleware/auth.js';
import {
  listRecurring,
  createRecurring,
  updateRecurring,
  deleteRecurring,
  payRecurring,
  skipRecurring,
} from '../controllers/recurringController.js';

const router = Router();

router.use(protect);

router.route('/').get(listRecurring).post(createRecurring);
router.route('/:id').patch(updateRecurring).delete(deleteRecurring);
router.post('/:id/pay', payRecurring);
router.post('/:id/skip', skipRecurring);

export default router;
