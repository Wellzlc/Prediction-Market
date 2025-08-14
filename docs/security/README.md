# Security Guide

## Overview

This document outlines the comprehensive security measures implemented in the prediction market platform. Security is paramount as the platform handles real money, sensitive user data, and financial transactions.

## Security Architecture

### Defense in Depth Strategy

We implement multiple layers of security controls:

1. **Network Layer**: Firewall rules, DDoS protection, VPN access
2. **Application Layer**: WAF, rate limiting, input validation
3. **Service Layer**: Authentication, authorization, encryption
4. **Data Layer**: Encryption at rest, access controls, audit logging

## Authentication & Authorization

### Authentication System

#### JWT Implementation

```typescript
// JWT Configuration
const jwtConfig = {
  algorithm: 'RS256',  // Asymmetric encryption
  expiresIn: '1h',     // Short-lived access tokens
  refreshExpiresIn: '30d',  // Longer refresh tokens
  issuer: 'predictionmarket.com',
  audience: 'api.predictionmarket.com'
};
```

#### Multi-Factor Authentication (2FA)

- **TOTP Implementation**: Time-based One-Time Passwords
- **Backup Codes**: Single-use recovery codes
- **SMS Fallback**: Optional SMS verification
- **Hardware Keys**: WebAuthn/FIDO2 support

```typescript
// 2FA Verification Flow
interface TwoFactorVerification {
  method: 'totp' | 'sms' | 'webauthn';
  code?: string;
  challenge?: string;
  response?: AuthenticatorResponse;
}
```

#### Session Management

- **Secure Session Storage**: Redis with encryption
- **Session Rotation**: New session ID on privilege escalation
- **Idle Timeout**: 30 minutes of inactivity
- **Absolute Timeout**: 8 hours maximum session
- **Device Fingerprinting**: Track unusual device changes

### Authorization System

#### Role-Based Access Control (RBAC)

```typescript
enum UserRole {
  TRADER = 'trader',           // Basic trading permissions
  MARKET_MAKER = 'market_maker', // Can create markets
  ORACLE = 'oracle',           // Can resolve markets
  ADMIN = 'admin',            // Full system access
  AUDITOR = 'auditor'         // Read-only access to all data
}

// Permission Matrix
const permissions = {
  'trader': [
    'orders:create',
    'orders:read:own',
    'orders:cancel:own',
    'wallet:read:own',
    'wallet:withdraw:own'
  ],
  'market_maker': [
    ...permissions['trader'],
    'markets:create',
    'markets:update:own',
    'liquidity:provide'
  ],
  'oracle': [
    'markets:resolve',
    'markets:dispute:review'
  ],
  'admin': ['*']  // All permissions
};
```

#### API Key Security

- **Scoped Permissions**: API keys limited to specific operations
- **IP Whitelisting**: Restrict API key usage by IP
- **Rate Limiting**: Per-key rate limits
- **Automatic Rotation**: Enforce key rotation every 90 days

## Data Protection

### Encryption

#### Encryption at Rest

```typescript
// Database Encryption Configuration
const encryptionConfig = {
  algorithm: 'AES-256-GCM',
  keyRotationPeriod: '90 days',
  keyDerivation: 'PBKDF2',
  iterations: 100000,
  saltLength: 32
};

// Sensitive Field Encryption
class EncryptedField {
  static encrypt(value: string): string {
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    // ... encryption logic
  }
  
  static decrypt(encrypted: string): string {
    // ... decryption logic
  }
}
```

#### Encryption in Transit

- **TLS 1.3**: All connections use TLS 1.3
- **Certificate Pinning**: Mobile apps pin certificates
- **HSTS**: Strict Transport Security headers
- **Perfect Forward Secrecy**: Ephemeral key exchange

### Personal Data Protection

#### PII Handling

```typescript
// PII Fields Requiring Special Protection
const piiFields = [
  'email',
  'phone_number',
  'full_name',
  'date_of_birth',
  'ssn',
  'tax_id',
  'bank_account',
  'crypto_address'
];

// Data Minimization
class UserDataService {
  async getPublicProfile(userId: string) {
    // Return only non-PII data
    return {
      id: userId,
      username: user.username,
      joinDate: user.createdAt,
      tradingStats: user.stats
      // No PII fields
    };
  }
}
```

#### GDPR Compliance

- **Right to Access**: Export user data on request
- **Right to Erasure**: Delete user data (with audit trail)
- **Data Portability**: Machine-readable data export
- **Privacy by Design**: Minimal data collection
- **Consent Management**: Explicit consent tracking

## Input Validation & Sanitization

### Request Validation

```typescript
import { z } from 'zod';

// Market Creation Schema
const createMarketSchema = z.object({
  title: z.string()
    .min(10)
    .max(500)
    .regex(/^[a-zA-Z0-9\s\-.,!?]+$/),  // Alphanumeric + basic punctuation
  description: z.string()
    .min(50)
    .max(5000)
    .transform(sanitizeHtml),  // Remove any HTML/scripts
  closesAt: z.string()
    .datetime()
    .refine(date => new Date(date) > new Date()),
  initialLiquidity: z.string()
    .regex(/^\d+(\.\d{1,2})?$/)  // Decimal with max 2 places
    .transform(val => new Decimal(val))
    .refine(val => val.gte(100) && val.lte(1000000))
});

// SQL Injection Prevention
class DatabaseService {
  async executeQuery(query: string, params: any[]) {
    // Always use parameterized queries
    return await db.query(query, params);
    // Never: db.query(`SELECT * FROM users WHERE id = ${userId}`)
    // Always: db.query('SELECT * FROM users WHERE id = $1', [userId])
  }
}
```

### XSS Prevention

```typescript
// Content Security Policy
const cspHeader = {
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' https://cdn.trusted.com",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: https:",
    "connect-src 'self' wss://ws.predictionmarket.com",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'"
  ].join('; ')
};

// React Component Sanitization
function MarketDescription({ description }: { description: string }) {
  // Use DOMPurify for HTML content
  const sanitized = DOMPurify.sanitize(description, {
    ALLOWED_TAGS: ['b', 'i', 'em', 'strong', 'p', 'br'],
    ALLOWED_ATTR: []
  });
  
  return <div dangerouslySetInnerHTML={{ __html: sanitized }} />;
}
```

## API Security

### Rate Limiting

```typescript
// Rate Limiting Configuration
const rateLimits = {
  global: {
    windowMs: 60 * 1000,  // 1 minute
    max: 100              // 100 requests per minute
  },
  auth: {
    windowMs: 15 * 60 * 1000,  // 15 minutes
    max: 5,                    // 5 login attempts
    skipSuccessfulRequests: true
  },
  trading: {
    windowMs: 1000,   // 1 second
    max: 10,         // 10 orders per second
    keyGenerator: (req) => req.user.id
  },
  withdrawal: {
    windowMs: 60 * 60 * 1000,  // 1 hour
    max: 3                     // 3 withdrawals per hour
  }
};
```

### API Security Headers

```typescript
// Security Headers Middleware
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  next();
});
```

### CORS Configuration

```typescript
const corsOptions = {
  origin: (origin, callback) => {
    const allowedOrigins = [
      'https://predictionmarket.com',
      'https://app.predictionmarket.com'
    ];
    
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  maxAge: 86400  // 24 hours
};
```

## Financial Security

### Transaction Security

```typescript
// Atomic Transaction Processing
class TransactionService {
  async processWithdrawal(userId: string, amount: Decimal) {
    const session = await db.startTransaction();
    
    try {
      // Lock user wallet for update
      const wallet = await db.wallets.findOne(
        { userId },
        { lock: true, session }
      );
      
      // Verify balance
      if (wallet.available.lessThan(amount)) {
        throw new InsufficientFundsError();
      }
      
      // Check daily limits
      const dailyTotal = await this.getDailyWithdrawalTotal(userId, session);
      if (dailyTotal.plus(amount).greaterThan(wallet.dailyLimit)) {
        throw new DailyLimitExceededError();
      }
      
      // Create withdrawal record
      const withdrawal = await db.withdrawals.create({
        userId,
        amount,
        status: 'pending',
        twoFactorVerified: false
      }, { session });
      
      // Update wallet balance
      await db.wallets.update(
        { userId },
        {
          available: wallet.available.minus(amount),
          locked: wallet.locked.plus(amount)
        },
        { session }
      );
      
      // Create audit log
      await db.auditLogs.create({
        userId,
        action: 'withdrawal_initiated',
        amount: amount.toString(),
        metadata: { withdrawalId: withdrawal.id }
      }, { session });
      
      await session.commit();
      return withdrawal;
      
    } catch (error) {
      await session.rollback();
      throw error;
    }
  }
}
```

### Fraud Detection

```typescript
// Suspicious Activity Monitoring
class FraudDetectionService {
  async checkTransaction(transaction: Transaction): Promise<RiskScore> {
    const checks = [
      this.velocityCheck(transaction),        // Unusual transaction frequency
      this.amountCheck(transaction),          // Unusual amounts
      this.patternCheck(transaction),         // Unusual patterns
      this.deviceCheck(transaction),          // Device fingerprint changes
      this.locationCheck(transaction),        // Geo-location anomalies
      this.washTradingCheck(transaction)      // Self-trading detection
    ];
    
    const results = await Promise.all(checks);
    const riskScore = this.calculateRiskScore(results);
    
    if (riskScore > 0.7) {
      await this.flagForManualReview(transaction);
      await this.notifySecurityTeam(transaction);
    }
    
    return riskScore;
  }
  
  private async washTradingCheck(transaction: Transaction) {
    // Check for circular trading patterns
    const recentTrades = await db.trades.find({
      $or: [
        { buyerId: transaction.userId },
        { sellerId: transaction.userId }
      ],
      marketId: transaction.marketId,
      executedAt: { $gte: new Date(Date.now() - 3600000) }  // Last hour
    });
    
    // Detect self-trading or coordinated trading
    const selfTrades = recentTrades.filter(t => 
      t.buyerId === t.sellerId ||
      this.isSuspiciousPattern(t, transaction)
    );
    
    return selfTrades.length > 0 ? 1.0 : 0.0;
  }
}
```

## Infrastructure Security

### Network Security

```yaml
# Firewall Rules
ingress_rules:
  - protocol: tcp
    port: 443
    source: 0.0.0.0/0  # HTTPS from anywhere
  - protocol: tcp
    port: 22
    source: 10.0.0.0/8  # SSH from VPN only
  - protocol: tcp
    port: 5432
    source: 10.0.1.0/24  # PostgreSQL from app subnet only

egress_rules:
  - protocol: tcp
    port: 443
    destination: 0.0.0.0/0  # HTTPS to anywhere
  - protocol: tcp
    port: 25
    destination: 10.0.2.0/24  # SMTP to mail server only
```

### Container Security

```dockerfile
# Secure Docker Configuration
FROM node:20-alpine AS runtime

# Run as non-root user
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001

# Copy only necessary files
COPY --chown=nodejs:nodejs dist/ ./dist/
COPY --chown=nodejs:nodejs package*.json ./

# Install production dependencies only
RUN npm ci --only=production && \
    npm cache clean --force

# Security scanning
RUN npm audit --production

USER nodejs

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD node healthcheck.js

EXPOSE 3000
CMD ["node", "dist/server.js"]
```

### Secrets Management

```typescript
// AWS Secrets Manager Integration
class SecretsManager {
  private cache = new Map<string, { value: string; expires: Date }>();
  
  async getSecret(name: string): Promise<string> {
    // Check cache first
    const cached = this.cache.get(name);
    if (cached && cached.expires > new Date()) {
      return cached.value;
    }
    
    // Fetch from AWS Secrets Manager
    const secret = await aws.secretsManager
      .getSecretValue({ SecretId: name })
      .promise();
    
    // Cache for 5 minutes
    this.cache.set(name, {
      value: secret.SecretString,
      expires: new Date(Date.now() + 300000)
    });
    
    return secret.SecretString;
  }
  
  // Rotate secrets periodically
  async rotateSecret(name: string) {
    const newSecret = await this.generateSecureSecret();
    await aws.secretsManager
      .updateSecret({
        SecretId: name,
        SecretString: newSecret
      })
      .promise();
    
    // Clear cache
    this.cache.delete(name);
    
    // Update application configuration
    await this.updateApplicationConfig(name, newSecret);
  }
}
```

## Security Monitoring

### Logging and Auditing

```typescript
// Comprehensive Audit Logging
class AuditLogger {
  async log(event: AuditEvent) {
    const entry = {
      id: generateId(),
      timestamp: new Date().toISOString(),
      userId: event.userId,
      sessionId: event.sessionId,
      action: event.action,
      resource: event.resource,
      result: event.result,
      ip: event.ip,
      userAgent: event.userAgent,
      metadata: event.metadata,
      risk_score: await this.calculateRiskScore(event)
    };
    
    // Write to multiple destinations
    await Promise.all([
      this.writeToDatabase(entry),
      this.writeToSIEM(entry),
      this.writeToBlockchain(entry)  // Immutable audit trail
    ]);
    
    // Real-time alerting for high-risk events
    if (entry.risk_score > 0.8) {
      await this.alertSecurityTeam(entry);
    }
  }
}
```

### Security Metrics

```typescript
// Security KPIs Monitoring
const securityMetrics = {
  // Authentication metrics
  failedLogins: new Counter('auth_failed_total'),
  successfulLogins: new Counter('auth_success_total'),
  twoFactorUsage: new Gauge('2fa_usage_percentage'),
  
  // API security metrics
  rateLimitHits: new Counter('rate_limit_exceeded_total'),
  suspiciousRequests: new Counter('suspicious_requests_total'),
  
  // Financial security metrics
  fraudulentTransactions: new Counter('fraud_detected_total'),
  fundsAtRisk: new Gauge('funds_at_risk_usd'),
  
  // System security metrics
  vulnerabilitiesFound: new Gauge('vulnerabilities_open'),
  patchCompliance: new Gauge('patch_compliance_percentage'),
  encryptionCoverage: new Gauge('encryption_coverage_percentage')
};
```

## Incident Response

### Incident Response Plan

1. **Detection**: Automated monitoring and alerting
2. **Triage**: Severity assessment and escalation
3. **Containment**: Isolate affected systems
4. **Investigation**: Root cause analysis
5. **Remediation**: Fix vulnerabilities
6. **Recovery**: Restore normal operations
7. **Post-Mortem**: Document lessons learned

### Security Contacts

```yaml
security_team:
  on_call: security-oncall@predictionmarket.com
  escalation:
    - level_1: security-team@predictionmarket.com
    - level_2: security-lead@predictionmarket.com
    - level_3: cto@predictionmarket.com
  
  external_contacts:
    incident_response: vendor-ir@security-firm.com
    legal: legal@lawfirm.com
    regulatory: compliance@predictionmarket.com
```

## Compliance

### Regulatory Requirements

- **PCI DSS**: Payment card data protection
- **GDPR**: EU data protection
- **CCPA**: California privacy rights
- **SOC 2 Type II**: Security controls audit
- **ISO 27001**: Information security management

### Security Testing

- **Penetration Testing**: Quarterly external assessments
- **Vulnerability Scanning**: Weekly automated scans
- **Code Reviews**: All code peer-reviewed
- **Security Training**: Annual training for all developers
- **Phishing Simulations**: Monthly awareness tests

## Security Checklist

### Development
- [ ] Input validation on all user inputs
- [ ] Parameterized database queries
- [ ] Secure session management
- [ ] Proper error handling (no stack traces to users)
- [ ] Security headers implemented
- [ ] HTTPS enforced everywhere
- [ ] Secrets in environment variables
- [ ] Dependencies regularly updated
- [ ] Security scanning in CI/CD

### Deployment
- [ ] Firewall rules configured
- [ ] SSL certificates valid
- [ ] Monitoring alerts configured
- [ ] Backup encryption verified
- [ ] Access logs enabled
- [ ] Intrusion detection active
- [ ] Rate limiting enabled
- [ ] DDoS protection active

### Operations
- [ ] Regular security audits
- [ ] Incident response plan tested
- [ ] Access reviews completed
- [ ] Password policies enforced
- [ ] 2FA enabled for admin accounts
- [ ] Audit logs reviewed
- [ ] Vulnerability patches applied
- [ ] Security training completed