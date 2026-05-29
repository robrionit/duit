import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware';
import { asyncHandler } from '../middleware/error.middleware';
import { prisma } from '../config/database';
import { z } from 'zod';

const router = Router();

/**
 * GET /api/transactions
 * List all transactions with filtering and pagination
 */
router.get(
  '/',
  authenticate,
  asyncHandler(async (req, res) => {
    const { page = '1', limit = '20', type, categoryId, accountId, startDate, endDate, search } = req.query;

    const where: any = {
      userId: req.user!.id,
    };

    if (type) where.type = type;
    if (categoryId) where.categoryId = categoryId;
    if (accountId) where.accountId = accountId;
    
    if (startDate || endDate) {
      where.date = {};
      if (startDate) where.date.gte = new Date(startDate as string);
      if (endDate) where.date.lte = new Date(endDate as string);
    }

    if (search) {
      where.OR = [
        { description: { contains: search as string, mode: 'insensitive' } },
        { merchant: { contains: search as string, mode: 'insensitive' } },
        { notes: { contains: search as string, mode: 'insensitive' } },
      ];
    }

    const transactions = await prisma.transaction.findMany({
      where,
      include: {
        account: true,
        category: true,
      },
      orderBy: { date: 'desc' },
      skip: (Number(page) - 1) * Number(limit),
      take: Number(limit),
    });

    const total = await prisma.transaction.count({ where });

    res.status(200).json({
      success: true,
      data: {
        transactions,
        pagination: {
          page: Number(page),
          limit: Number(limit),
          total,
          totalPages: Math.ceil(total / Number(limit)),
        },
      },
    });
  })
);

/**
 * POST /api/transactions
 * Create a new transaction
 */
router.post(
  '/',
  authenticate,
  asyncHandler(async (req, res) => {
    const schema = z.object({
      accountId: z.string().cuid(),
      categoryId: z.string().cuid().optional(),
      type: z.enum(['INCOME', 'EXPENSE', 'TRANSFER', 'SAVING']),
      amount: z.number().positive(),
      description: z.string().optional(),
      notes: z.string().optional(),
      date: z.string().or(z.date()).default(new Date()),
      merchant: z.string().optional(),
      tags: z.array(z.string()).optional(),
    });

    const data = schema.parse(req.body);

    const transaction = await prisma.transaction.create({
      data: {
        ...data,
        userId: req.user!.id,
        date: new Date(data.date),
      },
      include: {
        account: true,
        category: true,
      },
    });

    // Update account balance
    if (data.type === 'EXPENSE') {
      await prisma.account.update({
        where: { id: data.accountId },
        data: { balance: { decrement: data.amount } },
      });
    } else if (data.type === 'INCOME') {
      await prisma.account.update({
        where: { id: data.accountId },
        data: { balance: { increment: data.amount } },
      });
    }

    res.status(201).json({
      success: true,
      message: 'Transaction created successfully',
      data: { transaction },
    });
  })
);

/**
 * PUT /api/transactions/:id
 * Update a transaction
 */
router.put(
  '/:id',
  authenticate,
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    
    const transaction = await prisma.transaction.findFirst({
      where: { id, userId: req.user!.id },
    });

    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: 'Transaction not found',
      });
    }

    const schema = z.object({
      accountId: z.string().cuid().optional(),
      categoryId: z.string().cuid().optional(),
      type: z.enum(['INCOME', 'EXPENSE', 'TRANSFER', 'SAVING']).optional(),
      amount: z.number().positive().optional(),
      description: z.string().optional(),
      notes: z.string().optional(),
      date: z.string().or(z.date()).optional(),
      merchant: z.string().optional(),
      tags: z.array(z.string()).optional(),
    });

    const data = schema.parse(req.body);

    const updated = await prisma.transaction.update({
      where: { id },
      data,
      include: {
        account: true,
        category: true,
      },
    });

    res.status(200).json({
      success: true,
      message: 'Transaction updated successfully',
      data: { transaction: updated },
    });
  })
);

/**
 * DELETE /api/transactions/:id
 * Delete a transaction
 */
router.delete(
  '/:id',
  authenticate,
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    
    const transaction = await prisma.transaction.findFirst({
      where: { id, userId: req.user!.id },
    });

    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: 'Transaction not found',
      });
    }

    await prisma.transaction.delete({
      where: { id },
    });

    res.status(200).json({
      success: true,
      message: 'Transaction deleted successfully',
    });
  })
);

export default router;
