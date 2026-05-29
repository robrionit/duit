import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware';
import { asyncHandler } from '../middleware/error.middleware';
import { prisma } from '../config/database';

const router = Router();

router.get(
  '/',
  authenticate,
  asyncHandler(async (req, res) => {
    const budgets = await prisma.budget.findMany({
      where: { userId: req.user!.id },
      include: { category: true },
    });

    res.status(200).json({
      success: true,
      data: { budgets },
    });
  })
);

export default router;
