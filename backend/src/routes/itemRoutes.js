import { Router } from 'express';
import {
  createItem,
  listItems,
  getMyItems,
  getItemById,
  updateItem,
  deleteItem,
  flagItem,
} from '../controllers/itemController.js';
import { requireAuth, optionalAuth } from '../middleware/auth.js';
import { uploadItemImage } from '../middleware/upload.js';

const router = Router();

router.get('/', optionalAuth, listItems);
router.get('/my', requireAuth, getMyItems);
router.get('/:id', optionalAuth, getItemById);
router.post('/', requireAuth, uploadItemImage.single('image'), createItem);
router.put('/:id', requireAuth, updateItem);
router.delete('/:id', requireAuth, deleteItem);
router.post('/:id/flag', requireAuth, flagItem);

export default router;
