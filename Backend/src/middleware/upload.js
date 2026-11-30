import multer from 'multer';
import path from 'node:path';
import crypto from 'node:crypto';
import AppError from '../utils/AppError.js';

export const UPLOADS_DIR = path.resolve(import.meta.dirname, '..', '..', 'uploads');
export const AVATAR_DIR = path.join(UPLOADS_DIR, 'avatars');

const ALLOWED = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif' };

const storage = multer.diskStorage({
  destination: AVATAR_DIR,
  filename: (req, file, cb) => {
    cb(null, `${req.user._id}-${crypto.randomBytes(6).toString('hex')}${ALLOWED[file.mimetype]}`);
  },
});

export const uploadAvatar = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED[file.mimetype]) cb(null, true);
    else cb(new AppError('Please upload a JPG, PNG, WEBP or GIF image.', 400));
  },
}).single('avatar');
