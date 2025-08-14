# Prediction Market Platform Architecture

## 1. Database Schema Design

### Core Tables

```sql
-- Users and Authentication
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    username VARCHAR(50) UNIQUE NOT NULL,
    password_hash VARCHAR(255),
    algorand_address VARCHAR(58),
    kyc_status VARCHAR(20) DEFAULT 'pending',
    kyc_verified_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    is_active BOOLEAN DEFAULT true,
    two_factor_enabled BOOLEAN DEFAULT false,
    two_factor_secret VARCHAR(255),
    last_login_at TIMESTAMP,
    login_streak INTEGER DEFAULT 0,
    total_volume_usd DECIMAL(20,2) DEFAULT 0,
    total_profit_usd DECIMAL(20,2) DEFAULT 0,
    reputation_score INTEGER DEFAULT 100
);

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_algorand ON users(algorand_address);
CREATE INDEX idx_users_kyc ON users(kyc_status);

-- User Wallets and Balances
CREATE TABLE wallets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    currency VARCHAR(10) NOT NULL,
    balance DECIMAL(20,8) DEFAULT 0,
    locked_balance DECIMAL(20,8) DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, currency)
);

CREATE INDEX idx_wallets_user ON wallets(user_id);
CREATE INDEX idx_wallets_currency ON wallets(currency);

-- Markets
CREATE TABLE markets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(500) NOT NULL,
    description TEXT,
    category VARCHAR(50) NOT NULL,
    subcategory VARCHAR(50),
    market_type VARCHAR(20) NOT NULL, -- 'binary', 'multiple_choice', 'scalar'
    creator_id UUID REFERENCES users(id),
    resolution_source VARCHAR(100),
    resolution_criteria TEXT NOT NULL,
    start_date TIMESTAMP NOT NULL,
    end_date TIMESTAMP NOT NULL,
    resolution_date TIMESTAMP,
    status VARCHAR(20) DEFAULT 'pending', -- pending, active, closed, resolved, cancelled
    outcome VARCHAR(100),
    total_volume DECIMAL(20,2) DEFAULT 0,
    liquidity_pool DECIMAL(20,2) DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    metadata JSONB,
    tags TEXT[],
    is_featured BOOLEAN DEFAULT false,
    view_count INTEGER DEFAULT 0
);

CREATE INDEX idx_markets_status ON markets(status);
CREATE INDEX idx_markets_category ON markets(category);
CREATE INDEX idx_markets_end_date ON markets(end_date);
CREATE INDEX idx_markets_creator ON markets(creator_id);
CREATE INDEX idx_markets_featured ON markets(is_featured);
CREATE INDEX idx_markets_tags ON markets USING GIN(tags);

-- Market Outcomes (for multiple choice markets)
CREATE TABLE market_outcomes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    market_id UUID REFERENCES markets(id) ON DELETE CASCADE,
    outcome_value VARCHAR(100) NOT NULL,
    outcome_description TEXT,
    initial_probability DECIMAL(5,4) DEFAULT 0.5,
    current_probability DECIMAL(5,4),
    total_shares_yes DECIMAL(20,8) DEFAULT 0,
    total_shares_no DECIMAL(20,8) DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(market_id, outcome_value)
);

CREATE INDEX idx_outcomes_market ON market_outcomes(market_id);

-- Bets/Positions
CREATE TABLE positions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    market_id UUID REFERENCES markets(id) ON DELETE CASCADE,
    outcome_id UUID REFERENCES market_outcomes(id),
    position_type VARCHAR(10) NOT NULL, -- 'yes', 'no'
    shares DECIMAL(20,8) NOT NULL,
    average_price DECIMAL(10,4) NOT NULL,
    current_value DECIMAL(20,2),
    realized_pnl DECIMAL(20,2) DEFAULT 0,
    unrealized_pnl DECIMAL(20,2) DEFAULT 0,
    is_closed BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_positions_user ON positions(user_id);
CREATE INDEX idx_positions_market ON positions(market_id);
CREATE INDEX idx_positions_closed ON positions(is_closed);

-- Orders/Trades
CREATE TABLE trades (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    market_id UUID REFERENCES markets(id) ON DELETE CASCADE,
    outcome_id UUID REFERENCES market_outcomes(id),
    trade_type VARCHAR(10) NOT NULL, -- 'buy', 'sell'
    position_type VARCHAR(10) NOT NULL, -- 'yes', 'no'
    shares DECIMAL(20,8) NOT NULL,
    price DECIMAL(10,4) NOT NULL,
    total_cost DECIMAL(20,2) NOT NULL,
    fee DECIMAL(20,2) DEFAULT 0,
    status VARCHAR(20) DEFAULT 'pending', -- pending, completed, cancelled, failed
    executed_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    ip_address INET,
    user_agent TEXT
);

CREATE INDEX idx_trades_user ON trades(user_id);
CREATE INDEX idx_trades_market ON trades(market_id);
CREATE INDEX idx_trades_status ON trades(status);
CREATE INDEX idx_trades_executed ON trades(executed_at);

-- Financial Transactions
CREATE TABLE transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    type VARCHAR(20) NOT NULL, -- deposit, withdrawal, trade, fee, bonus
    currency VARCHAR(10) NOT NULL,
    amount DECIMAL(20,8) NOT NULL,
    fee DECIMAL(20,8) DEFAULT 0,
    status VARCHAR(20) DEFAULT 'pending',
    blockchain_hash VARCHAR(100),
    reference_type VARCHAR(50),
    reference_id UUID,
    metadata JSONB,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP
);

CREATE INDEX idx_transactions_user ON transactions(user_id);
CREATE INDEX idx_transactions_type ON transactions(type);
CREATE INDEX idx_transactions_status ON transactions(status);
CREATE INDEX idx_transactions_hash ON transactions(blockchain_hash);

-- Price History (for odds tracking)
CREATE TABLE price_history (
    id BIGSERIAL PRIMARY KEY,
    market_id UUID REFERENCES markets(id) ON DELETE CASCADE,
    outcome_id UUID REFERENCES market_outcomes(id),
    timestamp TIMESTAMP NOT NULL,
    price_yes DECIMAL(10,4),
    price_no DECIMAL(10,4),
    volume_24h DECIMAL(20,2),
    trades_24h INTEGER
);

CREATE INDEX idx_price_history_market ON price_history(market_id, timestamp DESC);
CREATE INDEX idx_price_history_time ON price_history(timestamp DESC);

-- External Data Sources (for resolution)
CREATE TABLE external_data (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    source VARCHAR(50) NOT NULL, -- coingecko, openweathermap
    data_type VARCHAR(50) NOT NULL,
    reference_id VARCHAR(100),
    data JSONB NOT NULL,
    fetched_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_external_data_source ON external_data(source, data_type);
CREATE INDEX idx_external_data_time ON external_data(fetched_at DESC);

-- Audit Trail
CREATE TABLE audit_log (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID REFERENCES users(id),
    action VARCHAR(50) NOT NULL,
    entity_type VARCHAR(50),
    entity_id UUID,
    old_values JSONB,
    new_values JSONB,
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_audit_user ON audit_log(user_id);
CREATE INDEX idx_audit_entity ON audit_log(entity_type, entity_id);
CREATE INDEX idx_audit_time ON audit_log(created_at DESC);

-- Sessions
CREATE TABLE sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    token VARCHAR(255) UNIQUE NOT NULL,
    ip_address INET,
    user_agent TEXT,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_sessions_token ON sessions(token);
CREATE INDEX idx_sessions_user ON sessions(user_id);
CREATE INDEX idx_sessions_expires ON sessions(expires_at);

-- Notifications
CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    type VARCHAR(50) NOT NULL,
    title VARCHAR(200),
    message TEXT,
    data JSONB,
    is_read BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_notifications_user ON notifications(user_id, is_read);
CREATE INDEX idx_notifications_time ON notifications(created_at DESC);

-- Comments/Discussion
CREATE TABLE comments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    market_id UUID REFERENCES markets(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    parent_id UUID REFERENCES comments(id),
    content TEXT NOT NULL,
    upvotes INTEGER DEFAULT 0,
    downvotes INTEGER DEFAULT 0,
    is_edited BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_comments_market ON comments(market_id);
CREATE INDEX idx_comments_user ON comments(user_id);
CREATE INDEX idx_comments_parent ON comments(parent_id);

-- Leaderboard Cache
CREATE TABLE leaderboard (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    period VARCHAR(20) NOT NULL, -- daily, weekly, monthly, all_time
    rank INTEGER NOT NULL,
    profit_usd DECIMAL(20,2),
    roi_percentage DECIMAL(10,2),
    total_trades INTEGER,
    win_rate DECIMAL(5,2),
    calculated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, period)
);

CREATE INDEX idx_leaderboard_period ON leaderboard(period, rank);
CREATE INDEX idx_leaderboard_user ON leaderboard(user_id);

-- Functions and Triggers
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply update trigger to all relevant tables
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_markets_updated_at BEFORE UPDATE ON markets
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_positions_updated_at BEFORE UPDATE ON positions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();
```

## 2. System Architecture Overview

### High-Level Component Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                         CDN (Static Assets)                 │
└─────────────────────────────────────────────────────────────┘
                                │
┌─────────────────────────────────────────────────────────────┐
│                    Load Balancer (Future)                   │
└─────────────────────────────────────────────────────────────┘
                                │
┌─────────────────────────────────────────────────────────────┐
│                      Astro Application                      │
│  ┌─────────────────────────────────────────────────────┐  │
│  │                    Frontend Layer                    │  │
│  │  - Static Pages (SSG)                               │  │
│  │  - React Islands (Interactive Components)           │  │
│  │  - WebSocket Client                                 │  │
│  └─────────────────────────────────────────────────────┘  │
│  ┌─────────────────────────────────────────────────────┐  │
│  │                     API Routes                      │  │
│  │  - Authentication & Authorization                   │  │
│  │  - Market Management                                │  │
│  │  - Trading Engine                                   │  │
│  │  - User Management                                  │  │
│  │  - Payment Processing                               │  │
│  └─────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
                                │
        ┌───────────────────────┼───────────────────────┐
        │                       │                       │
┌───────────────┐     ┌──────────────┐     ┌──────────────────┐
│  PostgreSQL   │     │    Redis     │     │  WebSocket       │
│   Database    │     │    Cache     │     │  Server          │
└───────────────┘     └──────────────┘     └──────────────────┘
        │                       │                       │
┌─────────────────────────────────────────────────────────────┐
│                    External Services                        │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐    │
│  │  Algorand    │  │  CoinGecko   │  │OpenWeatherMap│    │
│  │  Blockchain  │  │     API      │  │     API      │    │
│  └──────────────┘  └──────────────┘  └──────────────┘    │
└─────────────────────────────────────────────────────────────┘
```

### Data Flow Architecture

```
User Action → Frontend Component → API Route → Service Layer → Database
     ↑                                  │                         │
     └──────── WebSocket Update ────────┴─────────────────────────┘
```

## 3. Project Structure

```
prediction-market/
├── src/
│   ├── components/
│   │   ├── auth/
│   │   │   ├── LoginForm.tsx
│   │   │   ├── RegisterForm.tsx
│   │   │   └── WalletConnect.tsx
│   │   ├── markets/
│   │   │   ├── MarketCard.astro
│   │   │   ├── MarketList.astro
│   │   │   ├── MarketDetail.tsx
│   │   │   ├── BettingInterface.tsx
│   │   │   └── PriceChart.tsx
│   │   ├── trading/
│   │   │   ├── OrderBook.tsx
│   │   │   ├── TradeForm.tsx
│   │   │   └── PositionManager.tsx
│   │   ├── dashboard/
│   │   │   ├── Portfolio.tsx
│   │   │   ├── Statistics.tsx
│   │   │   └── TransactionHistory.tsx
│   │   ├── admin/
│   │   │   ├── MarketManager.tsx
│   │   │   ├── UserManager.tsx
│   │   │   └── ResolutionPanel.tsx
│   │   └── shared/
│   │       ├── Layout.astro
│   │       ├── Header.astro
│   │       ├── Footer.astro
│   │       └── SEO.astro
│   ├── pages/
│   │   ├── index.astro
│   │   ├── markets/
│   │   │   ├── index.astro
│   │   │   ├── [category].astro
│   │   │   └── [id].astro
│   │   ├── auth/
│   │   │   ├── login.astro
│   │   │   ├── register.astro
│   │   │   └── verify.astro
│   │   ├── dashboard/
│   │   │   ├── index.astro
│   │   │   ├── portfolio.astro
│   │   │   └── settings.astro
│   │   ├── admin/
│   │   │   └── [...path].astro
│   │   ├── api/
│   │   │   ├── auth/
│   │   │   │   ├── login.ts
│   │   │   │   ├── register.ts
│   │   │   │   ├── logout.ts
│   │   │   │   └── refresh.ts
│   │   │   ├── markets/
│   │   │   │   ├── index.ts
│   │   │   │   ├── [id].ts
│   │   │   │   ├── create.ts
│   │   │   │   └── resolve.ts
│   │   │   ├── trades/
│   │   │   │   ├── create.ts
│   │   │   │   ├── cancel.ts
│   │   │   │   └── history.ts
│   │   │   ├── wallet/
│   │   │   │   ├── balance.ts
│   │   │   │   ├── deposit.ts
│   │   │   │   └── withdraw.ts
│   │   │   ├── ws/
│   │   │   │   └── connect.ts
│   │   │   └── webhooks/
│   │   │       ├── algorand.ts
│   │   │       └── market-data.ts
│   │   └── legal/
│   │       ├── terms.astro
│   │       └── privacy.astro
│   ├── lib/
│   │   ├── db/
│   │   │   ├── client.ts
│   │   │   ├── migrations/
│   │   │   └── seeds/
│   │   ├── services/
│   │   │   ├── auth.service.ts
│   │   │   ├── market.service.ts
│   │   │   ├── trading.service.ts
│   │   │   ├── wallet.service.ts
│   │   │   ├── resolution.service.ts
│   │   │   └── notification.service.ts
│   │   ├── utils/
│   │   │   ├── validation.ts
│   │   │   ├── crypto.ts
│   │   │   ├── odds-calculator.ts
│   │   │   ├── market-maker.ts
│   │   │   └── error-handler.ts
│   │   ├── integrations/
│   │   │   ├── algorand/
│   │   │   │   ├── client.ts
│   │   │   │   └── transactions.ts
│   │   │   ├── coingecko/
│   │   │   │   └── client.ts
│   │   │   └── weather/
│   │   │       └── client.ts
│   │   ├── websocket/
│   │   │   ├── server.ts
│   │   │   ├── handlers.ts
│   │   │   └── rooms.ts
│   │   ├── cache/
│   │   │   ├── redis.ts
│   │   │   └── strategies.ts
│   │   ├── queues/
│   │   │   ├── resolution.queue.ts
│   │   │   ├── notification.queue.ts
│   │   │   └── market-data.queue.ts
│   │   └── types/
│   │       ├── market.ts
│   │       ├── user.ts
│   │       ├── trade.ts
│   │       └── api.ts
│   ├── styles/
│   │   ├── global.css
│   │   └── variables.css
│   └── env.d.ts
├── public/
│   ├── favicon.ico
│   └── images/
├── scripts/
│   ├── setup-db.ts
│   ├── migrate.ts
│   └── seed.ts
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/
├── .env.example
├── .gitignore
├── astro.config.mjs
├── package.json
├── tsconfig.json
├── docker-compose.yml
└── README.md
```

## 4. API Endpoints Structure

### Authentication Endpoints
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `POST /api/auth/logout` - User logout
- `POST /api/auth/refresh` - Refresh JWT token
- `POST /api/auth/verify-email` - Email verification
- `POST /api/auth/2fa/enable` - Enable 2FA
- `POST /api/auth/2fa/verify` - Verify 2FA code

### Market Endpoints
- `GET /api/markets` - List markets (with filters)
- `GET /api/markets/:id` - Get market details
- `POST /api/markets/create` - Create new market
- `PUT /api/markets/:id` - Update market
- `POST /api/markets/:id/resolve` - Resolve market outcome
- `GET /api/markets/:id/orderbook` - Get market orderbook
- `GET /api/markets/:id/history` - Get price history

### Trading Endpoints
- `POST /api/trades/create` - Place a trade
- `DELETE /api/trades/:id` - Cancel a trade
- `GET /api/trades/history` - Get user's trade history
- `GET /api/positions` - Get user's positions
- `POST /api/positions/:id/close` - Close a position

### Wallet Endpoints
- `GET /api/wallet/balance` - Get wallet balances
- `POST /api/wallet/deposit` - Initiate deposit
- `POST /api/wallet/withdraw` - Request withdrawal
- `GET /api/wallet/transactions` - Transaction history
- `POST /api/wallet/connect` - Connect Algorand wallet

### User Endpoints
- `GET /api/user/profile` - Get user profile
- `PUT /api/user/profile` - Update profile
- `GET /api/user/stats` - Get user statistics
- `GET /api/user/notifications` - Get notifications
- `PUT /api/user/notifications/:id/read` - Mark notification as read

### WebSocket Events
- `connection` - Initial connection
- `subscribe:market` - Subscribe to market updates
- `unsubscribe:market` - Unsubscribe from market
- `market:update` - Market data update
- `trade:executed` - Trade execution notification
- `price:update` - Price update
- `orderbook:update` - Orderbook change

## 5. Technical Implementation Plan

### Core Dependencies

```json
{
  "dependencies": {
    "@astrojs/react": "^3.0.0",
    "@astrojs/node": "^8.0.0",
    "astro": "^4.0.0",
    "react": "^18.2.0",
    "react-dom": "^18.2.0",
    
    "// Database": "",
    "pg": "^8.11.0",
    "drizzle-orm": "^0.29.0",
    "drizzle-kit": "^0.20.0",
    
    "// Authentication": "",
    "jsonwebtoken": "^9.0.0",
    "bcrypt": "^5.1.0",
    "speakeasy": "^2.0.0",
    "qrcode": "^1.5.0",
    
    "// Blockchain": "",
    "algosdk": "^2.7.0",
    "@randlabs/myalgo-connect": "^1.4.2",
    
    "// WebSocket": "",
    "ws": "^8.14.0",
    "socket.io": "^4.6.0",
    "socket.io-client": "^4.6.0",
    
    "// Caching": "",
    "redis": "^4.6.0",
    "ioredis": "^5.3.0",
    
    "// External APIs": "",
    "axios": "^1.6.0",
    "node-fetch": "^3.3.0",
    
    "// Queue Management": "",
    "bull": "^4.11.0",
    "bullmq": "^5.0.0",
    
    "// Validation": "",
    "zod": "^3.22.0",
    "joi": "^17.11.0",
    
    "// Utilities": "",
    "decimal.js": "^10.4.0",
    "date-fns": "^3.0.0",
    "nanoid": "^5.0.0",
    "slugify": "^1.6.0",
    
    "// UI Components": "",
    "@headlessui/react": "^1.7.0",
    "@heroicons/react": "^2.0.0",
    "recharts": "^2.10.0",
    "react-hot-toast": "^2.4.0",
    
    "// Development": "",
    "dotenv": "^16.3.0"
  },
  "devDependencies": {
    "@types/node": "^20.0.0",
    "@types/react": "^18.2.0",
    "typescript": "^5.3.0",
    "prettier": "^3.1.0",
    "eslint": "^8.55.0",
    "vitest": "^1.0.0",
    "@playwright/test": "^1.40.0"
  }
}
```

### Environment Variables

```env
# Database
DATABASE_URL=postgresql://user:password@localhost:5432/prediction_market
DATABASE_POOL_SIZE=20

# Redis
REDIS_URL=redis://localhost:6379
REDIS_PASSWORD=

# Authentication
JWT_SECRET=your-jwt-secret-here
JWT_REFRESH_SECRET=your-refresh-secret-here
JWT_EXPIRY=15m
JWT_REFRESH_EXPIRY=7d

# Algorand
ALGORAND_NODE_URL=https://mainnet-api.algonode.cloud
ALGORAND_INDEXER_URL=https://mainnet-idx.algonode.cloud
ALGORAND_APP_ID=your-app-id

# External APIs
COINGECKO_API_KEY=your-api-key
OPENWEATHER_API_KEY=your-api-key

# WebSocket
WS_PORT=3001
WS_CORS_ORIGIN=http://localhost:4321

# Application
NODE_ENV=development
PORT=4321
PUBLIC_URL=http://localhost:4321

# Security
RATE_LIMIT_WINDOW=60000
RATE_LIMIT_MAX_REQUESTS=100
CORS_ORIGINS=http://localhost:4321

# Email (optional for notifications)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password

# Monitoring
SENTRY_DSN=
LOG_LEVEL=info
```

### Database Setup Script

```typescript
// scripts/setup-db.ts
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';
import * as dotenv from 'dotenv';

dotenv.config();

async function setupDatabase() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
  });

  const db = drizzle(pool);

  console.log('Running migrations...');
  await migrate(db, { migrationsFolder: './src/lib/db/migrations' });
  
  console.log('Database setup complete!');
  await pool.end();
}

setupDatabase().catch(console.error);
```

## 6. Risk Mitigation & Scalability

### Identified Risks & Solutions

#### 1. Race Conditions in Betting
**Risk**: Concurrent bets causing incorrect odds or double-spending
**Solution**: 
- Implement pessimistic locking on market updates
- Use database transactions with SERIALIZABLE isolation
- Queue-based order processing with sequential execution

#### 2. Financial Calculation Precision
**Risk**: Floating-point errors in financial calculations
**Solution**:
- Use Decimal.js for all monetary calculations
- Store amounts as integers (cents/satoshis)
- Implement comprehensive unit tests for calculations

#### 3. External API Failures
**Risk**: CoinGecko/Weather API downtime affecting resolutions
**Solution**:
- Implement multiple data source fallbacks
- Cache recent data in Redis
- Manual resolution override capability for admins

#### 4. Scalability Bottlenecks
**Risk**: Database becoming bottleneck at scale
**Solution**:
- Implement read replicas for queries
- Use Redis for hot data caching
- Partition large tables by date
- Implement connection pooling

#### 5. Security Vulnerabilities
**Risk**: Financial platform security breaches
**Solution**:
- Implement rate limiting on all endpoints
- Use parameterized queries (prevent SQL injection)
- JWT with refresh tokens
- 2FA for high-value accounts
- Full audit logging
- Regular security audits

### Performance Optimization Strategy

#### Caching Strategy
```typescript
// Cache layers:
// L1: In-memory cache (application)
// L2: Redis cache (shared)
// L3: Database

const cacheStrategy = {
  markets: {
    ttl: 60, // 1 minute for active markets
    invalidateOn: ['trade', 'update']
  },
  prices: {
    ttl: 5, // 5 seconds for live prices
    invalidateOn: ['trade']
  },
  userBalance: {
    ttl: 30, // 30 seconds
    invalidateOn: ['deposit', 'withdrawal', 'trade']
  },
  leaderboard: {
    ttl: 300, // 5 minutes
    invalidateOn: ['hourly-job']
  }
};
```

#### Database Optimization
- Create composite indexes for common query patterns
- Use materialized views for complex aggregations
- Implement database connection pooling
- Regular VACUUM and ANALYZE operations
- Monitor slow queries with pg_stat_statements

#### Monitoring & Alerting
```typescript
// Key metrics to monitor:
const metrics = {
  application: [
    'response_time_p95',
    'error_rate',
    'active_users',
    'trades_per_minute'
  ],
  database: [
    'connection_pool_usage',
    'query_execution_time',
    'deadlock_count',
    'replication_lag'
  ],
  business: [
    'daily_volume',
    'active_markets',
    'user_retention',
    'profit_margin'
  ]
};
```

### Disaster Recovery Plan

1. **Automated Backups**
   - Daily full database backups
   - Hourly incremental backups
   - Point-in-time recovery capability
   - Geo-replicated backup storage

2. **Failover Strategy**
   - Database: Primary-standby replication
   - Application: Blue-green deployment
   - CDN for static assets
   - Multi-region deployment (future)

3. **Incident Response**
   - On-call rotation schedule
   - Incident response playbooks
   - Post-mortem process
   - Regular disaster recovery drills

### Future Scaling Considerations

#### Phase 1 (MVP - 1K users)
- Single server deployment
- Managed PostgreSQL
- Redis for caching
- CDN for static assets

#### Phase 2 (10K users)
- Load balancer with multiple app servers
- Read replicas for database
- Dedicated WebSocket servers
- Queue workers for async tasks

#### Phase 3 (100K+ users)
- Microservices architecture
- Database sharding
- Global CDN
- Multi-region deployment
- Kubernetes orchestration

## 7. Configuration Files

### astro.config.mjs
```javascript
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import node from '@astrojs/node';

export default defineConfig({
  integrations: [react()],
  output: 'server',
  adapter: node({
    mode: 'standalone'
  }),
  server: {
    port: 4321,
    host: true
  },
  vite: {
    ssr: {
      external: ['algosdk', 'pg']
    }
  }
});
```

### tsconfig.json
```json
{
  "extends": "astro/tsconfigs/strict",
  "compilerOptions": {
    "jsx": "react-jsx",
    "baseUrl": ".",
    "paths": {
      "@/*": ["src/*"],
      "@components/*": ["src/components/*"],
      "@lib/*": ["src/lib/*"],
      "@utils/*": ["src/lib/utils/*"],
      "@services/*": ["src/lib/services/*"]
    },
    "types": ["astro/client", "node"],
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "node",
    "esModuleInterop": true,
    "skipLibCheck": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noImplicitReturns": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist"]
}
```

### docker-compose.yml
```yaml
version: '3.8'

services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: prediction_market
      POSTGRES_USER: pmuser
      POSTGRES_PASSWORD: secure_password
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U pmuser"]
      interval: 5s
      timeout: 5s
      retries: 5

  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data
    command: redis-server --appendonly yes
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 5s
      timeout: 5s
      retries: 5

  app:
    build: .
    ports:
      - "4321:4321"
      - "3001:3001"
    environment:
      DATABASE_URL: postgresql://pmuser:secure_password@postgres:5432/prediction_market
      REDIS_URL: redis://redis:6379
      NODE_ENV: development
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_healthy
    volumes:
      - ./src:/app/src
      - ./public:/app/public

volumes:
  postgres_data:
  redis_data:
```

## Implementation Priority Order

### Week 1: Foundation
1. Database setup and migrations
2. Authentication system
3. Basic market CRUD operations
4. User wallet system
5. Core trading logic

### Week 2: Core Features
1. WebSocket real-time updates
2. Automated market resolution
3. Algorand integration
4. External API integrations
5. Admin panel basics

### Week 3: Polish & Launch
1. UI/UX refinement
2. Performance optimization
3. Security audit
4. Testing & bug fixes
5. Deployment setup

## Security Checklist

- [ ] SQL injection prevention (parameterized queries)
- [ ] XSS protection (input sanitization)
- [ ] CSRF tokens for state-changing operations
- [ ] Rate limiting on all endpoints
- [ ] Secure session management
- [ ] HTTPS enforcement
- [ ] Security headers (CSP, HSTS, etc.)
- [ ] Input validation on all forms
- [ ] Secure password requirements
- [ ] 2FA implementation
- [ ] Audit logging for financial operations
- [ ] Regular dependency updates
- [ ] Secrets management (no hardcoded keys)
- [ ] Database encryption at rest
- [ ] PII data protection compliance

## Monitoring Setup

```typescript
// Monitoring configuration
export const monitoring = {
  // Application Performance Monitoring
  apm: {
    serviceName: 'prediction-market',
    serverUrl: process.env.APM_SERVER_URL,
    environment: process.env.NODE_ENV,
  },
  
  // Custom metrics
  metrics: {
    collectInterval: 60000, // 1 minute
    endpoints: [
      '/metrics/health',
      '/metrics/performance',
      '/metrics/business'
    ]
  },
  
  // Alerts
  alerts: {
    errorRate: { threshold: 0.01, window: '5m' },
    responseTime: { threshold: 2000, percentile: 95 },
    dbConnections: { threshold: 80, type: 'percentage' },
    walletBalance: { threshold: 1000, type: 'minimum' }
  }
};
```

This architecture provides a solid foundation for your prediction market platform with:
- Robust database design for financial integrity
- Scalable system architecture
- Comprehensive security measures
- Clear development roadmap
- Performance optimization strategies
- Disaster recovery planning

The design prioritizes security, scalability, and rapid development while maintaining code quality and system reliability.