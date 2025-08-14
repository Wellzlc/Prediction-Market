import { pgTable, uuid, varchar, decimal, integer, timestamp, pgEnum, boolean, bigserial, index, uniqueIndex } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';
import { users } from './users';
import { markets, marketOutcomes } from './markets';

// Enums
export const orderTypeEnum = pgEnum('order_type', ['market', 'limit', 'stop', 'stop_limit']);
export const orderSideEnum = pgEnum('order_side', ['buy', 'sell']);
export const orderStatusEnum = pgEnum('order_status', ['pending', 'open', 'partial', 'filled', 'cancelled', 'expired', 'rejected']);
export const timeInForceEnum = pgEnum('time_in_force', ['GTC', 'IOC', 'FOK', 'GTD']);

// Orders table
export const orders = pgTable('orders', {
  id: uuid('id').defaultRandom().primaryKey(),
  orderNumber: bigserial('order_number', { mode: 'bigint' }).unique(),
  
  // User and market references
  userId: uuid('user_id').notNull().references(() => users.id),
  marketId: uuid('market_id').notNull().references(() => markets.id),
  outcomeId: uuid('outcome_id').notNull().references(() => marketOutcomes.id),
  
  // Order details
  type: orderTypeEnum('type').notNull(),
  side: orderSideEnum('side').notNull(),
  status: orderStatusEnum('status').notNull().default('pending'),
  
  // Quantities and prices (stored as strings for precision)
  quantity: decimal('quantity', { precision: 20, scale: 8 }).notNull(),
  filledQuantity: decimal('filled_quantity', { precision: 20, scale: 8 }).default('0'),
  remainingQuantity: decimal('remaining_quantity', { precision: 20, scale: 8 }).notNull(),
  
  price: decimal('price', { precision: 10, scale: 8 }).notNull(),
  averageFillPrice: decimal('average_fill_price', { precision: 10, scale: 8 }),
  stopPrice: decimal('stop_price', { precision: 10, scale: 8 }), // For stop orders
  
  // Execution details
  timeInForce: timeInForceEnum('time_in_force').default('GTC'),
  expiresAt: timestamp('expires_at'),
  postOnly: boolean('post_only').default(false), // Maker-only order
  reduceOnly: boolean('reduce_only').default(false), // Only reduce position
  
  // Fees (stored as strings for precision)
  estimatedFee: decimal('estimated_fee', { precision: 20, scale: 8 }).default('0'),
  paidFee: decimal('paid_fee', { precision: 20, scale: 8 }).default('0'),
  feeCurrency: varchar('fee_currency', { length: 10 }).default('USD'),
  
  // Client order ID (for idempotency)
  clientOrderId: varchar('client_order_id', { length: 100 }),
  
  // Timestamps
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
  filledAt: timestamp('filled_at'),
  cancelledAt: timestamp('cancelled_at'),
  cancelledBy: uuid('cancelled_by').references(() => users.id),
  cancelReason: varchar('cancel_reason', { length: 255 }),
}, (table) => ({
  userIdx: index('idx_orders_user').on(table.userId),
  marketIdx: index('idx_orders_market').on(table.marketId),
  statusIdx: index('idx_orders_status').on(table.status),
  createdIdx: index('idx_orders_created').on(table.createdAt),
  clientOrderIdx: index('idx_orders_client').on(table.clientOrderId),
  userStatusIdx: index('idx_orders_user_status').on(table.userId, table.status),
  marketStatusIdx: index('idx_orders_market_status').on(table.marketId, table.status),
}));

// Trades table (executed trades)
export const trades = pgTable('trades', {
  id: uuid('id').defaultRandom().primaryKey(),
  tradeNumber: bigserial('trade_number', { mode: 'bigint' }).unique(),
  
  // Market references
  marketId: uuid('market_id').notNull().references(() => markets.id),
  outcomeId: uuid('outcome_id').notNull().references(() => marketOutcomes.id),
  
  // Order references
  buyOrderId: uuid('buy_order_id').notNull().references(() => orders.id),
  sellOrderId: uuid('sell_order_id').notNull().references(() => orders.id),
  
  // User references
  buyerId: uuid('buyer_id').notNull().references(() => users.id),
  sellerId: uuid('seller_id').notNull().references(() => users.id),
  
  // Trade details (stored as strings for precision)
  quantity: decimal('quantity', { precision: 20, scale: 8 }).notNull(),
  price: decimal('price', { precision: 10, scale: 8 }).notNull(),
  totalValue: decimal('total_value', { precision: 20, scale: 8 }).notNull(),
  
  // Fees (stored as strings for precision)
  buyerFee: decimal('buyer_fee', { precision: 20, scale: 8 }).default('0'),
  sellerFee: decimal('seller_fee', { precision: 20, scale: 8 }).default('0'),
  feeCurrency: varchar('fee_currency', { length: 10 }).default('USD'),
  
  // Trade type
  isMaker: boolean('is_maker').notNull(), // True if this trade was initiated by a maker order
  
  // Settlement
  settled: boolean('settled').default(false),
  settledAt: timestamp('settled_at'),
  
  executedAt: timestamp('executed_at').defaultNow().notNull(),
}, (table) => ({
  marketIdx: index('idx_trades_market').on(table.marketId),
  buyerIdx: index('idx_trades_buyer').on(table.buyerId),
  sellerIdx: index('idx_trades_seller').on(table.sellerId),
  executedIdx: index('idx_trades_executed').on(table.executedAt),
  tradeNumberIdx: index('idx_trades_number').on(table.tradeNumber),
  marketTimeIdx: index('idx_trades_market_time').on(table.marketId, table.executedAt),
}));

// Order fills (partial fills tracking)
export const orderFills = pgTable('order_fills', {
  id: uuid('id').defaultRandom().primaryKey(),
  
  orderId: uuid('order_id').notNull().references(() => orders.id),
  tradeId: uuid('trade_id').notNull().references(() => trades.id),
  
  // Fill details (stored as strings for precision)
  quantity: decimal('quantity', { precision: 20, scale: 8 }).notNull(),
  price: decimal('price', { precision: 10, scale: 8 }).notNull(),
  fee: decimal('fee', { precision: 20, scale: 8 }).default('0'),
  
  filledAt: timestamp('filled_at').defaultNow().notNull(),
}, (table) => ({
  orderIdx: index('idx_fills_order').on(table.orderId),
  tradeIdx: index('idx_fills_trade').on(table.tradeId),
  filledIdx: index('idx_fills_filled').on(table.filledAt),
}));

// Positions table
export const positions = pgTable('positions', {
  id: uuid('id').defaultRandom().primaryKey(),
  
  // User and market references
  userId: uuid('user_id').notNull().references(() => users.id),
  marketId: uuid('market_id').notNull().references(() => markets.id),
  outcomeId: uuid('outcome_id').notNull().references(() => marketOutcomes.id),
  
  // Position details (stored as strings for precision)
  quantity: decimal('quantity', { precision: 20, scale: 8 }).notNull(),
  averagePrice: decimal('average_price', { precision: 10, scale: 8 }).notNull(),
  totalCost: decimal('total_cost', { precision: 20, scale: 8 }).notNull(),
  
  // P&L tracking (stored as strings for precision)
  realizedPnl: decimal('realized_pnl', { precision: 20, scale: 8 }).default('0'),
  unrealizedPnl: decimal('unrealized_pnl', { precision: 20, scale: 8 }).default('0'),
  
  // Position state
  isLong: boolean('is_long').notNull().default(true),
  isClosed: boolean('is_closed').default(false),
  
  // Risk metrics
  liquidationPrice: decimal('liquidation_price', { precision: 10, scale: 8 }),
  marginUsed: decimal('margin_used', { precision: 20, scale: 8 }),
  
  // Timestamps
  openedAt: timestamp('opened_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
  closedAt: timestamp('closed_at'),
}, (table) => ({
  userIdx: index('idx_positions_user').on(table.userId),
  marketIdx: index('idx_positions_market').on(table.marketId),
  userMarketIdx: uniqueIndex('idx_positions_user_market').on(table.userId, table.marketId, table.outcomeId),
  openIdx: index('idx_positions_open').on(table.userId, table.isClosed),
}));

// Position history (tracks position changes)
export const positionHistory = pgTable('position_history', {
  id: uuid('id').defaultRandom().primaryKey(),
  
  positionId: uuid('position_id').notNull().references(() => positions.id),
  tradeId: uuid('trade_id').references(() => trades.id),
  
  // Change details
  action: varchar('action', { length: 20 }).notNull(), // open, increase, decrease, close
  
  // Quantities before and after (stored as strings for precision)
  quantityBefore: decimal('quantity_before', { precision: 20, scale: 8 }).notNull(),
  quantityAfter: decimal('quantity_after', { precision: 20, scale: 8 }).notNull(),
  quantityChange: decimal('quantity_change', { precision: 20, scale: 8 }).notNull(),
  
  // Prices (stored as strings for precision)
  executionPrice: decimal('execution_price', { precision: 10, scale: 8 }).notNull(),
  averagePriceBefore: decimal('average_price_before', { precision: 10, scale: 8 }).notNull(),
  averagePriceAfter: decimal('average_price_after', { precision: 10, scale: 8 }).notNull(),
  
  // P&L impact (stored as strings for precision)
  realizedPnl: decimal('realized_pnl', { precision: 20, scale: 8 }).default('0'),
  fee: decimal('fee', { precision: 20, scale: 8 }).default('0'),
  
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  positionIdx: index('idx_position_history_position').on(table.positionId),
  tradeIdx: index('idx_position_history_trade').on(table.tradeId),
  createdIdx: index('idx_position_history_created').on(table.createdAt),
}));

// Order book (current standing orders)
export const orderBook = pgTable('order_book', {
  id: uuid('id').defaultRandom().primaryKey(),
  
  marketId: uuid('market_id').notNull().references(() => markets.id),
  outcomeId: uuid('outcome_id').notNull().references(() => marketOutcomes.id),
  orderId: uuid('order_id').notNull().references(() => orders.id),
  
  // Order details
  side: orderSideEnum('side').notNull(),
  price: decimal('price', { precision: 10, scale: 8 }).notNull(),
  quantity: decimal('quantity', { precision: 20, scale: 8 }).notNull(),
  
  // Priority (for FIFO matching)
  priority: bigserial('priority', { mode: 'bigint' }),
  
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  marketIdx: index('idx_order_book_market').on(table.marketId),
  outcomeIdx: index('idx_order_book_outcome').on(table.outcomeId),
  orderIdx: uniqueIndex('idx_order_book_order').on(table.orderId),
  priceIdx: index('idx_order_book_price').on(table.marketId, table.side, table.price),
  priorityIdx: index('idx_order_book_priority').on(table.priority),
}));

// Relations
export const ordersRelations = relations(orders, ({ one, many }) => ({
  user: one(users, {
    fields: [orders.userId],
    references: [users.id],
  }),
  market: one(markets, {
    fields: [orders.marketId],
    references: [markets.id],
  }),
  outcome: one(marketOutcomes, {
    fields: [orders.outcomeId],
    references: [marketOutcomes.id],
  }),
  cancelledByUser: one(users, {
    fields: [orders.cancelledBy],
    references: [users.id],
  }),
  fills: many(orderFills),
  orderBookEntry: one(orderBook),
}));

export const tradesRelations = relations(trades, ({ one, many }) => ({
  market: one(markets, {
    fields: [trades.marketId],
    references: [markets.id],
  }),
  outcome: one(marketOutcomes, {
    fields: [trades.outcomeId],
    references: [marketOutcomes.id],
  }),
  buyOrder: one(orders, {
    fields: [trades.buyOrderId],
    references: [orders.id],
  }),
  sellOrder: one(orders, {
    fields: [trades.sellOrderId],
    references: [orders.id],
  }),
  buyer: one(users, {
    fields: [trades.buyerId],
    references: [users.id],
  }),
  seller: one(users, {
    fields: [trades.sellerId],
    references: [users.id],
  }),
  fills: many(orderFills),
}));

export const orderFillsRelations = relations(orderFills, ({ one }) => ({
  order: one(orders, {
    fields: [orderFills.orderId],
    references: [orders.id],
  }),
  trade: one(trades, {
    fields: [orderFills.tradeId],
    references: [trades.id],
  }),
}));

export const positionsRelations = relations(positions, ({ one, many }) => ({
  user: one(users, {
    fields: [positions.userId],
    references: [users.id],
  }),
  market: one(markets, {
    fields: [positions.marketId],
    references: [markets.id],
  }),
  outcome: one(marketOutcomes, {
    fields: [positions.outcomeId],
    references: [marketOutcomes.id],
  }),
  history: many(positionHistory),
}));

export const positionHistoryRelations = relations(positionHistory, ({ one }) => ({
  position: one(positions, {
    fields: [positionHistory.positionId],
    references: [positions.id],
  }),
  trade: one(trades, {
    fields: [positionHistory.tradeId],
    references: [trades.id],
  }),
}));

export const orderBookRelations = relations(orderBook, ({ one }) => ({
  market: one(markets, {
    fields: [orderBook.marketId],
    references: [markets.id],
  }),
  outcome: one(marketOutcomes, {
    fields: [orderBook.outcomeId],
    references: [marketOutcomes.id],
  }),
  order: one(orders, {
    fields: [orderBook.orderId],
    references: [orders.id],
  }),
}));