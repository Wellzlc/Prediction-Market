import { pgTable, uuid, varchar, timestamp, boolean, integer, pgEnum, inet, text, index, uniqueIndex } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// Enums
export const userRoleEnum = pgEnum('user_role', ['trader', 'market_maker', 'admin', 'oracle', 'auditor']);
export const userStatusEnum = pgEnum('user_status', ['active', 'suspended', 'banned', 'deleted']);
export const kycStatusEnum = pgEnum('kyc_status', ['pending', 'submitted', 'approved', 'rejected']);

// Users table
export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  username: varchar('username', { length: 50 }).notNull().unique(),
  passwordHash: varchar('password_hash', { length: 255 }).notNull(),
  
  // Role and status
  role: userRoleEnum('role').notNull().default('trader'),
  status: userStatusEnum('status').notNull().default('active'),
  kycStatus: kycStatusEnum('kyc_status').default('pending'),
  
  // Security features
  twoFactorEnabled: boolean('two_factor_enabled').default(false),
  twoFactorSecret: varchar('two_factor_secret', { length: 255 }),
  
  // Email verification
  emailVerified: boolean('email_verified').default(false),
  emailVerificationToken: varchar('email_verification_token', { length: 255 }),
  
  // Password reset
  passwordResetToken: varchar('password_reset_token', { length: 255 }),
  passwordResetExpires: timestamp('password_reset_expires'),
  
  // Login tracking
  lastLoginAt: timestamp('last_login_at'),
  loginCount: integer('login_count').default(0),
  
  // Timestamps
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => ({
  emailIdx: index('idx_users_email').on(table.email),
  usernameIdx: index('idx_users_username').on(table.username),
  statusIdx: index('idx_users_status').on(table.status),
}));

// User sessions table
export const userSessions = pgTable('user_sessions', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  tokenHash: varchar('token_hash', { length: 255 }).notNull().unique(),
  
  // Session metadata
  ipAddress: inet('ip_address'),
  userAgent: text('user_agent'),
  
  // Expiration
  expiresAt: timestamp('expires_at').notNull(),
  revokedAt: timestamp('revoked_at'),
  
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  userIdx: index('idx_sessions_user').on(table.userId),
  tokenIdx: uniqueIndex('idx_sessions_token').on(table.tokenHash),
  expiresIdx: index('idx_sessions_expires').on(table.expiresAt),
}));

// API keys table
export const apiKeys = pgTable('api_keys', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  
  name: varchar('name', { length: 100 }).notNull(),
  keyHash: varchar('key_hash', { length: 255 }).notNull().unique(),
  lastFourChars: varchar('last_four_chars', { length: 4 }).notNull(),
  
  // Permissions
  permissions: text('permissions').array(),
  
  // Restrictions
  ipWhitelist: inet('ip_whitelist').array(),
  
  // Usage tracking
  lastUsedAt: timestamp('last_used_at'),
  usageCount: integer('usage_count').default(0),
  
  // Expiration
  expiresAt: timestamp('expires_at'),
  revokedAt: timestamp('revoked_at'),
  
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  userIdx: index('idx_api_keys_user').on(table.userId),
  keyHashIdx: uniqueIndex('idx_api_keys_hash').on(table.keyHash),
}));

// User profiles table (additional user information)
export const userProfiles = pgTable('user_profiles', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }).unique(),
  
  // Profile information
  displayName: varchar('display_name', { length: 100 }),
  bio: text('bio'),
  avatarUrl: varchar('avatar_url', { length: 500 }),
  
  // Preferences
  timezone: varchar('timezone', { length: 50 }).default('UTC'),
  locale: varchar('locale', { length: 10 }).default('en-US'),
  currency: varchar('currency', { length: 3 }).default('USD'),
  
  // Trading preferences
  defaultSlippage: integer('default_slippage').default(100), // basis points
  autoClosePositions: boolean('auto_close_positions').default(false),
  
  // Notification preferences
  emailNotifications: boolean('email_notifications').default(true),
  pushNotifications: boolean('push_notifications').default(true),
  tradingAlerts: boolean('trading_alerts').default(true),
  marketingEmails: boolean('marketing_emails').default(false),
  
  // Statistics (denormalized for performance)
  totalTrades: integer('total_trades').default(0),
  winRate: integer('win_rate'), // percentage
  profitLoss: varchar('profit_loss', { length: 50 }), // stored as string for precision
  
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => ({
  userIdx: uniqueIndex('idx_profiles_user').on(table.userId),
}));

// Login attempts table (for rate limiting and security)
export const loginAttempts = pgTable('login_attempts', {
  id: uuid('id').defaultRandom().primaryKey(),
  
  // Identification
  email: varchar('email', { length: 255 }),
  ipAddress: inet('ip_address').notNull(),
  userAgent: text('user_agent'),
  
  // Attempt details
  success: boolean('success').notNull(),
  failureReason: varchar('failure_reason', { length: 100 }),
  
  // User reference (if successful)
  userId: uuid('user_id').references(() => users.id),
  
  attemptedAt: timestamp('attempted_at').defaultNow().notNull(),
}, (table) => ({
  emailIdx: index('idx_login_attempts_email').on(table.email),
  ipIdx: index('idx_login_attempts_ip').on(table.ipAddress),
  attemptedAtIdx: index('idx_login_attempts_time').on(table.attemptedAt),
}));

// Device tracking table
export const userDevices = pgTable('user_devices', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  
  // Device information
  deviceId: varchar('device_id', { length: 255 }).notNull(),
  deviceName: varchar('device_name', { length: 100 }),
  deviceType: varchar('device_type', { length: 50 }), // mobile, desktop, tablet
  
  // Browser/App information
  platform: varchar('platform', { length: 50 }),
  browser: varchar('browser', { length: 50 }),
  browserVersion: varchar('browser_version', { length: 20 }),
  
  // Security
  trusted: boolean('trusted').default(false),
  lastIpAddress: inet('last_ip_address'),
  
  // Timestamps
  firstSeenAt: timestamp('first_seen_at').defaultNow().notNull(),
  lastSeenAt: timestamp('last_seen_at').defaultNow().notNull(),
  
}, (table) => ({
  userIdx: index('idx_devices_user').on(table.userId),
  deviceIdx: index('idx_devices_device').on(table.deviceId),
  userDeviceIdx: uniqueIndex('idx_user_device').on(table.userId, table.deviceId),
}));

// Relations
export const usersRelations = relations(users, ({ one, many }) => ({
  profile: one(userProfiles, {
    fields: [users.id],
    references: [userProfiles.userId],
  }),
  sessions: many(userSessions),
  apiKeys: many(apiKeys),
  devices: many(userDevices),
  loginAttempts: many(loginAttempts),
}));

export const userSessionsRelations = relations(userSessions, ({ one }) => ({
  user: one(users, {
    fields: [userSessions.userId],
    references: [users.id],
  }),
}));

export const apiKeysRelations = relations(apiKeys, ({ one }) => ({
  user: one(users, {
    fields: [apiKeys.userId],
    references: [users.id],
  }),
}));

export const userProfilesRelations = relations(userProfiles, ({ one }) => ({
  user: one(users, {
    fields: [userProfiles.userId],
    references: [users.id],
  }),
}));

export const userDevicesRelations = relations(userDevices, ({ one }) => ({
  user: one(users, {
    fields: [userDevices.userId],
    references: [users.id],
  }),
}));