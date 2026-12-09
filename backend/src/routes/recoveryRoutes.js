import { Router } from 'express';
import {
  listMyRecoveries,
  getRecoveryByMatch,
  scheduleHandoff,
  postRecoveryMessage,
  updateRecoveryStatus,
} from '../controllers/recoveryController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);
router.get('/', listMyRecoveries);
router.get('/:matchId', getRecoveryByMatch);
router.post('/:matchId/schedule', scheduleHandoff);
router.post('/:matchId/messages', postRecoveryMessage);
router.patch('/:matchId/status', updateRecoveryStatus);

export default router;
