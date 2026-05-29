import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware';
import { asyncHandler } from '../middleware/error.middleware';

const router = Router();

router.get(
  '/monthly',
  authenticate,
  asyncHandler(async (req, res) => {
    res.status(200).json({
      success: true,
      message: 'Monthly report endpoint - to be implemented',
    });
  })
);

export default router;
