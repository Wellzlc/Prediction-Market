# Database Schema Documentation

## Overview

The prediction market platform uses PostgreSQL as its primary database, designed with financial integrity, auditability, and performance as core principles. All monetary values use DECIMAL(20,8) for precision, and all tables include comprehensive audit fields.

## Schema Design Principles

### Financial Integrity
- **Double-entry bookkeeping**: Every financial transaction has corresponding debit/credit entries
- **Immutable audit trail**: Financial records are append-only with no updates/deletes
- **Precision arithmetic**: DECIMAL types for all monetary calculations
- **Transaction atomicity**: All financial operations wrapped in transactions

### Performance Optimization
- **Strategic indexing**: Covering indexes for common query patterns
- **Table partitioning**: Large tables partitioned by date
- **Materialized views**: Pre-computed aggregates for analytics
- **Connection pooling**: PgBouncer for connection management

### Data Integrity
- **Foreign key constraints**: Referential integrity enforced
- **Check constraints**: Business rules enforced at database level
- **Unique constraints**: Prevent duplicate data
- **NOT NULL constraints**: Required fields enforced

## Core Tables

### Users and Authentication

#### users
Primary user account information.

```sql
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    username VARCHAR(50) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'trader',
    status VARCHAR(20) NOT NULL DEFAULT 'active',
    kyc_status VARCHAR(20) DEFAULT 'pending',
    two_factor_enabled BOOLEAN DEFAULT FALSE,
    two_factor_secret VARCHAR(255),
    email_verified BOOLEAN DEFAULT FALSE,
    email_verification_token VARCHAR(255),
    password_reset_token VARCHAR(255),
    password_reset_expires TIMESTAMP,
    last_login_at TIMESTAMP,
    login_count INTEGER DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT chk_role CHECK (role IN ('trader', 'market_maker', 'admin', 'oracle')),
    CONSTRAINT chk_status CHECK (status IN ('active', 'suspended', 'banned', 'deleted')),
    CONSTRAINT chk_kyc_status CHECK (kyc_status IN ('pending', 'submitted', 'approved', 'rejected'))
);

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_username ON users(username);
CREATE INDEX idx_users_status ON users(status) WHERE status = 'active';
```

#### user_sessions
Active user sessions for JWT validation.

```sql
CREATE TABLE user_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash VARCHAR(255) UNIQUE NOT NULL,
    ip_address INET,
    user_agent TEXT,
    expires_at TIMESTAMP NOT NULL,
    revoked_at TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT chk_expiry CHECK (expires_at > created_at)
);

CREATE INDEX idx_sessions_user ON user_sessions(user_id);
CREATE INDEX idx_sessions_token ON user_sessions(token_hash);
CREATE INDEX idx_sessions_expires ON user_sessions(expires_at) WHERE revoked_at IS NULL;
```

### Markets

#### markets
Core market information.

```sql
CREATE TABLE markets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(255) UNIQUE NOT NULL,
    title VARCHAR(500) NOT NULL,
    description TEXT NOT NULL,
    type VARCHAR(20) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    category_id UUID REFERENCES categories(id),
    creator_id UUID NOT NULL REFERENCES users(id),
    
    -- Financial fields
    volume DECIMAL(20,8) DEFAULT 0,
    liquidity DECIMAL(20,8) DEFAULT 0,
    total_positions INTEGER DEFAULT 0,
    unique_traders INTEGER DEFAULT 0,
    
    -- Resolution fields
    resolution_criteria TEXT NOT NULL,
    resolution_source VARCHAR(50),
    resolved_outcome_id UUID,
    resolved_at TIMESTAMP,
    resolver_id UUID REFERENCES users(id),
    
    -- Timing
    opens_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    closes_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    -- Metadata
    metadata JSONB DEFAULT '{}',
    
    CONSTRAINT chk_type CHECK (type IN ('binary', 'categorical', 'scalar')),
    CONSTRAINT chk_status CHECK (status IN ('pending', 'active', 'closed', 'resolved', 'cancelled')),
    CONSTRAINT chk_closes_after_opens CHECK (closes_at > opens_at)
);

CREATE INDEX idx_markets_slug ON markets(slug);
CREATE INDEX idx_markets_status ON markets(status);
CREATE INDEX idx_markets_category ON markets(category_id);
CREATE INDEX idx_markets_creator ON markets(creator_id);
CREATE INDEX idx_markets_closes ON markets(closes_at) WHERE status = 'active';
CREATE INDEX idx_markets_volume ON markets(volume DESC);
```

#### market_outcomes
Possible outcomes for each market.

```sql
CREATE TABLE market_outcomes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    market_id UUID NOT NULL REFERENCES markets(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    initial_probability DECIMAL(5,4) NOT NULL,
    current_probability DECIMAL(5,4) NOT NULL,
    final_probability DECIMAL(5,4),
    volume DECIMAL(20,8) DEFAULT 0,
    positions INTEGER DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT chk_probability_range CHECK (
        initial_probability >= 0 AND initial_probability <= 1 AND
        current_probability >= 0 AND current_probability <= 1 AND
        (final_probability IS NULL OR (final_probability >= 0 AND final_probability <= 1))
    ),
    UNIQUE(market_id, name)
);

CREATE INDEX idx_outcomes_market ON market_outcomes(market_id);
```

### Trading

#### orders
All orders placed by users.

```sql
CREATE TABLE orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id),
    market_id UUID NOT NULL REFERENCES markets(id),
    outcome_id UUID NOT NULL REFERENCES market_outcomes(id),
    
    -- Order details
    type VARCHAR(10) NOT NULL,
    side VARCHAR(4) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    
    -- Quantities and prices
    quantity DECIMAL(20,8) NOT NULL,
    filled_quantity DECIMAL(20,8) DEFAULT 0,
    price DECIMAL(10,8) NOT NULL,
    average_fill_price DECIMAL(10,8),
    
    -- Execution details
    time_in_force VARCHAR(10) DEFAULT 'GTC',
    expires_at TIMESTAMP,
    
    -- Fees
    fee_amount DECIMAL(20,8) DEFAULT 0,
    fee_currency VARCHAR(10) DEFAULT 'USD',
    
    -- Timestamps
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    filled_at TIMESTAMP,
    cancelled_at TIMESTAMP,
    
    CONSTRAINT chk_type CHECK (type IN ('market', 'limit', 'stop')),
    CONSTRAINT chk_side CHECK (side IN ('buy', 'sell')),
    CONSTRAINT chk_status CHECK (status IN ('pending', 'open', 'partial', 'filled', 'cancelled', 'expired')),
    CONSTRAINT chk_tif CHECK (time_in_force IN ('GTC', 'IOC', 'FOK', 'GTD')),
    CONSTRAINT chk_quantity_positive CHECK (quantity > 0),
    CONSTRAINT chk_price_positive CHECK (price > 0),
    CONSTRAINT chk_filled_quantity CHECK (filled_quantity >= 0 AND filled_quantity <= quantity)
);

CREATE INDEX idx_orders_user ON orders(user_id);
CREATE INDEX idx_orders_market ON orders(market_id);
CREATE INDEX idx_orders_status ON orders(status) WHERE status IN ('pending', 'open', 'partial');
CREATE INDEX idx_orders_created ON orders(created_at DESC);
```

#### trades
Executed trades between orders.

```sql
CREATE TABLE trades (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    market_id UUID NOT NULL REFERENCES markets(id),
    outcome_id UUID NOT NULL REFERENCES market_outcomes(id),
    
    -- Order references
    buy_order_id UUID NOT NULL REFERENCES orders(id),
    sell_order_id UUID NOT NULL REFERENCES orders(id),
    buyer_id UUID NOT NULL REFERENCES users(id),
    seller_id UUID NOT NULL REFERENCES users(id),
    
    -- Trade details
    quantity DECIMAL(20,8) NOT NULL,
    price DECIMAL(10,8) NOT NULL,
    total_value DECIMAL(20,8) NOT NULL,
    
    -- Fees
    buyer_fee DECIMAL(20,8) DEFAULT 0,
    seller_fee DECIMAL(20,8) DEFAULT 0,
    
    -- Metadata
    trade_number BIGSERIAL UNIQUE,
    executed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT chk_quantity_positive CHECK (quantity > 0),
    CONSTRAINT chk_price_positive CHECK (price > 0),
    CONSTRAINT chk_total_value CHECK (total_value = quantity * price)
);

CREATE INDEX idx_trades_market ON trades(market_id);
CREATE INDEX idx_trades_buyer ON trades(buyer_id);
CREATE INDEX idx_trades_seller ON trades(seller_id);
CREATE INDEX idx_trades_executed ON trades(executed_at DESC);
CREATE INDEX idx_trades_number ON trades(trade_number DESC);
```

#### positions
User positions in markets.

```sql
CREATE TABLE positions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id),
    market_id UUID NOT NULL REFERENCES markets(id),
    outcome_id UUID NOT NULL REFERENCES market_outcomes(id),
    
    -- Position details
    quantity DECIMAL(20,8) NOT NULL,
    average_price DECIMAL(10,8) NOT NULL,
    total_cost DECIMAL(20,8) NOT NULL,
    
    -- P&L tracking
    realized_pnl DECIMAL(20,8) DEFAULT 0,
    unrealized_pnl DECIMAL(20,8) DEFAULT 0,
    
    -- Timestamps
    opened_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    closed_at TIMESTAMP,
    
    CONSTRAINT chk_quantity_non_negative CHECK (quantity >= 0),
    UNIQUE(user_id, market_id, outcome_id)
);

CREATE INDEX idx_positions_user ON positions(user_id);
CREATE INDEX idx_positions_market ON positions(market_id);
CREATE INDEX idx_positions_open ON positions(user_id) WHERE closed_at IS NULL;
```

### Financial

#### wallets
User wallet balances.

```sql
CREATE TABLE wallets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id),
    currency VARCHAR(10) NOT NULL DEFAULT 'USD',
    
    -- Balances (all in smallest unit, e.g., cents)
    available_balance DECIMAL(20,8) NOT NULL DEFAULT 0,
    locked_balance DECIMAL(20,8) NOT NULL DEFAULT 0,
    total_balance DECIMAL(20,8) GENERATED ALWAYS AS (available_balance + locked_balance) STORED,
    
    -- Limits
    daily_withdrawal_limit DECIMAL(20,8),
    daily_withdrawn DECIMAL(20,8) DEFAULT 0,
    last_withdrawal_reset DATE,
    
    -- Metadata
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT chk_balances_non_negative CHECK (
        available_balance >= 0 AND 
        locked_balance >= 0
    ),
    UNIQUE(user_id, currency)
);

CREATE INDEX idx_wallets_user ON wallets(user_id);
CREATE INDEX idx_wallets_currency ON wallets(currency);
```

#### transactions
All financial transactions (immutable ledger).

```sql
CREATE TABLE transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    transaction_number BIGSERIAL UNIQUE,
    
    -- References
    user_id UUID NOT NULL REFERENCES users(id),
    wallet_id UUID NOT NULL REFERENCES wallets(id),
    
    -- Transaction details
    type VARCHAR(20) NOT NULL,
    direction VARCHAR(6) NOT NULL,
    amount DECIMAL(20,8) NOT NULL,
    currency VARCHAR(10) NOT NULL DEFAULT 'USD',
    
    -- Balance tracking
    balance_before DECIMAL(20,8) NOT NULL,
    balance_after DECIMAL(20,8) NOT NULL,
    
    -- Reference to source
    reference_type VARCHAR(20),
    reference_id UUID,
    
    -- External transaction info
    external_id VARCHAR(255),
    blockchain_tx_id VARCHAR(255),
    
    -- Status and metadata
    status VARCHAR(20) NOT NULL DEFAULT 'completed',
    description TEXT,
    metadata JSONB DEFAULT '{}',
    
    -- Timestamps
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP,
    
    CONSTRAINT chk_type CHECK (type IN ('deposit', 'withdrawal', 'trade', 'fee', 'refund', 'adjustment')),
    CONSTRAINT chk_direction CHECK (direction IN ('debit', 'credit')),
    CONSTRAINT chk_amount_positive CHECK (amount > 0),
    CONSTRAINT chk_status CHECK (status IN ('pending', 'processing', 'completed', 'failed', 'cancelled')),
    CONSTRAINT chk_balance_change CHECK (
        (direction = 'credit' AND balance_after = balance_before + amount) OR
        (direction = 'debit' AND balance_after = balance_before - amount)
    )
);

CREATE INDEX idx_transactions_user ON transactions(user_id);
CREATE INDEX idx_transactions_wallet ON transactions(wallet_id);
CREATE INDEX idx_transactions_type ON transactions(type);
CREATE INDEX idx_transactions_status ON transactions(status);
CREATE INDEX idx_transactions_created ON transactions(created_at DESC);
CREATE INDEX idx_transactions_reference ON transactions(reference_type, reference_id);
```

### Audit and Compliance

#### audit_logs
Comprehensive audit trail for all actions.

```sql
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- Actor information
    user_id UUID REFERENCES users(id),
    ip_address INET,
    user_agent TEXT,
    
    -- Action details
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(50) NOT NULL,
    entity_id UUID,
    
    -- Change tracking
    old_values JSONB,
    new_values JSONB,
    
    -- Metadata
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    -- Indexes for compliance queries
    INDEX idx_audit_user (user_id),
    INDEX idx_audit_entity (entity_type, entity_id),
    INDEX idx_audit_action (action),
    INDEX idx_audit_created (created_at DESC)
) PARTITION BY RANGE (created_at);

-- Create monthly partitions
CREATE TABLE audit_logs_2024_01 PARTITION OF audit_logs
    FOR VALUES FROM ('2024-01-01') TO ('2024-02-01');
```

#### kyc_verifications
KYC/AML verification records.

```sql
CREATE TABLE kyc_verifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id),
    
    -- Verification details
    type VARCHAR(20) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    provider VARCHAR(50),
    provider_reference VARCHAR(255),
    
    -- Document information
    document_type VARCHAR(50),
    document_number VARCHAR(100),
    document_country VARCHAR(2),
    
    -- Risk assessment
    risk_score DECIMAL(5,2),
    risk_level VARCHAR(20),
    
    -- Timestamps
    submitted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    verified_at TIMESTAMP,
    expires_at TIMESTAMP,
    
    -- Metadata
    verification_data JSONB,
    notes TEXT,
    
    CONSTRAINT chk_type CHECK (type IN ('identity', 'address', 'source_of_funds')),
    CONSTRAINT chk_status CHECK (status IN ('pending', 'processing', 'approved', 'rejected', 'expired'))
);

CREATE INDEX idx_kyc_user ON kyc_verifications(user_id);
CREATE INDEX idx_kyc_status ON kyc_verifications(status);
CREATE INDEX idx_kyc_expires ON kyc_verifications(expires_at) WHERE status = 'approved';
```

## Views and Materialized Views

### market_statistics (Materialized View)
Pre-computed market statistics for performance.

```sql
CREATE MATERIALIZED VIEW market_statistics AS
SELECT 
    m.id as market_id,
    m.status,
    COUNT(DISTINCT t.buyer_id) + COUNT(DISTINCT t.seller_id) as unique_traders,
    COUNT(DISTINCT p.id) as total_positions,
    SUM(t.total_value) as volume_24h,
    AVG(t.price) as average_price_24h,
    MAX(t.price) as high_24h,
    MIN(t.price) as low_24h,
    COUNT(t.id) as trades_24h
FROM markets m
LEFT JOIN trades t ON m.id = t.market_id 
    AND t.executed_at > NOW() - INTERVAL '24 hours'
LEFT JOIN positions p ON m.id = p.market_id 
    AND p.closed_at IS NULL
GROUP BY m.id, m.status;

CREATE UNIQUE INDEX idx_market_stats_id ON market_statistics(market_id);

-- Refresh every 5 minutes
CREATE OR REPLACE FUNCTION refresh_market_statistics()
RETURNS void AS $$
BEGIN
    REFRESH MATERIALIZED VIEW CONCURRENTLY market_statistics;
END;
$$ LANGUAGE plpgsql;
```

### user_portfolio_summary (View)
Real-time portfolio summary for users.

```sql
CREATE VIEW user_portfolio_summary AS
SELECT 
    u.id as user_id,
    w.available_balance,
    w.locked_balance,
    w.total_balance,
    COUNT(DISTINCT p.market_id) as active_markets,
    COUNT(p.id) as open_positions,
    COALESCE(SUM(p.unrealized_pnl), 0) as total_unrealized_pnl,
    COALESCE(SUM(p.realized_pnl), 0) as total_realized_pnl
FROM users u
LEFT JOIN wallets w ON u.id = w.user_id AND w.currency = 'USD'
LEFT JOIN positions p ON u.id = p.user_id AND p.closed_at IS NULL
GROUP BY u.id, w.available_balance, w.locked_balance, w.total_balance;
```

## Indexes Strategy

### Primary Indexes
- All primary keys have automatic B-tree indexes
- Foreign keys have indexes for join performance
- Unique constraints create unique indexes

### Performance Indexes
- Covering indexes for common query patterns
- Partial indexes for filtered queries
- Expression indexes for computed columns

### Example Query Optimizations

```sql
-- Index for finding active orders by user
CREATE INDEX idx_orders_user_active ON orders(user_id, status) 
WHERE status IN ('open', 'partial');

-- Index for market price history
CREATE INDEX idx_trades_market_time ON trades(market_id, executed_at DESC) 
INCLUDE (price, quantity);

-- Index for user transaction history
CREATE INDEX idx_transactions_user_date ON transactions(user_id, created_at DESC) 
INCLUDE (type, amount, status);
```

## Migration Strategy

### Version Control
- All schema changes tracked in migration files
- Rollback scripts for every migration
- Zero-downtime deployment strategies

### Migration File Structure
```
migrations/
├── 001_initial_schema.up.sql
├── 001_initial_schema.down.sql
├── 002_add_kyc_tables.up.sql
├── 002_add_kyc_tables.down.sql
└── ...
```

### Best Practices
1. Always test migrations on staging first
2. Use transactions for DDL operations
3. Create indexes CONCURRENTLY in production
4. Avoid locking tables during peak hours
5. Monitor query performance after schema changes

## Backup and Recovery

### Backup Strategy
- Continuous archiving with WAL
- Daily full backups
- Hourly incremental backups
- Cross-region backup replication

### Recovery Procedures
- Point-in-time recovery capability
- RPO: 1 minute
- RTO: 15 minutes
- Regular disaster recovery testing

## Performance Monitoring

### Key Metrics
- Query execution time
- Index usage statistics
- Table bloat monitoring
- Connection pool utilization
- Lock wait times

### Monitoring Queries

```sql
-- Slow queries
SELECT query, calls, mean_exec_time, max_exec_time
FROM pg_stat_statements
WHERE mean_exec_time > 100
ORDER BY mean_exec_time DESC;

-- Index usage
SELECT schemaname, tablename, indexname, idx_scan
FROM pg_stat_user_indexes
ORDER BY idx_scan;

-- Table sizes
SELECT schemaname, tablename, 
       pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) as size
FROM pg_tables
ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC;