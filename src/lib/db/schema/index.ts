// Export all schema modules
export * from './users';
export * from './markets';
export * from './trading';
export * from './financial';
export * from './audit';

// Re-export all tables for easy access
export {
  // Users
  users,
  userSessions,
  apiKeys,
  userProfiles,
  loginAttempts,
  userDevices,
  
  // Markets
  categories,
  markets,
  marketOutcomes,
  liquidityPools,
  liquidityProviders,
  marketPriceHistory,
  marketComments,
  
  // Trading
  orders,
  trades,
  orderFills,
  positions,
  positionHistory,
  orderBook,
  
  // Financial
  wallets,
  transactions,
  deposits,
  withdrawals,
  feeSchedule,
  settlements,
  settlementPayouts,
  insuranceFund,
  insuranceFundTransactions,
  
  // Audit & Compliance
  auditLogs,
  kycVerifications,
  kycDocuments,
  amlMonitoring,
  suspiciousActivityReports,
  complianceRules,
  complianceViolations,
  dataRetentionPolicies,
} from './users';

// Export all enums
export {
  // User enums
  userRoleEnum,
  userStatusEnum,
  kycStatusEnum,
  
  // Market enums
  marketTypeEnum,
  marketStatusEnum,
  resolutionSourceEnum,
  
  // Trading enums
  orderTypeEnum,
  orderSideEnum,
  orderStatusEnum,
  timeInForceEnum,
  
  // Financial enums
  transactionTypeEnum,
  transactionStatusEnum,
  paymentMethodEnum,
  withdrawalStatusEnum,
  
  // Audit enums
  auditActionEnum,
  kycTypeEnum,
  riskLevelEnum,
} from './users';

// Export all relations
export {
  // User relations
  usersRelations,
  userSessionsRelations,
  apiKeysRelations,
  userProfilesRelations,
  userDevicesRelations,
  
  // Market relations
  categoriesRelations,
  marketsRelations,
  marketOutcomesRelations,
  liquidityPoolsRelations,
  liquidityProvidersRelations,
  marketPriceHistoryRelations,
  marketCommentsRelations,
  
  // Trading relations
  ordersRelations,
  tradesRelations,
  orderFillsRelations,
  positionsRelations,
  positionHistoryRelations,
  orderBookRelations,
  
  // Financial relations
  walletsRelations,
  transactionsRelations,
  depositsRelations,
  withdrawalsRelations,
  settlementsRelations,
  settlementPayoutsRelations,
  insuranceFundRelations,
  insuranceFundTransactionsRelations,
  
  // Audit relations
  auditLogsRelations,
  kycVerificationsRelations,
  kycDocumentsRelations,
  amlMonitoringRelations,
  suspiciousActivityReportsRelations,
  complianceRulesRelations,
  complianceViolationsRelations,
} from './users';