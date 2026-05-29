import { Router } from 'express';
import { telegramBotService } from '../services/telegram.service';
import { prisma } from '../config/database';
import { asyncHandler, errors } from '../middleware/error.middleware';
import { authenticate } from '../middleware/auth.middleware';
import { z } from 'zod';

const router = Router();

/**
 * POST /api/telegram/webhook
 * Telegram webhook endpoint for receiving updates
 */
router.post(
  '/webhook',
  asyncHandler(async (req, res) => {
    // Telegram will send updates to this endpoint
    // The bot service handles the actual processing
    
    const update = req.body;
    
    // Log the update for debugging
    console.log('Telegram webhook received:', JSON.stringify(update, null, 2));
    
    // Acknowledge receipt to Telegram
    res.status(200).json({ ok: true });
  })
);

/**
 * GET /api/telegram/status
 * Get Telegram bot status
 */
router.get(
  '/status',
  asyncHandler(async (req, res) => {
    const isReady = telegramBotService.isBotReady();
    
    res.status(200).json({
      success: true,
      data: {
        isReady,
        isPolling: !process.env.TELEGRAM_WEBHOOK_URL,
        isWebhook: !!process.env.TELEGRAM_WEBHOOK_URL,
      },
    });
  })
);

/**
 * POST /api/telegram/link
 * Link Telegram account to user via web interface
 */
router.post(
  '/link',
  authenticate,
  asyncHandler(async (req, res) => {
    const schema = z.object({
      telegramChatId: z.string(),
    });

    const { telegramChatId } = schema.parse(req.body);

    // Check if chat ID is already linked to another user
    const existingLink = await prisma.user.findFirst({
      where: { telegramChatId },
    });

    if (existingLink && existingLink.id !== req.user!.id) {
      throw errors.conflict('This Telegram account is already linked to another user');
    }

    // Update user
    const user = await prisma.user.update({
      where: { id: req.user!.id },
      data: {
        telegramChatId,
        isTelegramLinked: true,
      },
    });

    res.status(200).json({
      success: true,
      message: 'Telegram account linked successfully',
      data: {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          isTelegramLinked: user.isTelegramLinked,
        },
      },
    });
  })
);

/**
 * POST /api/telegram/unlink
 * Unlink Telegram account from user
 */
router.post(
  '/unlink',
  authenticate,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.update({
      where: { id: req.user!.id },
      data: {
        telegramChatId: null,
        isTelegramLinked: false,
      },
    });

    res.status(200).json({
      success: true,
      message: 'Telegram account unlinked successfully',
      data: {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          isTelegramLinked: user.isTelegramLinked,
        },
      },
    });
  })
);

/**
 * POST /api/telegram/send-message
 * Send a message to user's Telegram (for notifications)
 */
router.post(
  '/send-message',
  authenticate,
  asyncHandler(async (req, res) => {
    const schema = z.object({
      message: z.string(),
      parseMode: z.enum(['Markdown', 'HTML', undefined]).optional(),
    });

    const { message, parseMode } = schema.parse(req.body);

    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: {
        telegramChatId: true,
        isTelegramLinked: true,
        settings: {
          select: {
            telegramNotifications: true,
          },
        },
      },
    });

    if (!user?.isTelegramLinked || !user.telegramChatId) {
      throw errors.badRequest('Telegram account not linked');
    }

    if (!user.settings?.telegramNotifications) {
      throw errors.badRequest('Telegram notifications are disabled');
    }

    // TODO: Implement sending message via bot
    // For now, just acknowledge
    
    res.status(200).json({
      success: true,
      message: 'Message queued for delivery',
    });
  })
);

export default router;
