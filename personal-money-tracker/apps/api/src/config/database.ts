import { PrismaClient } from '@prisma/client';
import Redis from 'ioredis';
import { logger } from './logger';

// Prisma Client singleton
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

// Redis connection
const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';

export const redis = new Redis(redisUrl, {
  maxRetriesPerRequest: 3,
  retryDelayOnFailures: 100,
});

redis.on('connect', () => {
  logger.info('✅ Redis connected');
});

redis.on('error', (error) => {
  logger.error('❌ Redis error:', error);
});

// Graceful shutdown for database connections
export async function gracefulShutdown() {
  try {
    await prisma.$disconnect();
    logger.info('Prisma disconnected');
    
    await redis.quit();
    logger.info('Redis disconnected');
  } catch (error) {
    logger.error('Error during shutdown:', error);
    process.exit(1);
  }
}

process.on('beforeExit', () => {
  gracefulShutdown();
});

export default prisma;
