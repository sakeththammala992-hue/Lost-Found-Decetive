import { Router } from 'express';
import {
  getAdminStats,
  getAnalytics,
  listUsers,
  updateUserAccess,
  listFlaggedItems,
  listAgentLogs,
} from '../controllers/adminController.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth, requireAdmin);
router.get('/stats', getAdminStats);
router.get('/analytics', getAnalytics);
router.get('/users', listUsers);
router.patch('/users/:id', updateUserAccess);
router.get('/flagged', listFlaggedItems);
router.get('/agent-logs', listAgentLogs);

export default router;
