import { pgTable, uuid, varchar, decimal, timestamp, pgEnum, boolean, bigserial, date, jsonb, index, uniqueIndex, text } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';
import { users } from './users';
import { orders, trades } from './trading';
import { markets } from './markets';

// Enums
export const transactionTypeEnum = pgEnum('transaction_type', [
  'deposit', 
  'withdrawal', 
  'trade_buy', 
  'trade_sell', 
  'fee', 
  'refund', 
  'adjustment', 
  'reward',
  'liquidation',
  'settlement'
]);

export const transactionStatusEnum = pgEnum('transaction_status', [
  'pending', 
  'processing', 
  'completed', 
  'failed', 
  'cancelled',
  'reversed'
]);

export const paymentMethodEnum = pgEnum('payment_method', [
  'bank_transfer',
  'credit_card',
  'debit_card',
  'crypto',
  'algorand',
  'paypal',
  'stripe'
]);

export const withdrawalStatusEnum = pgEnum('withdrawal_status', [
  'pending',
  'approved',
  'processing',
  'completed',
  'rejected',
  'cancelled'
]);

// Wallets table
export const wallets = pgTable('wallets', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id),
  
  // Currency
  currency: varchar('currency', { length: 10 }).notNull().default('USD'),
  
  // Balances (stored as strings for precision)
  availableBalance: decimal('available_balance', { precision: 20, scale: 8 }).notNull().default('0'),
  lockedBalance: decimal('locked_balance', { precision: 20, scale: 8 }).notNull().default('0'),
  totalBalance: decimal('total_balance', { precision: 20, scale: 8 }).generatedAlwaysAs(
    (): any => 'available_balance + locked_balance'
  ),
  
  // Limits
  dailyWithdrawalLimit: decimal('daily_withdrawal_limit', { precision: 20, scale: 8 }).default('10000'),
  dailyWithdrawn: decimal('daily_withdrawn', { precision: 20, scale: 8 }).default('0'),
  monthlyWithdrawalLimit: decimal('monthly_withdrawal_limit', { precision: 20, scale: 8 }).default('100000'),
  monthlyWithdrawn: decimal('monthly_withdrawn', { precision: 20, scale: 8 }).default('0'),
  lastWithdrawalReset: date('last_withdrawal_reset'),
  
  // Statistics
  totalDeposited: decimal('total_deposited', { precision: 20, scale: 8 }).default('0'),
  totalWithdrawn: decimal('total_withdrawn', { precision: 20, scale: 8 }).default('0'),
  totalFeePaid: decimal('total_fee_paid', { precision: 20, scale: 8 }).default('0'),
  totalProfitLoss: decimal('total_profit_loss', { precision: 20, scale: 8 }).default('0'),
  
  // Status
  isActive: boolean('is_active').default(true),
  isFrozen: boolean('is_frozen').default(false),
  frozenReason: text('frozen_reason'),
  frozenAt: timestamp('frozen_at'),
  
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => ({
  userIdx: index('idx_wallets_user').on(table.userId),
  currencyIdx: index('idx_wallets_currency').on(table.currency),
  userCurrencyIdx: uniqueIndex('idx_wallets_user_currency').on(table.userId, table.currency),
}));

// Transactions table (immutable ledger)
export const transactions = pgTable('transactions', {
  id: uuid('id').defaultRandom().primaryKey(),
  transactionNumber: bigserial('transaction_number', { mode: 'bigint' }).unique(),
  
  // User and wallet references
  userId: uuid('user_id').notNull().references(() => users.id),
  walletId: uuid('wallet_id').notNull().references(() => wallets.id),
  
  // Transaction details
  type: transactionTypeEnum('type').notNull(),
  direction: varchar('direction', { length: 6 }).notNull(), // debit or credit
  amount: decimal('amount', { precision: 20, scale: 8 }).notNull(),
  currency: varchar('currency', { length: 10 }).notNull().default('USD'),
  
  // Balance tracking (stored as strings for precision)
  balanceBefore: decimal('balance_before', { precision: 20, scale: 8 }).notNull(),
  balanceAfter: decimal('balance_after', { precision: 20, scale: 8 }).notNull(),
  
  // Reference to source
  referenceType: varchar('reference_type', { length: 20 }), // order, trade, withdrawal, etc.
  referenceId: uuid('reference_id'),
  
  // External transaction info
  externalId: varchar('external_id', { length: 255 }),
  blockchainTxId: varchar('blockchain_tx_id', { length: 255 }),
  paymentMethod: paymentMethodEnum('payment_method'),
  
  // Status and metadata
  status: transactionStatusEnum('status').notNull().default('completed'),
  description: text('description'),
  metadata: jsonb('metadata').default('{}'),
  
  // Error handling
  failureReason: text('failure_reason'),
  retryCount: integer('retry_count').default(0),
  
  // Timestamps
  createdAt: timestamp('created_at').defaultNow().notNull(),
  completedAt: timestamp('completed_at'),
  reversedAt: timestamp('reversed_at'),
}, (table) => ({
  userIdx: index('idx_transactions_user').on(table.userId),
  walletIdx: index('idx_transactions_wallet').on(table.walletId),
  typeIdx: index('idx_transactions_type').on(table.type),
  statusIdx: index('idx_transactions_status').on(table.status),
  createdIdx: index('idx_transactions_created').on(table.createdAt),
  referenceIdx: index('idx_transactions_reference').on(table.referenceType, table.referenceId),
  externalIdx: index('idx_transactions_external').on(table.externalId),
  blockchainIdx: index('idx_transactions_blockchain').on(table.blockchainTxId),
}));

// Deposits table
export const deposits = pgTable('deposits', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id),
  walletId: uuid('wallet_id').notNull().references(() => wallets.id),
  transactionId: uuid('transaction_id').references(() => transactions.id),
  
  // Deposit details
  amount: decimal('amount', { precision: 20, scale: 8 }).notNull(),
  currency: varchar('currency', { length: 10 }).notNull().default('USD'),
  paymentMethod: paymentMethodEnum('payment_method').notNull(),
  
  // External references
  externalId: varchar('external_id', { length: 255 }),
  paymentProcessorRef: varchar('payment_processor_ref', { length: 255 }),
  blockchainTxId: varchar('blockchain_tx_id', { length: 255 }),
  
  // Processing
  status: transactionStatusEnum('status').notNull().default('pending'),
  confirmationsRequired: integer('confirmations_required').default(1),
  confirmationsReceived: integer('confirmations_received').default(0),
  
  // Fees
  processingFee: decimal('processing_fee', { precision: 20, scale: 8 }).default('0'),
  netAmount: decimal('net_amount', { precision: 20, scale: 8 }).notNull(),
  
  // Metadata
  metadata: jsonb('metadata').default('{}'),
  
  // Timestamps
  initiatedAt: timestamp('initiated_at').defaultNow().notNull(),
  confirmedAt: timestamp('confirmed_at'),
  creditedAt: timestamp('credited_at'),
}, (table) => ({
  userIdx: index('idx_deposits_user').on(table.userId),
  walletIdx: index('idx_deposits_wallet').on(table.walletId),
  statusIdx: index('idx_deposits_status').on(table.status),
  externalIdx: index('idx_deposits_external').on(table.externalId),
  blockchainIdx: index('idx_deposits_blockchain').on(table.blockchainTxId),
}));

// Withdrawals table
export const withdrawals = pgTable('withdrawals', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id),
  walletId: uuid('wallet_id').notNull().references(() => wallets.id),
  transactionId: uuid('transaction_id').references(() => transactions.id),
  
  // Withdrawal details
  amount: decimal('amount', { precision: 20, scale: 8 }).notNull(),
  currency: varchar('currency', { length: 10 }).notNull().default('USD'),
  paymentMethod: paymentMethodEnum('payment_method').notNull(),
  
  // Destination
  destinationAddress: varchar('destination_address', { length: 500 }).notNull(),
  destinationTag: varchar('destination_tag', { length: 100 }), // For some cryptos
  
  // External references
  externalId: varchar('external_id', { length: 255 }),
  paymentProcessorRef: varchar('payment_processor_ref', { length: 255 }),
  blockchainTxId: varchar('blockchain_tx_id', { length: 255 }),
  
  // Processing
  status: withdrawalStatusEnum('status').notNull().default('pending'),
  
  // Security
  twoFactorVerified: boolean('two_factor_verified').default(false),
  twoFactorVerifiedAt: timestamp('two_factor_verified_at'),
  ipAddress: inet('ip_address'),
  
  // Approval workflow
  requiresApproval: boolean('requires_approval').default(false),
  approvedBy: uuid('approved_by').references(() => users.id),
  approvedAt: timestamp('approved_at'),
  rejectedBy: uuid('rejected_by').references(() => users.id),
  rejectedAt: timestamp('rejected_at'),
  rejectionReason: text('rejection_reason'),
  
  // Fees
  processingFee: decimal('processing_fee', { precision: 20, scale: 8 }).default('0'),
  networkFee: decimal('network_fee', { precision: 20, scale: 8 }).default('0'),
  totalFee: decimal('total_fee', { precision: 20, scale: 8 }).generatedAlwaysAs(
    (): any => 'processing_fee + network_fee'
  ),
  netAmount: decimal('net_amount', { precision: 20, scale: 8 }).notNull(),
  
  // Metadata
  metadata: jsonb('metadata').default('{}'),
  
  // Timestamps
  requestedAt: timestamp('requested_at').defaultNow().notNull(),
  processedAt: timestamp('processed_at'),
  completedAt: timestamp('completed_at'),
  cancelledAt: timestamp('cancelled_at'),
}, (table) => ({
  userIdx: index('idx_withdrawals_user').on(table.userId),
  walletIdx: index('idx_withdrawals_wallet').on(table.walletId),
  statusIdx: index('idx_withdrawals_status').on(table.status),
  externalIdx: index('idx_withdrawals_external').on(table.externalId),
  blockchainIdx: index('idx_withdrawals_blockchain').on(table.blockchainTxId),
}));

// Fee schedule table
export const feeSchedule = pgTable('fee_schedule', {
  id: uuid('id').defaultRandom().primaryKey(),
  
  // Fee type
  feeType: varchar('fee_type', { length: 50 }).notNull(), // trading, withdrawal, deposit
  tierName: varchar('tier_name', { length: 50 }).notNull(),
  
  // Volume thresholds (for tiered pricing)
  minVolume: decimal('min_volume', { precision: 20, scale: 8 }).default('0'),
  maxVolume: decimal('max_volume', { precision: 20, scale: 8 }),
  
  // Fee rates
  makerFeeRate: decimal('maker_fee_rate', { precision: 5, scale: 4 }).default('0.001'), // 0.1%
  takerFeeRate: decimal('taker_fee_rate', { precision: 5, scale: 4 }).default('0.002'), // 0.2%
  withdrawalFeeFixed: decimal('withdrawal_fee_fixed', { precision: 20, scale: 8 }).default('0'),
  withdrawalFeePercent: decimal('withdrawal_fee_percent', { precision: 5, scale: 4 }).default('0'),
  
  // Status
  isActive: boolean('is_active').default(true),
  
  // Validity period
  validFrom: timestamp('valid_from').defaultNow().notNull(),
  validTo: timestamp('valid_to'),
  
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  typeIdx: index('idx_fee_schedule_type').on(table.feeType),
  volumeIdx: index('idx_fee_schedule_volume').on(table.minVolume, table.maxVolume),
  activeIdx: index('idx_fee_schedule_active').on(table.isActive),
}));

// Settlement table (for resolved markets)
export const settlements = pgTable('settlements', {
  id: uuid('id').defaultRandom().primaryKey(),
  marketId: uuid('market_id').notNull().references(() => markets.id),
  
  // Settlement details
  totalPayout: decimal('total_payout', { precision: 20, scale: 8 }).notNull(),
  totalPositions: integer('total_positions').notNull(),
  winnersCount: integer('winners_count').notNull(),
  losersCount: integer('losers_count').notNull(),
  
  // Processing
  status: varchar('status', { length: 20 }).notNull().default('pending'),
  processedPositions: integer('processed_positions').default(0),
  
  // Timestamps
  startedAt: timestamp('started_at').defaultNow().notNull(),
  completedAt: timestamp('completed_at'),
  
  // Error handling
  failedPositions: integer('failed_positions').default(0),
  errorLog: jsonb('error_log').default('[]'),
}, (table) => ({
  marketIdx: uniqueIndex('idx_settlements_market').on(table.marketId),
  statusIdx: index('idx_settlements_status').on(table.status),
}));

// Settlement payouts (individual user payouts)
export const settlementPayouts = pgTable('settlement_payouts', {
  id: uuid('id').defaultRandom().primaryKey(),
  settlementId: uuid('settlement_id').notNull().references(() => settlements.id),
  userId: uuid('user_id').notNull().references(() => users.id),
  
  // Position details
  positionId: uuid('position_id'),
  outcomeId: uuid('outcome_id'),
  
  // Payout calculation
  positionSize: decimal('position_size', { precision: 20, scale: 8 }).notNull(),
  winningPrice: decimal('winning_price', { precision: 10, scale: 8 }).notNull(),
  payoutAmount: decimal('payout_amount', { precision: 20, scale: 8 }).notNull(),
  profitLoss: decimal('profit_loss', { precision: 20, scale: 8 }).notNull(),
  
  // Transaction reference
  transactionId: uuid('transaction_id').references(() => transactions.id),
  
  // Status
  status: varchar('status', { length: 20 }).notNull().default('pending'),
  
  // Timestamps
  calculatedAt: timestamp('calculated_at').defaultNow().notNull(),
  paidAt: timestamp('paid_at'),
}, (table) => ({
  settlementIdx: index('idx_payouts_settlement').on(table.settlementId),
  userIdx: index('idx_payouts_user').on(table.userId),
  statusIdx: index('idx_payouts_status').on(table.status),
}));

// Insurance fund (for system protection)
export const insuranceFund = pgTable('insurance_fund', {
  id: uuid('id').defaultRandom().primaryKey(),
  
  // Fund details
  currency: varchar('currency', { length: 10 }).notNull().default('USD'),
  balance: decimal('balance', { precision: 20, scale: 8 }).notNull().default('0'),
  
  // Thresholds
  minBalance: decimal('min_balance', { precision: 20, scale: 8 }).notNull().default('100000'),
  targetBalance: decimal('target_balance', { precision: 20, scale: 8 }).notNull().default('1000000'),
  
  // Statistics
  totalContributions: decimal('total_contributions', { precision: 20, scale: 8 }).default('0'),
  totalPayouts: decimal('total_payouts', { precision: 20, scale: 8 }).default('0'),
  
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => ({
  currencyIdx: uniqueIndex('idx_insurance_currency').on(table.currency),
}));

// Insurance fund transactions
export const insuranceFundTransactions = pgTable('insurance_fund_transactions', {
  id: uuid('id').defaultRandom().primaryKey(),
  fundId: uuid('fund_id').notNull().references(() => insuranceFund.id),
  
  // Transaction details
  type: varchar('type', { length: 20 }).notNull(), // contribution, payout, fee
  amount: decimal('amount', { precision: 20, scale: 8 }).notNull(),
  balanceBefore: decimal('balance_before', { precision: 20, scale: 8 }).notNull(),
  balanceAfter: decimal('balance_after', { precision: 20, scale: 8 }).notNull(),
  
  // Reference
  referenceType: varchar('reference_type', { length: 20 }),
  referenceId: uuid('reference_id'),
  
  description: text('description'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  fundIdx: index('idx_insurance_trans_fund').on(table.fundId),
  typeIdx: index('idx_insurance_trans_type').on(table.type),
  createdIdx: index('idx_insurance_trans_created').on(table.createdAt),
}));

// Relations
export const walletsRelations = relations(wallets, ({ one, many }) => ({
  user: one(users, {
    fields: [wallets.userId],
    references: [users.id],
  }),
  transactions: many(transactions),
  deposits: many(deposits),
  withdrawals: many(withdrawals),
}));

export const transactionsRelations = relations(transactions, ({ one }) => ({
  user: one(users, {
    fields: [transactions.userId],
    references: [users.id],
  }),
  wallet: one(wallets, {
    fields: [transactions.walletId],
    references: [wallets.id],
  }),
}));

export const depositsRelations = relations(deposits, ({ one }) => ({
  user: one(users, {
    fields: [deposits.userId],
    references: [users.id],
  }),
  wallet: one(wallets, {
    fields: [deposits.walletId],
    references: [wallets.id],
  }),
  transaction: one(transactions, {
    fields: [deposits.transactionId],
    references: [transactions.id],
  }),
}));

export const withdrawalsRelations = relations(withdrawals, ({ one }) => ({
  user: one(users, {
    fields: [withdrawals.userId],
    references: [users.id],
  }),
  wallet: one(wallets, {
    fields: [withdrawals.walletId],
    references: [wallets.id],
  }),
  transaction: one(transactions, {
    fields: [withdrawals.transactionId],
    references: [transactions.id],
  }),
  approvedByUser: one(users, {
    fields: [withdrawals.approvedBy],
    references: [users.id],
  }),
  rejectedByUser: one(users, {
    fields: [withdrawals.rejectedBy],
    references: [users.id],
  }),
}));

export const settlementsRelations = relations(settlements, ({ one, many }) => ({
  market: one(markets, {
    fields: [settlements.marketId],
    references: [markets.id],
  }),
  payouts: many(settlementPayouts),
}));

export const settlementPayoutsRelations = relations(settlementPayouts, ({ one }) => ({
  settlement: one(settlements, {
    fields: [settlementPayouts.settlementId],
    references: [settlements.id],
  }),
  user: one(users, {
    fields: [settlementPayouts.userId],
    references: [users.id],
  }),
  transaction: one(transactions, {
    fields: [settlementPayouts.transactionId],
    references: [transactions.id],
  }),
}));

export const insuranceFundRelations = relations(insuranceFund, ({ many }) => ({
  transactions: many(insuranceFundTransactions),
}));

export const insuranceFundTransactionsRelations = relations(insuranceFundTransactions, ({ one }) => ({
  fund: one(insuranceFund, {
    fields: [insuranceFundTransactions.fundId],
    references: [insuranceFund.id],
  }),
}));