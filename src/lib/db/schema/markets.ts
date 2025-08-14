import { pgTable, uuid, varchar, text, timestamp, decimal, integer, pgEnum, jsonb, index, uniqueIndex } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';
import { users } from './users';

// Enums
export const marketTypeEnum = pgEnum('market_type', ['binary', 'categorical', 'scalar']);
export const marketStatusEnum = pgEnum('market_status', ['pending', 'active', 'closed', 'resolved', 'cancelled', 'disputed']);
export const resolutionSourceEnum = pgEnum('resolution_source', ['manual', 'oracle', 'consensus', 'automated']);

// Categories table
export const categories = pgTable('categories', {
  id: uuid('id').defaultRandom().primaryKey(),
  slug: varchar('slug', { length: 100 }).notNull().unique(),
  name: varchar('name', { length: 100 }).notNull(),
  description: text('description'),
  icon: varchar('icon', { length: 100 }),
  color: varchar('color', { length: 7 }), // hex color
  
  // Hierarchy
  parentId: uuid('parent_id').references((): any => categories.id),
  order: integer('order').default(0),
  
  // Statistics
  marketCount: integer('market_count').default(0),
  totalVolume: decimal('total_volume', { precision: 20, scale: 8 }).default('0'),
  
  // Status
  isActive: boolean('is_active').default(true),
  isFeatured: boolean('is_featured').default(false),
  
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => ({
  slugIdx: uniqueIndex('idx_categories_slug').on(table.slug),
  parentIdx: index('idx_categories_parent').on(table.parentId),
  activeIdx: index('idx_categories_active').on(table.isActive),
}));

// Markets table
export const markets = pgTable('markets', {
  id: uuid('id').defaultRandom().primaryKey(),
  slug: varchar('slug', { length: 255 }).notNull().unique(),
  
  // Basic information
  title: varchar('title', { length: 500 }).notNull(),
  description: text('description').notNull(),
  type: marketTypeEnum('type').notNull(),
  status: marketStatusEnum('status').notNull().default('pending'),
  
  // Relations
  categoryId: uuid('category_id').references(() => categories.id),
  creatorId: uuid('creator_id').notNull().references(() => users.id),
  
  // Financial metrics
  volume: decimal('volume', { precision: 20, scale: 8 }).default('0'),
  liquidity: decimal('liquidity', { precision: 20, scale: 8 }).default('0'),
  totalPositions: integer('total_positions').default(0),
  uniqueTraders: integer('unique_traders').default(0),
  
  // Trading parameters
  minBetAmount: decimal('min_bet_amount', { precision: 20, scale: 8 }).default('1'),
  maxBetAmount: decimal('max_bet_amount', { precision: 20, scale: 8 }).default('10000'),
  makerFee: decimal('maker_fee', { precision: 5, scale: 4 }).default('0.001'), // 0.1%
  takerFee: decimal('taker_fee', { precision: 5, scale: 4 }).default('0.002'), // 0.2%
  
  // Resolution
  resolutionCriteria: text('resolution_criteria').notNull(),
  resolutionSource: resolutionSourceEnum('resolution_source'),
  resolutionData: jsonb('resolution_data'),
  resolvedOutcomeId: uuid('resolved_outcome_id'),
  resolvedAt: timestamp('resolved_at'),
  resolverId: uuid('resolver_id').references(() => users.id),
  
  // Dispute handling
  disputeDeadline: timestamp('dispute_deadline'),
  disputeCount: integer('dispute_count').default(0),
  
  // Timing
  opensAt: timestamp('opens_at').defaultNow().notNull(),
  closesAt: timestamp('closes_at').notNull(),
  
  // Metadata
  metadata: jsonb('metadata').default('{}'),
  tags: text('tags').array(),
  imageUrl: varchar('image_url', { length: 500 }),
  
  // Timestamps
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => ({
  slugIdx: uniqueIndex('idx_markets_slug').on(table.slug),
  statusIdx: index('idx_markets_status').on(table.status),
  categoryIdx: index('idx_markets_category').on(table.categoryId),
  creatorIdx: index('idx_markets_creator').on(table.creatorId),
  closesIdx: index('idx_markets_closes').on(table.closesAt),
  volumeIdx: index('idx_markets_volume').on(table.volume),
  tagsIdx: index('idx_markets_tags').on(table.tags),
}));

// Market outcomes table
export const marketOutcomes = pgTable('market_outcomes', {
  id: uuid('id').defaultRandom().primaryKey(),
  marketId: uuid('market_id').notNull().references(() => markets.id, { onDelete: 'cascade' }),
  
  // Outcome details
  name: varchar('name', { length: 100 }).notNull(),
  description: text('description'),
  order: integer('order').default(0),
  
  // Probability and pricing
  initialProbability: decimal('initial_probability', { precision: 5, scale: 4 }).notNull(),
  currentProbability: decimal('current_probability', { precision: 5, scale: 4 }).notNull(),
  finalProbability: decimal('final_probability', { precision: 5, scale: 4 }),
  
  // Current market state
  bestBidPrice: decimal('best_bid_price', { precision: 10, scale: 8 }),
  bestAskPrice: decimal('best_ask_price', { precision: 10, scale: 8 }),
  lastTradePrice: decimal('last_trade_price', { precision: 10, scale: 8 }),
  
  // Volume and positions
  volume: decimal('volume', { precision: 20, scale: 8 }).default('0'),
  buyVolume: decimal('buy_volume', { precision: 20, scale: 8 }).default('0'),
  sellVolume: decimal('sell_volume', { precision: 20, scale: 8 }).default('0'),
  positions: integer('positions').default(0),
  
  // Resolution
  isWinner: boolean('is_winner'),
  
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => ({
  marketIdx: index('idx_outcomes_market').on(table.marketId),
  marketNameIdx: uniqueIndex('idx_market_outcome_name').on(table.marketId, table.name),
}));

// Market liquidity pools
export const liquidityPools = pgTable('liquidity_pools', {
  id: uuid('id').defaultRandom().primaryKey(),
  marketId: uuid('market_id').notNull().references(() => markets.id, { onDelete: 'cascade' }),
  
  // Pool configuration
  poolType: varchar('pool_type', { length: 20 }).notNull().default('amm'), // amm, order_book
  
  // Liquidity amounts
  totalLiquidity: decimal('total_liquidity', { precision: 20, scale: 8 }).notNull().default('0'),
  lockedLiquidity: decimal('locked_liquidity', { precision: 20, scale: 8 }).default('0'),
  
  // AMM parameters (for automated market makers)
  constantProduct: decimal('constant_product', { precision: 40, scale: 8 }), // k = x * y
  feeRate: decimal('fee_rate', { precision: 5, scale: 4 }).default('0.003'), // 0.3%
  
  // Pool state
  isActive: boolean('is_active').default(true),
  
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => ({
  marketIdx: uniqueIndex('idx_liquidity_market').on(table.marketId),
  activeIdx: index('idx_liquidity_active').on(table.isActive),
}));

// Liquidity providers
export const liquidityProviders = pgTable('liquidity_providers', {
  id: uuid('id').defaultRandom().primaryKey(),
  poolId: uuid('pool_id').notNull().references(() => liquidityPools.id, { onDelete: 'cascade' }),
  userId: uuid('user_id').notNull().references(() => users.id),
  
  // Contribution
  amountProvided: decimal('amount_provided', { precision: 20, scale: 8 }).notNull(),
  sharePercentage: decimal('share_percentage', { precision: 5, scale: 4 }).notNull(),
  
  // Rewards
  feesEarned: decimal('fees_earned', { precision: 20, scale: 8 }).default('0'),
  impermanentLoss: decimal('impermanent_loss', { precision: 20, scale: 8 }).default('0'),
  
  // Status
  isActive: boolean('is_active').default(true),
  
  joinedAt: timestamp('joined_at').defaultNow().notNull(),
  exitedAt: timestamp('exited_at'),
}, (table) => ({
  poolIdx: index('idx_lp_pool').on(table.poolId),
  userIdx: index('idx_lp_user').on(table.userId),
  poolUserIdx: uniqueIndex('idx_pool_user').on(table.poolId, table.userId),
}));

// Market price history (for charts)
export const marketPriceHistory = pgTable('market_price_history', {
  id: uuid('id').defaultRandom().primaryKey(),
  marketId: uuid('market_id').notNull().references(() => markets.id, { onDelete: 'cascade' }),
  outcomeId: uuid('outcome_id').notNull().references(() => marketOutcomes.id, { onDelete: 'cascade' }),
  
  // OHLCV data
  interval: varchar('interval', { length: 10 }).notNull(), // 1m, 5m, 15m, 1h, 4h, 1d
  timestamp: timestamp('timestamp').notNull(),
  open: decimal('open', { precision: 10, scale: 8 }).notNull(),
  high: decimal('high', { precision: 10, scale: 8 }).notNull(),
  low: decimal('low', { precision: 10, scale: 8 }).notNull(),
  close: decimal('close', { precision: 10, scale: 8 }).notNull(),
  volume: decimal('volume', { precision: 20, scale: 8 }).notNull(),
  tradeCount: integer('trade_count').notNull(),
  
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  marketIdx: index('idx_price_history_market').on(table.marketId),
  outcomeIdx: index('idx_price_history_outcome').on(table.outcomeId),
  timestampIdx: index('idx_price_history_timestamp').on(table.timestamp),
  marketTimeIdx: index('idx_price_history_market_time').on(table.marketId, table.interval, table.timestamp),
}));

// Market comments/discussion
export const marketComments = pgTable('market_comments', {
  id: uuid('id').defaultRandom().primaryKey(),
  marketId: uuid('market_id').notNull().references(() => markets.id, { onDelete: 'cascade' }),
  userId: uuid('user_id').notNull().references(() => users.id),
  
  // Comment hierarchy
  parentId: uuid('parent_id').references((): any => marketComments.id),
  
  // Content
  content: text('content').notNull(),
  
  // Engagement
  upvotes: integer('upvotes').default(0),
  downvotes: integer('downvotes').default(0),
  replyCount: integer('reply_count').default(0),
  
  // Moderation
  isDeleted: boolean('is_deleted').default(false),
  deletedBy: uuid('deleted_by').references(() => users.id),
  deletedAt: timestamp('deleted_at'),
  
  // Edit history
  isEdited: boolean('is_edited').default(false),
  editedAt: timestamp('edited_at'),
  
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  marketIdx: index('idx_comments_market').on(table.marketId),
  userIdx: index('idx_comments_user').on(table.userId),
  parentIdx: index('idx_comments_parent').on(table.parentId),
  createdIdx: index('idx_comments_created').on(table.createdAt),
}));

// Relations
export const categoriesRelations = relations(categories, ({ one, many }) => ({
  parent: one(categories, {
    fields: [categories.parentId],
    references: [categories.id],
  }),
  children: many(categories),
  markets: many(markets),
}));

export const marketsRelations = relations(markets, ({ one, many }) => ({
  category: one(categories, {
    fields: [markets.categoryId],
    references: [categories.id],
  }),
  creator: one(users, {
    fields: [markets.creatorId],
    references: [users.id],
  }),
  resolver: one(users, {
    fields: [markets.resolverId],
    references: [users.id],
  }),
  outcomes: many(marketOutcomes),
  liquidityPool: one(liquidityPools),
  priceHistory: many(marketPriceHistory),
  comments: many(marketComments),
}));

export const marketOutcomesRelations = relations(marketOutcomes, ({ one, many }) => ({
  market: one(markets, {
    fields: [marketOutcomes.marketId],
    references: [markets.id],
  }),
  priceHistory: many(marketPriceHistory),
}));

export const liquidityPoolsRelations = relations(liquidityPools, ({ one, many }) => ({
  market: one(markets, {
    fields: [liquidityPools.marketId],
    references: [markets.id],
  }),
  providers: many(liquidityProviders),
}));

export const liquidityProvidersRelations = relations(liquidityProviders, ({ one }) => ({
  pool: one(liquidityPools, {
    fields: [liquidityProviders.poolId],
    references: [liquidityPools.id],
  }),
  user: one(users, {
    fields: [liquidityProviders.userId],
    references: [users.id],
  }),
}));

export const marketPriceHistoryRelations = relations(marketPriceHistory, ({ one }) => ({
  market: one(markets, {
    fields: [marketPriceHistory.marketId],
    references: [markets.id],
  }),
  outcome: one(marketOutcomes, {
    fields: [marketPriceHistory.outcomeId],
    references: [marketOutcomes.id],
  }),
}));

export const marketCommentsRelations = relations(marketComments, ({ one, many }) => ({
  market: one(markets, {
    fields: [marketComments.marketId],
    references: [markets.id],
  }),
  user: one(users, {
    fields: [marketComments.userId],
    references: [users.id],
  }),
  parent: one(marketComments, {
    fields: [marketComments.parentId],
    references: [marketComments.id],
  }),
  replies: many(marketComments),
}));