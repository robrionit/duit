import { Router } from 'express';
import { z } from 'zod';
import { authService } from '../services/auth.service';
import { authenticate } from '../middleware/auth.middleware';
import { asyncHandler, errors } from '../middleware/error.middleware';
import { registerSchema, loginSchema, updateProfileSchema } from '../validators';

const router = Router();

/**
 * POST /api/auth/register
 * Register a new user
 */
router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const body = registerSchema.parse(req.body);

    const result = await authService.register(body.email, body.password, body.name);

    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      data: result,
    });
  })
);

/**
 * POST /api/auth/login
 * Login user
 */
router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const body = loginSchema.parse(req.body);

    const result = await authService.login(body.email, body.password);

    res.status(200).json({
      success: true,
      message: 'Login successful',
      data: result,
    });
  })
);

/**
 * POST /api/auth/refresh
 * Refresh access token
 */
router.post(
  '/refresh',
  asyncHandler(async (req, res) => {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      throw errors.badRequest('Refresh token is required');
    }

    const result = await authService.refreshToken(refreshToken);

    res.status(200).json({
      success: true,
      message: 'Token refreshed successfully',
      data: result,
    });
  })
);

/**
 * POST /api/auth/link-telegram
 * Link Telegram account to user
 */
router.post(
  '/link-telegram',
  authenticate,
  asyncHandler(async (req, res) => {
    const schema = z.object({
      telegramChatId: z.string(),
    });

    const { telegramChatId } = schema.parse(req.body);

    const user = await authService.linkTelegram(req.user!.id, telegramChatId);

    res.status(200).json({
      success: true,
      message: 'Telegram account linked successfully',
      data: { user },
    });
  })
);

/**
 * POST /api/auth/unlink-telegram
 * Unlink Telegram account from user
 */
router.post(
  '/unlink-telegram',
  authenticate,
  asyncHandler(async (req, res) => {
    const user = await authService.unlinkTelegram(req.user!.id);

    res.status(200).json({
      success: true,
      message: 'Telegram account unlinked successfully',
      data: { user },
    });
  })
);

/**
 * GET /api/auth/me
 * Get current user profile
 */
router.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    res.status(200).json({
      success: true,
      data: {
        user: req.user,
      },
    });
  })
);

/**
 * PUT /api/auth/profile
 * Update user profile
 */
router.put(
  '/profile',
  authenticate,
  asyncHandler(async (req, res) => {
    const data = updateProfileSchema.parse(req.body);

    const user = await authService.updateProfile(req.user!.id, data);

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      data: { user },
    });
  })
);

/**
 * POST /api/auth/change-password
 * Change user password
 */
router.post(
  '/change-password',
  authenticate,
  asyncHandler(async (req, res) => {
    const schema = z.object({
      currentPassword: z.string().min(1, 'Current password is required'),
      newPassword: z.string()
        .min(8, 'Password must be at least 8 characters')
        .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
        .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
        .regex(/[0-9]/, 'Password must contain at least one number'),
    });

    const { currentPassword, newPassword } = schema.parse(req.body);

    const result = await authService.changePassword(
      req.user!.id,
      currentPassword,
      newPassword
    );

    res.status(200).json({
      success: true,
      message: result.message,
    });
  })
);

export default router;
