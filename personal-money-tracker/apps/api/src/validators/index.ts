import { z } from 'zod';

// Common schemas
export const idSchema = z.string().cuid('Invalid ID format');

export const paginationSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});

export const dateRangeSchema = z.object({
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

// Auth schemas
export const registerSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
  name: z.string().min(2, 'Name must be at least 2 characters').optional(),
});

export const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const updateProfileSchema = z.object({
  name: z.string().min(2).optional(),
  avatarUrl: z.string().url().optional(),
  currency: z.string().length(3).optional(),
  timezone: z.string().optional(),
  language: z.string().length(2).optional(),
});

// Transaction schemas
export const transactionTypeSchema = z.enum(['INCOME', 'EXPENSE', 'TRANSFER', 'SAVING']);

export const createTransactionSchema = z.object({
  accountId: z.string().cuid(),
  categoryId: z.string().cuid().optional(),
  type: transactionTypeSchema,
  amount: z.number().positive('Amount must be positive'),
  description: z.string().max(255).optional(),
  notes: z.string().optional(),
  date: z.string().or(z.date()).default(new Date()),
  merchant: z.string().optional(),
  location: z.string().optional(),
  tags: z.array(z.string()).optional(),
  
  // For transfers
  targetAccountId: z.string().cuid().optional(),
  
  // For foreign currency
  originalAmount: z.number().positive().optional(),
  originalCurrency: z.string().length(3).optional(),
  exchangeRate: z.number().positive().optional(),
});

export const updateTransactionSchema = createTransactionSchema.partial();

export const transactionQuerySchema = z.object({
  accountId: z.string().cuid().optional(),
  categoryId: z.string().cuid().optional(),
  type: transactionTypeSchema.optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  minAmount: z.number().optional(),
  maxAmount: z.number().optional(),
  search: z.string().optional(),
  ...paginationSchema.shape,
});

// Account schemas
export const accountTypeSchema = z.enum(['BANK', 'EWALLET', 'CASH', 'CREDIT_CARD', 'INVESTMENT', 'LOAN', 'OTHER']);

export const createAccountSchema = z.object({
  name: z.string().min(1, 'Account name is required').max(100),
  type: accountTypeSchema,
  subtype: z.string().optional(),
  balance: z.number().default(0),
  currency: z.string().length(3).default('IDR'),
  color: z.string().regex(/^#[0-9A-F]{6}$/i).default('#3B82F6'),
  icon: z.string().default('bank'),
  institution: z.string().optional(),
  accountNumber: z.string().optional(),
  creditLimit: z.number().positive().optional(),
  isDefault: z.boolean().default(false),
});

export const updateAccountSchema = createAccountSchema.partial();

// Category schemas
export const categoryTypeSchema = z.enum(['INCOME', 'EXPENSE']);

export const createCategorySchema = z.object({
  name: z.string().min(1, 'Category name is required').max(100),
  type: categoryTypeSchema,
  icon: z.string().default('folder'),
  color: z.string().regex(/^#[0-9A-F]{6}$/i).default('#6B7280'),
  parentId: z.string().cuid().optional(),
  hasBudget: z.boolean().default(false),
  budgetLimit: z.number().positive().optional(),
  budgetPeriod: z.enum(['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY']).optional(),
});

export const updateCategorySchema = createCategorySchema.partial();

// Budget schemas
export const budgetPeriodSchema = z.enum(['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY']);

export const createBudgetSchema = z.object({
  categoryId: z.string().cuid().optional(),
  amount: z.number().positive('Budget amount must be positive'),
  period: budgetPeriodSchema,
  periodStart: z.string().or(z.date()),
  periodEnd: z.string().or(z.date()),
  rolloverEnabled: z.boolean().default(false),
  alertThreshold: z.number().min(0).max(100).default(80),
});

export const updateBudgetSchema = createBudgetSchema.partial();

// Goal schemas
export const autoSaveTypeSchema = z.enum(['PERCENTAGE', 'FIXED_AMOUNT', 'ROUND_UP']);

export const createGoalSchema = z.object({
  name: z.string().min(1, 'Goal name is required').max(100),
  description: z.string().optional(),
  targetAmount: z.number().positive('Target amount must be positive'),
  deadline: z.string().or(z.date()).optional(),
  icon: z.string().default('target'),
  color: z.string().regex(/^#[0-9A-F]{6}$/i).default('#10B981'),
  autoSaveEnabled: z.boolean().default(false),
  autoSaveType: autoSaveTypeSchema.optional(),
  autoSaveValue: z.number().positive().optional(),
});

export const updateGoalSchema = createGoalSchema.partial();

// Transfer schema
export const transferSchema = z.object({
  fromAccountId: z.string().cuid(),
  toAccountId: z.string().cuid(),
  amount: z.number().positive('Amount must be positive'),
  description: z.string().optional(),
  date: z.string().or(z.date()).default(new Date()),
  fee: z.number().nonnegative().default(0),
});

// Bulk import schema
export const bulkImportSchema = z.object({
  transactions: z.array(z.object({
    accountId: z.string().cuid(),
    categoryId: z.string().cuid().optional(),
    type: transactionTypeSchema,
    amount: z.number().positive(),
    description: z.string().optional(),
    date: z.string().or(z.date()),
  })).min(1),
});

// OCR schema
export const ocrResultSchema = z.object({
  merchant: z.string().optional(),
  total: z.string().optional(),
  date: z.string().optional(),
  items: z.array(z.object({
    name: z.string(),
    price: z.string(),
    quantity: z.number().optional(),
  })).optional(),
  rawText: z.string(),
});

// Export all schemas for use in other files
export const validationSchemas = {
  register: registerSchema,
  login: loginSchema,
  updateProfile: updateProfileSchema,
  createTransaction: createTransactionSchema,
  updateTransaction: updateTransactionSchema,
  transactionQuery: transactionQuerySchema,
  createAccount: createAccountSchema,
  updateAccount: updateAccountSchema,
  createCategory: createCategorySchema,
  updateCategory: updateCategorySchema,
  createBudget: createBudgetSchema,
  updateBudget: updateBudgetSchema,
  createGoal: createGoalSchema,
  updateGoal: updateGoalSchema,
  transfer: transferSchema,
  bulkImport: bulkImportSchema,
  ocrResult: ocrResultSchema,
};
