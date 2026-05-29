import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../config/database';
import { errors, asyncHandler } from './error.middleware';

// Extend Express Request type
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        name?: string;
      };
    }
  }
}

// JWT payload interface
interface JWTPayload {
  id: string;
  email: string;
  iat?: number;
  exp?: number;
}

// Authentication middleware
export const authenticate = asyncHandler(
  async (req: Request, res: Response, next: NextFunction) => {
    // Get token from header
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw errors.unauthorized('No token provided');
    }

    const token = authHeader.split(' ')[1];

    try {
      // Verify token
      const decoded = jwt.verify(token, process.env.JWT_SECRET!) as JWTPayload;

      // Check if user still exists
      const user = await prisma.user.findUnique({
        where: { id: decoded.id },
        select: {
          id: true,
          email: true,
          name: true,
        },
      });

      if (!user) {
        throw errors.unauthorized('User not found');
      }

      // Attach user to request
      req.user = user;
      next();
    } catch (error) {
      if (error instanceof jwt.JsonWebTokenError) {
        throw errors.unauthorized('Invalid token');
      }
      if (error instanceof jwt.TokenExpiredError) {
        throw errors.unauthorized('Token expired');
      }
      throw error;
    }
  }
);

// Optional authentication (doesn't fail if no token)
export const optionalAuth = asyncHandler(
  async (req: Request, res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization;
    
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];
      
      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET!) as JWTPayload;
        
        const user = await prisma.user.findUnique({
          where: { id: decoded.id },
          select: {
            id: true,
            email: true,
            name: true,
          },
        });

        if (user) {
          req.user = user;
        }
      } catch (error) {
        // Ignore errors for optional auth
      }
    }
    
    next();
  }
);

// Admin middleware (if you need admin roles in the future)
export const requireAdmin = asyncHandler(
  async (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      throw errors.unauthorized();
    }

    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { role: true },
    });

    if (user?.role !== 'ADMIN') {
      throw errors.forbidden('Admin access required');
    }

    next();
  }
);

// Telegram bot verification
export const verifyTelegramWebhook = asyncHandler(
  async (req: Request, res: Response, next: NextFunction) => {
    // Telegram webhook verification can be added here
    // For now, we'll allow all requests from Telegram IPs
    next();
  }
);
