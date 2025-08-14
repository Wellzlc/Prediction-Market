import { z } from 'zod';

// User validation schemas
export const userRegistrationSchema = z.object({
  email: z.string().email('Invalid email address'),
  username: z.string()
    .min(3, 'Username must be at least 3 characters')
    .max(20, 'Username must be at most 20 characters')
    .regex(/^[a-zA-Z0-9_]+$/, 'Username can only contain letters, numbers, and underscores'),
  password: z.string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number')
    .regex(/[^A-Za-z0-9]/, 'Password must contain at least one special character'),
  algorandAddress: z.string()
    .regex(/^[A-Z2-7]{58}$/, 'Invalid Algorand address')
    .optional(),
  referralCode: z.string().optional()
});

export const userLoginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
  twoFactorCode: z.string().length(6).optional()
});

// Market validation schemas
export const marketCreateSchema = z.object({
  title: z.string()
    .min(10, 'Title must be at least 10 characters')
    .max(500, 'Title must be at most 500 characters'),
  description: z.string()
    .min(20, 'Description must be at least 20 characters')
    .max(5000, 'Description must be at most 5000 characters'),
  category: z.enum(['crypto', 'weather', 'sports', 'politics', 'entertainment', 'other']),
  subcategory: z.string().optional(),
  marketType: z.enum(['binary', 'multiple_choice', 'scalar']),
  resolutionSource: z.string().max(100).optional(),
  resolutionCriteria: z.string()
    .min(20, 'Resolution criteria must be at least 20 characters')
    .max(2000, 'Resolution criteria must be at most 2000 characters'),
  startDate: z.string().datetime(),
  endDate: z.string().datetime(),
  outcomes: z.array(z.string()).min(2).max(10).optional(),
  metadata: z.record(z.any()).optional(),
  tags: z.array(z.string()).max(10).optional()
}).refine(data => {
  const start = new Date(data.startDate);
  const end = new Date(data.endDate);
  return end > start;
}, {
  message: 'End date must be after start date',
  path: ['endDate']
}).refine(data => {
  if (data.marketType === 'multiple_choice') {
    return data.outcomes && data.outcomes.length >= 2;
  }
  return true;
}, {
  message: 'Multiple choice markets must have at least 2 outcomes',
  path: ['outcomes']
});

// Trade validation schemas
export const tradeCreateSchema = z.object({
  marketId: z.string().uuid('Invalid market ID'),
  outcomeId: z.string().uuid('Invalid outcome ID').optional(),
  tradeType: z.enum(['buy', 'sell']),
  positionType: z.enum(['yes', 'no']),
  shares: z.number()
    .positive('Shares must be positive')
    .max(1000000, 'Maximum shares exceeded'),
  maxPrice: z.number()
    .min(0.01)
    .max(0.99)
    .optional(),
  minPrice: z.number()
    .min(0.01)
    .max(0.99)
    .optional()
}).refine(data => {
  if (data.maxPrice && data.minPrice) {
    return data.maxPrice > data.minPrice;
  }
  return true;
}, {
  message: 'Max price must be greater than min price',
  path: ['maxPrice']
});

// Wallet validation schemas
export const depositSchema = z.object({
  currency: z.enum(['ALGO', 'USDC']),
  amount: z.number()
    .positive('Amount must be positive')
    .max(1000000, 'Maximum deposit exceeded'),
  algorandTxId: z.string()
    .regex(/^[A-Z0-9]{52}$/, 'Invalid transaction ID')
    .optional()
});

export const withdrawalSchema = z.object({
  currency: z.enum(['ALGO', 'USDC']),
  amount: z.number()
    .positive('Amount must be positive')
    .max(100000, 'Maximum withdrawal exceeded'),
  destinationAddress: z.string()
    .regex(/^[A-Z2-7]{58}$/, 'Invalid Algorand address')
});

// Comment validation schema
export const commentCreateSchema = z.object({
  marketId: z.string().uuid('Invalid market ID'),
  content: z.string()
    .min(1, 'Comment cannot be empty')
    .max(1000, 'Comment must be at most 1000 characters'),
  parentId: z.string().uuid('Invalid parent comment ID').optional()
});

// Utility validation functions
export function validateEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

export function validateAlgorandAddress(address: string): boolean {
  const algorandRegex = /^[A-Z2-7]{58}$/;
  return algorandRegex.test(address);
}

export function validateUUID(uuid: string): boolean {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(uuid);
}

export function sanitizeInput(input: string): string {
  // Remove any potential XSS attempts
  return input
    .replace(/[<>]/g, '')
    .replace(/javascript:/gi, '')
    .replace(/on\w+\s*=/gi, '')
    .trim();
}

export function validateDateRange(startDate: Date, endDate: Date): boolean {
  const now = new Date();
  return startDate >= now && endDate > startDate;
}

// API response validation
export const apiResponseSchema = z.object({
  success: z.boolean(),
  data: z.any().optional(),
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.any().optional()
  }).optional(),
  metadata: z.object({
    timestamp: z.string().datetime(),
    requestId: z.string()
  }).optional()
});

// Pagination validation
export const paginationSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).default('desc')
});

// Search/filter validation
export const marketFilterSchema = z.object({
  category: z.enum(['crypto', 'weather', 'sports', 'politics', 'entertainment', 'other']).optional(),
  status: z.enum(['pending', 'active', 'closed', 'resolved', 'cancelled']).optional(),
  creatorId: z.string().uuid().optional(),
  search: z.string().max(100).optional(),
  tags: z.array(z.string()).optional(),
  minVolume: z.number().min(0).optional(),
  maxVolume: z.number().min(0).optional(),
  startDateFrom: z.string().datetime().optional(),
  startDateTo: z.string().datetime().optional(),
  endDateFrom: z.string().datetime().optional(),
  endDateTo: z.string().datetime().optional()
}).merge(paginationSchema);