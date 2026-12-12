import { Router } from 'express';
import { joinViaInvite, previewInvite } from '../controllers/inviteController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.get('/:token', previewInvite);
router.post('/:token/join', requireAuth, joinViaInvite);

export default router;
