import { Router } from 'express';
import {
  getRecommendations,
  saveUserProfile,
  getUserProfile,
} from '../controllers/recommendationController.js';

const router = Router();

router.post('/recommendations', getRecommendations);
router.post('/profiles', saveUserProfile);
router.get('/profiles/:email', getUserProfile);

export default router;
