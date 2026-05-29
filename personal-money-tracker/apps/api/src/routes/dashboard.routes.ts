import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware';
import { asyncHandler } from '../middleware/error.middleware';
import { prisma } from '../config/database';

const router = Router();

/**
 * GET /api/dashboard/summary
 * Get dashboard summary with income, expense, and balance
 */
router.get(
  '/summary',
  authenticate,
  asyncHandler(async (req, res) => {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);

    // Get all transactions for current month
    const transactions = await prisma.transaction.findMany({
      where: {
        userId: req.user!.id,
        date: {
          gte: startOfMonth,
          lte: endOfMonth,
        },
      },
    });

    const income = transactions
      .filter((t) => t.type === 'INCOME')
      .reduce((sum, t) => sum + Number(t.amount), 0);

    const expense = transactions
      .filter((t) => t.type === 'EXPENSE')
      .reduce((sum, t) => sum + Number(t.amount), 0);

    // Get total balance from all accounts
    const accounts = await prisma.account.findMany({
      where: {
        userId: req.user!.id,
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        type: true,
        balance: true,
        color: true,
        icon: true,
      },
    });

    const totalBalance = accounts.reduce((sum, acc) => sum + Number(acc.balance), 0);

    // Get recent transactions
    const recentTransactions = await prisma.transaction.findMany({
      where: {
        userId: req.user!.id,
      },
      include: {
        account: {
          select: {
            name: true,
            icon: true,
          },
        },
        category: {
          select: {
            name: true,
            icon: true,
            color: true,
          },
        },
      },
      orderBy: { date: 'desc' },
      take: 10,
    });

    res.status(200).json({
      success: true,
      data: {
        summary: {
          income,
          expense,
          balance: income - expense,
          totalBalance,
          period: {
            start: startOfMonth,
            end: endOfMonth,
          },
        },
        accounts,
        recentTransactions,
      },
    });
  })
);

/**
 * GET /api/dashboard/balance-overview
 * Get balance overview by account type
 */
router.get(
  '/balance-overview',
  authenticate,
  asyncHandler(async (req, res) => {
    const accounts = await prisma.account.findMany({
      where: {
        userId: req.user!.id,
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        type: true,
        balance: true,
        currency: true,
        color: true,
        icon: true,
      },
      orderBy: { balance: 'desc' },
    });

    // Group by type
    const byType: Record<string, number> = {};
    accounts.forEach((acc) => {
      if (!byType[acc.type]) {
        byType[acc.type] = 0;
      }
      byType[acc.type] += Number(acc.balance);
    });

    res.status(200).json({
      success: true,
      data: {
        accounts,
        byType,
        total: accounts.reduce((sum, acc) => sum + Number(acc.balance), 0),
      },
    });
  })
);

/**
 * GET /api/dashboard/monthly-trend
 * Get monthly income/expense trend
 */
router.get(
  '/monthly-trend',
  authenticate,
  asyncHandler(async (req, res) => {
    const months = 6;
    const now = new Date();
    const trend = [];

    for (let i = months - 1; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const startDate = date;
      const endDate = new Date(now.getFullYear(), now.getMonth() - i + 1, 0);

      const transactions = await prisma.transaction.findMany({
        where: {
          userId: req.user!.id,
          date: {
            gte: startDate,
            lte: endDate,
          },
        },
      });

      const income = transactions
        .filter((t) => t.type === 'INCOME')
        .reduce((sum, t) => sum + Number(t.amount), 0);

      const expense = transactions
        .filter((t) => t.type === 'EXPENSE')
        .reduce((sum, t) => sum + Number(t.amount), 0);

      trend.push({
        month: date.toLocaleDateString('id-ID', { month: 'short', year: '2-digit' }),
        income,
        expense,
        balance: income - expense,
      });
    }

    res.status(200).json({
      success: true,
      data: { trend },
    });
  })
);

/**
 * GET /api/dashboard/category-breakdown
 * Get expense breakdown by category
 */
router.get(
  '/category-breakdown',
  authenticate,
  asyncHandler(async (req, res) => {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);

    const transactions = await prisma.transaction.findMany({
      where: {
        userId: req.user!.id,
        type: 'EXPENSE',
        date: {
          gte: startOfMonth,
          lte: endOfMonth,
        },
      },
      include: {
        category: {
          select: {
            id: true,
            name: true,
            color: true,
            icon: true,
          },
        },
      },
    });

    // Group by category
    const categoryMap: Record<string, any> = {};
    let total = 0;

    transactions.forEach((tx) => {
      const categoryId = tx.categoryId || 'uncategorized';
      const categoryName = tx.category?.name || 'Uncategorized';
      const amount = Number(tx.amount);

      if (!categoryMap[categoryId]) {
        categoryMap[categoryId] = {
          id: categoryId,
          name: categoryName,
          color: tx.category?.color || '#999',
          icon: tx.category?.icon || 'folder',
          amount: 0,
        };
      }

      categoryMap[categoryId].amount += amount;
      total += amount;
    });

    const breakdown = Object.values(categoryMap).map((cat: any) => ({
      ...cat,
      percentage: total > 0 ? Math.round((cat.amount / total) * 100) : 0,
    }));

    breakdown.sort((a, b) => b.amount - a.amount);

    res.status(200).json({
      success: true,
      data: {
        breakdown,
        total,
        period: {
          start: startOfMonth,
          end: endOfMonth,
        },
      },
    });
  })
);

export default router;
