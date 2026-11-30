import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { protect, requireAdmin } from '../middleware/auth.js';
import {
  getStats,
  listUsers,
  getUser,
  updateUser,
  setRole,
  setStatus,
  forceLogout,
  sendReset,
  deleteUser,
  listAnnouncements,
  createAnnouncement,
  listLogs,
} from '../controllers/adminController.js';

const router = Router();

// Every admin route needs a logged-in administrator.
router.use(protect, requireAdmin);

const announceLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many announcements. Please wait a while.' },
});

router.get('/stats', getStats);
router.get('/users', listUsers);
router.route('/users/:id').get(getUser).patch(updateUser).delete(deleteUser);
router.patch('/users/:id/role', setRole);
router.patch('/users/:id/status', setStatus);
router.post('/users/:id/logout', forceLogout);
router.post('/users/:id/send-reset', sendReset);
router.route('/announcements').get(listAnnouncements).post(announceLimiter, createAnnouncement);
router.get('/logs', listLogs);

export default router;
