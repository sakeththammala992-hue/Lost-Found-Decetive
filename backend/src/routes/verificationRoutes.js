import { Router } from 'express';
import {
  initiateVerification,
  getVerificationByMatch,
  submitVerificationAnswers,
  adminOrFinderOverrideVerify,
} from '../controllers/verificationController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);
router.post('/initiate/:matchId', initiateVerification);
router.get('/:matchId', getVerificationByMatch);
router.post('/:id/submit', submitVerificationAnswers);
router.post('/:id/review', adminOrFinderOverrideVerify);

export default router;
