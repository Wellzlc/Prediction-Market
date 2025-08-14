import { pgTable, uuid, varchar, text, timestamp, jsonb, inet, pgEnum, boolean, decimal, integer, index } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';
import { users } from './users';

// Enums
export const auditActionEnum = pgEnum('audit_action', [
  'user_login',
  'user_logout',
  'user_register',
  'user_update',
  'password_change',
  'two_factor_enable',
  'two_factor_disable',
  'api_key_create',
  'api_key_revoke',
  'market_create',
  'market_update',
  'market_resolve',
  'market_cancel',
  'order_place',
  'order_cancel',
  'order_fill',
  'position_open',
  'position_close',
  'deposit_initiate',
  'deposit_complete',
  'withdrawal_request',
  'withdrawal_approve',
  'withdrawal_reject',
  'withdrawal_complete',
  'kyc_submit',
  'kyc_approve',
  'kyc_reject',
  'admin_action',
  'system_config_change',
  'security_alert'
]);

export const kycTypeEnum = pgEnum('kyc_type', ['identity', 'address', 'source_of_funds', 'enhanced']);
export const kycStatusEnum = pgEnum('kyc_status', ['pending', 'processing', 'approved', 'rejected', 'expired']);
export const riskLevelEnum = pgEnum('risk_level', ['low', 'medium', 'high', 'critical']);

// Audit logs table (partitioned by month)
export const auditLogs = pgTable('audit_logs', {
  id: uuid('id').defaultRandom().primaryKey(),
  
  // Actor information
  userId: uuid('user_id').references(() => users.id),
  sessionId: uuid('session_id'),
  ipAddress: inet('ip_address'),
  userAgent: text('user_agent'),
  deviceFingerprint: varchar('device_fingerprint', { length: 255 }),
  
  // Action details
  action: auditActionEnum('action').notNull(),
  entityType: varchar('entity_type', { length: 50 }).notNull(),
  entityId: uuid('entity_id'),
  
  // Change tracking
  oldValues: jsonb('old_values'),
  newValues: jsonb('new_values'),
  changedFields: text('changed_fields').array(),
  
  // Context
  requestId: varchar('request_id', { length: 100 }),
  correlationId: varchar('correlation_id', { length: 100 }),
  
  // Risk assessment
  riskScore: decimal('risk_score', { precision: 5, scale: 2 }),
  riskFlags: text('risk_flags').array(),
  
  // Result
  success: boolean('success').notNull().default(true),
  errorMessage: text('error_message'),
  
  // Metadata
  metadata: jsonb('metadata').default('{}'),
  
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  userIdx: index('idx_audit_user').on(table.userId),
  entityIdx: index('idx_audit_entity').on(table.entityType, table.entityId),
  actionIdx: index('idx_audit_action').on(table.action),
  createdIdx: index('idx_audit_created').on(table.createdAt),
  ipIdx: index('idx_audit_ip').on(table.ipAddress),
  riskIdx: index('idx_audit_risk').on(table.riskScore),
}));

// KYC verifications table
export const kycVerifications = pgTable('kyc_verifications', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id),
  
  // Verification details
  type: kycTypeEnum('type').notNull(),
  status: kycStatusEnum('status').notNull().default('pending'),
  
  // Provider information
  provider: varchar('provider', { length: 50 }),
  providerReference: varchar('provider_reference', { length: 255 }),
  providerScore: decimal('provider_score', { precision: 5, scale: 2 }),
  
  // Document information
  documentType: varchar('document_type', { length: 50 }),
  documentNumber: varchar('document_number', { length: 100 }),
  documentCountry: varchar('document_country', { length: 2 }),
  documentExpiryDate: date('document_expiry_date'),
  
  // Personal information (encrypted)
  firstName: text('first_name'),
  lastName: text('last_name'),
  middleName: text('middle_name'),
  dateOfBirth: date('date_of_birth'),
  nationality: varchar('nationality', { length: 2 }),
  
  // Address information (encrypted)
  addressLine1: text('address_line1'),
  addressLine2: text('address_line2'),
  city: text('city'),
  state: text('state'),
  postalCode: text('postal_code'),
  country: varchar('country', { length: 2 }),
  
  // Risk assessment
  riskScore: decimal('risk_score', { precision: 5, scale: 2 }),
  riskLevel: riskLevelEnum('risk_level'),
  riskFactors: jsonb('risk_factors'),
  
  // Sanctions and PEP checks
  sanctionsChecked: boolean('sanctions_checked').default(false),
  sanctionsHit: boolean('sanctions_hit').default(false),
  pepChecked: boolean('pep_checked').default(false),
  pepHit: boolean('pep_hit').default(false),
  
  // Review process
  reviewedBy: uuid('reviewed_by').references(() => users.id),
  reviewNotes: text('review_notes'),
  
  // Timestamps
  submittedAt: timestamp('submitted_at').defaultNow().notNull(),
  verifiedAt: timestamp('verified_at'),
  expiresAt: timestamp('expires_at'),
  rejectedAt: timestamp('rejected_at'),
  rejectionReason: text('rejection_reason'),
  
  // Metadata
  verificationData: jsonb('verification_data'),
  metadata: jsonb('metadata').default('{}'),
}, (table) => ({
  userIdx: index('idx_kyc_user').on(table.userId),
  statusIdx: index('idx_kyc_status').on(table.status),
  typeIdx: index('idx_kyc_type').on(table.type),
  expiresIdx: index('idx_kyc_expires').on(table.expiresAt),
  riskIdx: index('idx_kyc_risk').on(table.riskLevel),
}));

// KYC documents table
export const kycDocuments = pgTable('kyc_documents', {
  id: uuid('id').defaultRandom().primaryKey(),
  verificationId: uuid('verification_id').notNull().references(() => kycVerifications.id, { onDelete: 'cascade' }),
  
  // Document details
  documentType: varchar('document_type', { length: 50 }).notNull(),
  fileName: varchar('file_name', { length: 255 }).notNull(),
  fileSize: integer('file_size').notNull(),
  mimeType: varchar('mime_type', { length: 100 }).notNull(),
  
  // Storage
  storageUrl: text('storage_url').notNull(), // Encrypted URL
  storageProvider: varchar('storage_provider', { length: 50 }).notNull(),
  encryptionKey: text('encryption_key'), // Encrypted with master key
  
  // Verification
  isVerified: boolean('is_verified').default(false),
  verificationResult: jsonb('verification_result'),
  
  // Security
  checksum: varchar('checksum', { length: 128 }).notNull(),
  
  uploadedAt: timestamp('uploaded_at').defaultNow().notNull(),
  verifiedAt: timestamp('verified_at'),
}, (table) => ({
  verificationIdx: index('idx_kyc_docs_verification').on(table.verificationId),
  typeIdx: index('idx_kyc_docs_type').on(table.documentType),
}));

// AML monitoring table
export const amlMonitoring = pgTable('aml_monitoring', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id),
  
  // Monitoring type
  monitoringType: varchar('monitoring_type', { length: 50 }).notNull(), // transaction, behavior, velocity
  
  // Alert details
  alertLevel: riskLevelEnum('alert_level').notNull(),
  alertReason: text('alert_reason').notNull(),
  
  // Transaction details (if applicable)
  transactionId: uuid('transaction_id'),
  transactionAmount: decimal('transaction_amount', { precision: 20, scale: 8 }),
  transactionType: varchar('transaction_type', { length: 50 }),
  
  // Pattern detection
  patternType: varchar('pattern_type', { length: 100 }), // structuring, layering, rapid_movement
  patternScore: decimal('pattern_score', { precision: 5, scale: 2 }),
  patternDetails: jsonb('pattern_details'),
  
  // Investigation
  status: varchar('status', { length: 20 }).notNull().default('pending'), // pending, investigating, cleared, escalated, reported
  investigatorId: uuid('investigator_id').references(() => users.id),
  investigationNotes: text('investigation_notes'),
  
  // Reporting
  reportedToAuthorities: boolean('reported_to_authorities').default(false),
  reportReference: varchar('report_reference', { length: 100 }),
  reportedAt: timestamp('reported_at'),
  
  // Timestamps
  detectedAt: timestamp('detected_at').defaultNow().notNull(),
  reviewedAt: timestamp('reviewed_at'),
  clearedAt: timestamp('cleared_at'),
  escalatedAt: timestamp('escalated_at'),
}, (table) => ({
  userIdx: index('idx_aml_user').on(table.userId),
  statusIdx: index('idx_aml_status').on(table.status),
  levelIdx: index('idx_aml_level').on(table.alertLevel),
  detectedIdx: index('idx_aml_detected').on(table.detectedAt),
}));

// Suspicious activity reports (SARs)
export const suspiciousActivityReports = pgTable('suspicious_activity_reports', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id),
  
  // Report details
  reportNumber: varchar('report_number', { length: 50 }).unique().notNull(),
  reportType: varchar('report_type', { length: 50 }).notNull(),
  
  // Activity details
  activityStartDate: date('activity_start_date').notNull(),
  activityEndDate: date('activity_end_date').notNull(),
  totalAmount: decimal('total_amount', { precision: 20, scale: 8 }),
  numberOfTransactions: integer('number_of_transactions'),
  
  // Suspicious indicators
  suspiciousIndicators: text('suspicious_indicators').array().notNull(),
  narrativeDescription: text('narrative_description').notNull(),
  
  // Related entities
  relatedUsers: uuid('related_users').array(),
  relatedTransactions: uuid('related_transactions').array(),
  relatedMarkets: uuid('related_markets').array(),
  
  // Filing information
  filedBy: uuid('filed_by').notNull().references(() => users.id),
  filedAt: timestamp('filed_at').defaultNow().notNull(),
  filingDeadline: timestamp('filing_deadline').notNull(),
  
  // Regulatory filing
  regulatoryFilingId: varchar('regulatory_filing_id', { length: 100 }),
  regulatoryFilingDate: timestamp('regulatory_filing_date'),
  regulatoryResponse: jsonb('regulatory_response'),
  
  // Status
  status: varchar('status', { length: 20 }).notNull().default('draft'), // draft, submitted, filed, acknowledged
  
  // Documentation
  supportingDocuments: jsonb('supporting_documents'),
  metadata: jsonb('metadata').default('{}'),
}, (table) => ({
  userIdx: index('idx_sar_user').on(table.userId),
  reportNumberIdx: index('idx_sar_number').on(table.reportNumber),
  statusIdx: index('idx_sar_status').on(table.status),
  filedIdx: index('idx_sar_filed').on(table.filedAt),
}));

// Compliance rules table
export const complianceRules = pgTable('compliance_rules', {
  id: uuid('id').defaultRandom().primaryKey(),
  
  // Rule definition
  ruleName: varchar('rule_name', { length: 100 }).notNull(),
  ruleType: varchar('rule_type', { length: 50 }).notNull(), // transaction_limit, velocity, pattern
  ruleCategory: varchar('rule_category', { length: 50 }).notNull(), // aml, kyc, trading
  
  // Rule configuration
  isActive: boolean('is_active').default(true),
  priority: integer('priority').default(0),
  
  // Conditions
  conditions: jsonb('conditions').notNull(),
  
  // Actions
  actions: jsonb('actions').notNull(),
  
  // Thresholds
  thresholds: jsonb('thresholds'),
  
  // Exemptions
  exemptRoles: text('exempt_roles').array(),
  exemptUsers: uuid('exempt_users').array(),
  
  // Effectiveness
  validFrom: timestamp('valid_from').defaultNow().notNull(),
  validTo: timestamp('valid_to'),
  
  // Statistics
  triggerCount: integer('trigger_count').default(0),
  lastTriggered: timestamp('last_triggered'),
  
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => ({
  typeIdx: index('idx_compliance_type').on(table.ruleType),
  categoryIdx: index('idx_compliance_category').on(table.ruleCategory),
  activeIdx: index('idx_compliance_active').on(table.isActive),
  priorityIdx: index('idx_compliance_priority').on(table.priority),
}));

// Compliance rule violations
export const complianceViolations = pgTable('compliance_violations', {
  id: uuid('id').defaultRandom().primaryKey(),
  ruleId: uuid('rule_id').notNull().references(() => complianceRules.id),
  userId: uuid('user_id').references(() => users.id),
  
  // Violation details
  violationType: varchar('violation_type', { length: 50 }).notNull(),
  severity: riskLevelEnum('severity').notNull(),
  
  // Context
  entityType: varchar('entity_type', { length: 50 }),
  entityId: uuid('entity_id'),
  
  // Detection
  detectedValue: jsonb('detected_value'),
  thresholdValue: jsonb('threshold_value'),
  
  // Action taken
  actionTaken: varchar('action_taken', { length: 100 }).notNull(),
  actionResult: jsonb('action_result'),
  
  // Resolution
  isResolved: boolean('is_resolved').default(false),
  resolvedBy: uuid('resolved_by').references(() => users.id),
  resolvedAt: timestamp('resolved_at'),
  resolutionNotes: text('resolution_notes'),
  
  // Timestamps
  detectedAt: timestamp('detected_at').defaultNow().notNull(),
}, (table) => ({
  ruleIdx: index('idx_violations_rule').on(table.ruleId),
  userIdx: index('idx_violations_user').on(table.userId),
  severityIdx: index('idx_violations_severity').on(table.severity),
  resolvedIdx: index('idx_violations_resolved').on(table.isResolved),
  detectedIdx: index('idx_violations_detected').on(table.detectedAt),
}));

// Data retention policies
export const dataRetentionPolicies = pgTable('data_retention_policies', {
  id: uuid('id').defaultRandom().primaryKey(),
  
  // Policy definition
  policyName: varchar('policy_name', { length: 100 }).notNull(),
  dataType: varchar('data_type', { length: 50 }).notNull(),
  tableName: varchar('table_name', { length: 100 }).notNull(),
  
  // Retention period
  retentionDays: integer('retention_days').notNull(),
  archiveAfterDays: integer('archive_after_days'),
  
  // Deletion rules
  deletionStrategy: varchar('deletion_strategy', { length: 50 }).notNull(), // hard_delete, soft_delete, anonymize
  
  // Execution
  isActive: boolean('is_active').default(true),
  lastExecuted: timestamp('last_executed'),
  nextExecution: timestamp('next_execution'),
  
  // Statistics
  recordsProcessed: integer('records_processed').default(0),
  recordsDeleted: integer('records_deleted').default(0),
  recordsArchived: integer('records_archived').default(0),
  
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  dataTypeIdx: index('idx_retention_type').on(table.dataType),
  tableIdx: index('idx_retention_table').on(table.tableName),
  activeIdx: index('idx_retention_active').on(table.isActive),
}));

// Relations
export const auditLogsRelations = relations(auditLogs, ({ one }) => ({
  user: one(users, {
    fields: [auditLogs.userId],
    references: [users.id],
  }),
}));

export const kycVerificationsRelations = relations(kycVerifications, ({ one, many }) => ({
  user: one(users, {
    fields: [kycVerifications.userId],
    references: [users.id],
  }),
  reviewedByUser: one(users, {
    fields: [kycVerifications.reviewedBy],
    references: [users.id],
  }),
  documents: many(kycDocuments),
}));

export const kycDocumentsRelations = relations(kycDocuments, ({ one }) => ({
  verification: one(kycVerifications, {
    fields: [kycDocuments.verificationId],
    references: [kycVerifications.id],
  }),
}));

export const amlMonitoringRelations = relations(amlMonitoring, ({ one }) => ({
  user: one(users, {
    fields: [amlMonitoring.userId],
    references: [users.id],
  }),
  investigator: one(users, {
    fields: [amlMonitoring.investigatorId],
    references: [users.id],
  }),
}));

export const suspiciousActivityReportsRelations = relations(suspiciousActivityReports, ({ one }) => ({
  user: one(users, {
    fields: [suspiciousActivityReports.userId],
    references: [users.id],
  }),
  filedByUser: one(users, {
    fields: [suspiciousActivityReports.filedBy],
    references: [users.id],
  }),
}));

export const complianceRulesRelations = relations(complianceRules, ({ many }) => ({
  violations: many(complianceViolations),
}));

export const complianceViolationsRelations = relations(complianceViolations, ({ one }) => ({
  rule: one(complianceRules, {
    fields: [complianceViolations.ruleId],
    references: [complianceRules.id],
  }),
  user: one(users, {
    fields: [complianceViolations.userId],
    references: [users.id],
  }),
  resolvedByUser: one(users, {
    fields: [complianceViolations.resolvedBy],
    references: [users.id],
  }),
}));