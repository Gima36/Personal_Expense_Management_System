import { Router } from 'express';
import { protect } from '../middleware/auth.js';
import { uploadAvatar as avatarUpload } from '../middleware/upload.js';
import {
  getMe,
  updateMe,
  uploadAvatar,
  removeAvatar,
  requestPasswordCode,
  changePassword,
  deleteMe,
} from '../controllers/userController.js';

const router = Router();

router.use(protect);

router.route('/me').get(getMe).patch(updateMe).delete(deleteMe);
router.route('/me/avatar').post(avatarUpload, uploadAvatar).delete(removeAvatar);
router.post('/me/password/code', requestPasswordCode);
router.patch('/me/password', changePassword);

export default router;
