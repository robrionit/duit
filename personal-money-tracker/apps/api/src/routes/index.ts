import { Router } from 'express';
import { authenticate, optionalAuth } from '../middleware/auth.middleware';
import { asyncHandler } from '../middleware/error.middleware';

const router = Router();

// Account routes
import accountRoutes from './account.routes';
import categoryRoutes from './category.routes';
import budgetRoutes from './budget.routes';
import goalRoutes from './goal.routes';
import reportRoutes from './report.routes';

router.use('/accounts', accountRoutes);
router.use('/categories', categoryRoutes);
router.use('/budgets', budgetRoutes);
router.use('/goals', goalRoutes);
router.use('/reports', reportRoutes);

/**
 * GET /api/accounts (placeholder - actual routes in account.routes.ts)
 */
router.get(
  '/accounts',
  authenticate,
  asyncHandler(async (req, res) => {
    // Placeholder - implement in account.routes.ts
    res.status(200).json({
      success: true,
      message: 'Account routes placeholder',
    });
  })
);

export default router;
