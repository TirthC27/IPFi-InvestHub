import { Router } from 'express';
import multer from 'multer';
import uploadController from '../controllers/upload.controller';

const router = Router();

// Configure multer for memory storage
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 100 * 1024 * 1024, // 100MB max
  },
});

// Upload content file
router.post('/content', upload.single('file'), uploadController.uploadContent);

// Upload thumbnail
router.post('/thumbnail', upload.single('file'), uploadController.uploadThumbnail);

// Save user profile
router.post('/profile', uploadController.saveProfile);

// Get content by CID
router.get('/content/:cid', uploadController.getContent);

// Get user profile
router.get('/profile/:wallet', uploadController.getProfile);

// Get user stats
router.get('/profile/:wallet/stats', uploadController.getUserStats);

// Get posts index
router.get('/posts', uploadController.getPostsIndex);

export default router;
