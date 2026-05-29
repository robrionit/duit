import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware';
import { asyncHandler } from '../middleware/error.middleware';
import { prisma } from '../config/database';
import { z } from 'zod';

const router = Router();

router.get(
  '/',
  authenticate,
  asyncHandler(async (req, res) => {
    const accounts = await prisma.account.findMany({
      where: { userId: req.user!.id },
      orderBy: { name: 'asc' },
    });

    res.status(200).json({
      success: true,
      data: { accounts },
    });
  })
);

router.post(
  '/',
  authenticate,
  asyncHandler(async (req, res) => {
    const schema = z.object({
      name: z.string().min(1),
      type: z.enum(['BANK', 'EWALLET', 'CASH', 'CREDIT_CARD', 'INVESTMENT', 'LOAN', 'OTHER']),
      balance: z.number().default(0),
      currency: z.string().length(3).default('IDR'),
      color: z.string().default('#3B82F6'),
      icon: z.string().default('bank'),
      isDefault: z.boolean().default(false),
    });

    const data = schema.parse(req.body);

    const account = await prisma.account.create({
      data: { ...data, userId: req.user!.id },
    });

    res.status(201).json({
      success: true,
      message: 'Account created successfully',
      data: { account },
    });
  })
);

export default router;
