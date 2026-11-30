import { Router } from 'express';
import { protect } from '../middleware/auth.js';
import {
  listNotifications,
  unreadCount,
  markNotification,
  markAllRead,
  deleteNotification,
  clearRead,
} from '../controllers/notificationController.js';

const router = Router();

router.use(protect);

router.route('/').get(listNotifications).delete(clearRead);
router.get('/unread-count', unreadCount);
router.post('/read-all', markAllRead);
router.route('/:id').patch(markNotification).delete(deleteNotification);

export default router;
