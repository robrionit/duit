import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware';
import { asyncHandler } from '../middleware/error.middleware';
import { prisma } from '../config/database';

const router = Router();

router.get(
  '/',
  authenticate,
  asyncHandler(async (req, res) => {
    const categories = await prisma.category.findMany({
      where: { userId: req.user!.id, isActive: true },
      orderBy: { name: 'asc' },
    });

    res.status(200).json({
      success: true,
      data: { categories },
    });
  })
);

export default router;
