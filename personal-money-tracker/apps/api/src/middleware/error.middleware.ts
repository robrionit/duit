import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';

// Custom error class for API errors
export class ApiError extends Error {
  statusCode: number;
  isOperational: boolean;
  details?: any;

  constructor(
    message: string,
    statusCode: number = 500,
    isOperational: boolean = true,
    details?: any
  ) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    this.details = details;
    Error.captureStackTrace(this, this.constructor);
  }
}

// Error types
export enum ErrorType {
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  AUTHENTICATION_ERROR = 'AUTHENTICATION_ERROR',
  AUTHORIZATION_ERROR = 'AUTHORIZATION_ERROR',
  NOT_FOUND_ERROR = 'NOT_FOUND_ERROR',
  DATABASE_ERROR = 'DATABASE_ERROR',
  EXTERNAL_SERVICE_ERROR = 'EXTERNAL_SERVICE_ERROR',
}

// Common error responses
export const errors = {
  // 400 Bad Request
  badRequest: (message: string = 'Bad request', details?: any) =>
    new ApiError(message, 400, true, details),

  // 401 Unauthorized
  unauthorized: (message: string = 'Unauthorized') =>
    new ApiError(message, 401, true),

  // 403 Forbidden
  forbidden: (message: string = 'Forbidden') =>
    new ApiError(message, 403, true),

  // 404 Not Found
  notFound: (message: string = 'Resource not found') =>
    new ApiError(message, 404, true),

  // 409 Conflict
  conflict: (message: string = 'Resource already exists') =>
    new ApiError(message, 409, true),

  // 422 Unprocessable Entity
  validation: (message: string = 'Validation error', details?: any) =>
    new ApiError(message, 422, true, details),

  // 500 Internal Server Error
  internal: (message: string = 'Internal server error') =>
    new ApiError(message, 500, false),

  // 503 Service Unavailable
  unavailable: (message: string = 'Service unavailable') =>
    new ApiError(message, 503, true),
};

// Error handling middleware
export const errorHandler = (
  err: Error | ApiError,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  // Log error
  logger.error({
    message: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method,
  });

  // Handle ApiError
  if (err instanceof ApiError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
      ...(err.details && { details: err.details }),
    });
  }

  // Handle Prisma errors
  if (err.name === 'PrismaClientKnownRequestError') {
    return res.status(400).json({
      success: false,
      message: 'Database error occurred',
      ...(process.env.NODE_ENV === 'development' && { details: err.message }),
    });
  }

  // Handle JWT errors
  if (err.name === 'JsonWebTokenError') {
    return res.status(401).json({
      success: false,
      message: 'Invalid token',
    });
  }

  if (err.name === 'TokenExpiredError') {
    return res.status(401).json({
      success: false,
      message: 'Token expired',
    });
  }

  // Default error response
  return res.status(500).json({
    success: false,
    message: process.env.NODE_ENV === 'production' 
      ? 'Internal server error' 
      : err.message,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
};

// Async handler wrapper to catch async errors
export const asyncHandler = (fn: Function) => (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

// Not found middleware
export const notFound = (req: Request, res: Response, next: NextFunction) => {
  throw errors.notFound(`Route ${req.originalUrl} not found`);
};
