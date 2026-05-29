import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../config/database';
import { errors } from '../middleware/error.middleware';
import type { User } from '@prisma/client';

export class AuthService {
  /**
   * Register a new user
   */
  async register(email: string, password: string, name?: string) {
    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      throw errors.conflict('Email already registered');
    }

    // Hash password
    const saltRounds = 12;
    const passwordHash = await bcrypt.hash(password, saltRounds);

    // Create user with default settings and categories
    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        name: name || null,
        settings: {
          create: {},
        },
      },
      include: {
        settings: true,
      },
    });

    // Create default categories for the user
    await this.createDefaultCategories(user.id);

    // Create default account (Cash)
    await prisma.account.create({
      data: {
        userId: user.id,
        name: 'Cash',
        type: 'CASH',
        balance: 0,
        isDefault: true,
      },
    });

    // Generate tokens
    const token = this.generateToken(user);
    const refreshToken = this.generateRefreshToken(user);

    return {
      user: this.sanitizeUser(user),
      token,
      refreshToken,
    };
  }

  /**
   * Login user
   */
  async login(email: string, password: string) {
    // Find user
    const user = await prisma.user.findUnique({
      where: { email },
      include: {
        settings: true,
      },
    });

    if (!user || !user.passwordHash) {
      throw errors.unauthorized('Invalid email or password');
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);

    if (!isPasswordValid) {
      throw errors.unauthorized('Invalid email or password');
    }

    // Generate tokens
    const token = this.generateToken(user);
    const refreshToken = this.generateRefreshToken(user);

    return {
      user: this.sanitizeUser(user),
      token,
      refreshToken,
    };
  }

  /**
   * Refresh access token
   */
  async refreshToken(refreshToken: string) {
    try {
      const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET!) as {
        id: string;
        email: string;
      };

      const user = await prisma.user.findUnique({
        where: { id: decoded.id },
        include: {
          settings: true,
        },
      });

      if (!user) {
        throw errors.unauthorized('User not found');
      }

      const newToken = this.generateToken(user);
      const newRefreshToken = this.generateRefreshToken(user);

      return {
        token: newToken,
        refreshToken: newRefreshToken,
      };
    } catch (error) {
      throw errors.unauthorized('Invalid refresh token');
    }
  }

  /**
   * Link Telegram account
   */
  async linkTelegram(userId: string, telegramChatId: string) {
    // Check if chat ID is already linked
    const existingLink = await prisma.user.findFirst({
      where: { telegramChatId },
    });

    if (existingLink && existingLink.id !== userId) {
      throw errors.conflict('Telegram account already linked to another user');
    }

    const user = await prisma.user.update({
      where: { id: userId },
      data: {
        telegramChatId,
        isTelegramLinked: true,
      },
      include: {
        settings: true,
      },
    });

    return this.sanitizeUser(user);
  }

  /**
   * Unlink Telegram account
   */
  async unlinkTelegram(userId: string) {
    const user = await prisma.user.update({
      where: { id: userId },
      data: {
        telegramChatId: null,
        isTelegramLinked: false,
      },
      include: {
        settings: true,
      },
    });

    return this.sanitizeUser(user);
  }

  /**
   * Update user profile
   */
  async updateProfile(userId: string, data: Partial<User>) {
    const user = await prisma.user.update({
      where: { id: userId },
      data,
      include: {
        settings: true,
      },
    });

    return this.sanitizeUser(user);
  }

  /**
   * Change password
   */
  async changePassword(userId: string, currentPassword: string, newPassword: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user || !user.passwordHash) {
      throw errors.unauthorized('Please login with your current password first');
    }

    // Verify current password
    const isValid = await bcrypt.compare(currentPassword, user.passwordHash);

    if (!isValid) {
      throw errors.unauthorized('Current password is incorrect');
    }

    // Hash new password
    const saltRounds = 12;
    const passwordHash = await bcrypt.hash(newPassword, saltRounds);

    await prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    });

    return { success: true, message: 'Password changed successfully' };
  }

  /**
   * Generate JWT access token
   */
  private generateToken(user: User): string {
    return jwt.sign(
      {
        id: user.id,
        email: user.email,
      },
      process.env.JWT_SECRET!,
      {
        expiresIn: process.env.JWT_EXPIRES_IN || '7d',
      }
    );
  }

  /**
   * Generate JWT refresh token
   */
  private generateRefreshToken(user: User): string {
    return jwt.sign(
      {
        id: user.id,
        email: user.email,
      },
      process.env.JWT_REFRESH_SECRET!,
      {
        expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '30d',
      }
    );
  }

  /**
   * Sanitize user object (remove sensitive data)
   */
  private sanitizeUser(user: User & { settings?: any }) {
    const { passwordHash, ...sanitizedUser } = user;
    return sanitizedUser;
  }

  /**
   * Create default categories for new user
   */
  private async createDefaultCategories(userId: string) {
    const expenseCategories = [
      { name: 'Food & Dining', icon: 'restaurant', color: '#FF6B6B' },
      { name: 'Transportation', icon: 'car', color: '#4ECDC4' },
      { name: 'Shopping', icon: 'shopping-bag', color: '#45B7D1' },
      { name: 'Entertainment', icon: 'film', color: '#96CEB4' },
      { name: 'Bills & Utilities', icon: 'file-text', color: '#FFEAA7' },
      { name: 'Healthcare', icon: 'heart', color: '#FD79A8' },
      { name: 'Education', icon: 'book', color: '#A29BFE' },
      { name: 'Personal Care', icon: 'smile', color: '#FDCB6E' },
      { name: 'Home & Garden', icon: 'home', color: '#00B894' },
      { name: 'Insurance', icon: 'shield', color: '#6C5CE7' },
      { name: 'Savings', icon: 'piggy-bank', color: '#00CEC9' },
      { name: 'Others', icon: 'more-horizontal', color: '#B2BEC3' },
    ];

    const incomeCategories = [
      { name: 'Salary', icon: 'wallet', color: '#00B894' },
      { name: 'Business', icon: 'briefcase', color: '#0984E3' },
      { name: 'Investment', icon: 'trending-up', color: '#6C5CE7' },
      { name: 'Gift', icon: 'gift', color: '#FD79A8' },
      { name: 'Others', icon: 'more-horizontal', color: '#B2BEC3' },
    ];

    const categories = [
      ...expenseCategories.map((c) => ({ ...c, type: 'EXPENSE' as const })),
      ...incomeCategories.map((c) => ({ ...c, type: 'INCOME' as const })),
    ];

    await prisma.category.createMany({
      data: categories.map((category) => ({
        userId,
        name: category.name,
        type: category.type,
        icon: category.icon,
        color: category.color,
        isSystem: true,
      })),
    });
  }
}

export const authService = new AuthService();
