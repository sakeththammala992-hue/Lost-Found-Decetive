import { Router } from 'express';
import {
  listMyMatches,
  getMatchById,
  triggerManualScan,
  rejectMatch,
} from '../controllers/matchController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);
router.get('/', listMyMatches);
router.get('/:id', getMatchById);
router.post('/scan/:itemId', triggerManualScan);
router.post('/:id/reject', rejectMatch);

export default router;
