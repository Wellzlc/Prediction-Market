# Architecture Overview

## System Architecture

The prediction market platform follows a microservices architecture pattern with clear separation of concerns, designed for high availability, scalability, and financial integrity.

## High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         Load Balancer                           │
│                    (NGINX / CloudFlare)                         │
└─────────────┬───────────────────────────────────┬───────────────┘
              │                                   │
┌─────────────▼──────────┐          ┌────────────▼──────────────┐
│   Web Application      │          │   WebSocket Servers        │
│   (Astro + React)      │          │   (Socket.io Cluster)      │
└─────────────┬──────────┘          └────────────┬──────────────┘
              │                                   │
┌─────────────▼───────────────────────────────────▼───────────────┐
│                      API Gateway                                │
│                  (Rate Limiting, Auth)                          │
└─────────────┬───────────────────────────────────────────────────┘
              │
┌─────────────▼───────────────────────────────────────────────────┐
│                    Service Layer                                │
├──────────────┬──────────────┬──────────────┬───────────────────┤
│   Market     │   Trading    │  Settlement  │   Risk           │
│   Service    │   Engine     │  Service     │   Management     │
└──────────────┴──────────────┴──────────────┴───────────────────┘
              │
┌─────────────▼───────────────────────────────────────────────────┐
│                    Data Layer                                   │
├──────────────┬──────────────┬──────────────┬───────────────────┤
│  PostgreSQL  │    Redis     │  Algorand    │   Message        │
│  (Primary)   │   (Cache)    │  Blockchain  │   Queue          │
└──────────────┴──────────────┴──────────────┴───────────────────┘
```

## Core Components

### 1. Web Application Layer

**Technology**: Astro with React components
**Responsibilities**:
- Server-side rendering for SEO and performance
- Interactive UI components for trading
- Real-time market data display
- User authentication flows
- Responsive design for mobile/desktop

**Key Features**:
- Progressive enhancement
- Optimized bundle splitting
- Static asset optimization
- SEO-friendly URLs
- Accessibility compliance (WCAG 2.1)

### 2. WebSocket Layer

**Technology**: Socket.io with Redis adapter
**Responsibilities**:
- Real-time price updates
- Order book streaming
- Trade execution notifications
- Market status changes
- System announcements

**Scaling Strategy**:
- Horizontal scaling with sticky sessions
- Redis pub/sub for cross-server communication
- Connection pooling
- Automatic reconnection with exponential backoff

### 3. API Gateway

**Technology**: Custom middleware layer
**Responsibilities**:
- Request routing
- Authentication/Authorization
- Rate limiting per user/IP
- Request/Response transformation
- API versioning
- Audit logging

**Security Features**:
- JWT validation
- API key management
- DDoS protection
- Request sanitization
- CORS configuration

### 4. Service Layer

#### Market Service
- Market creation and configuration
- Market lifecycle management
- Category management
- Market metadata handling
- Search and filtering

#### Trading Engine
- Order matching algorithm
- Order book management
- Price calculation
- Liquidity management
- Trade execution

#### Settlement Service
- Outcome resolution
- Payout calculation
- Fund distribution
- Dispute handling
- Oracle integration

#### Risk Management Service
- Position limit enforcement
- Exposure calculation
- Margin requirements
- Circuit breaker triggers
- Anomaly detection

### 5. Data Layer

#### PostgreSQL Database
**Purpose**: Primary data store
**Configuration**:
- Master-slave replication
- Point-in-time recovery
- Automated backups
- Connection pooling (PgBouncer)

**Schema Design**:
- Normalized for data integrity
- Optimized indexes for query performance
- Partitioning for large tables
- Audit tables for all financial data

#### Redis Cache
**Purpose**: High-performance caching and session storage
**Configuration**:
- Redis Sentinel for HA
- Separate instances for different data types
- TTL-based expiration
- LRU eviction policy

**Usage**:
- Session storage
- Market data caching
- Order book caching
- Rate limiting counters
- Real-time analytics

#### Algorand Blockchain
**Purpose**: Decentralized settlement and audit trail
**Integration**:
- Smart contracts for market resolution
- Atomic transfers for payouts
- On-chain event logging
- Oracle data verification

#### Message Queue (BullMQ)
**Purpose**: Asynchronous task processing
**Queues**:
- Order processing
- Settlement calculations
- Email notifications
- Blockchain transactions
- Report generation

## Data Flow Patterns

### 1. Order Placement Flow
```
User → Web App → API Gateway → Trading Engine → Database
                                    ↓
                            WebSocket Broadcast → All Clients
```

### 2. Market Resolution Flow
```
Oracle Data → Settlement Service → Validation → Database Update
                                       ↓
                               Payout Calculation
                                       ↓
                               User Wallets Update
                                       ↓
                               Notification Service
```

### 3. Real-time Update Flow
```
Database Change → Change Data Capture → Redis Pub/Sub
                                           ↓
                                    WebSocket Servers
                                           ↓
                                    Connected Clients
```

## Scalability Considerations

### Horizontal Scaling
- Stateless application servers
- Database read replicas
- Distributed caching
- Load balancer with health checks
- Auto-scaling based on metrics

### Vertical Scaling
- Database connection pooling
- Query optimization
- Index tuning
- Caching strategies
- Code optimization

### Performance Targets
- API response time: < 100ms (p95)
- WebSocket latency: < 50ms
- Order execution: < 10ms
- Page load time: < 2s
- Throughput: 10,000 req/s

## High Availability

### Redundancy
- Multiple availability zones
- Database replication
- Redis clustering
- Load balancer failover
- Service mesh for microservices

### Disaster Recovery
- RPO (Recovery Point Objective): 1 minute
- RTO (Recovery Time Objective): 15 minutes
- Automated backups every 6 hours
- Cross-region backup replication
- Disaster recovery drills quarterly

### Monitoring & Alerting
- Application Performance Monitoring (APM)
- Infrastructure monitoring
- Business metrics dashboards
- Error tracking and aggregation
- Automated incident response

## Security Architecture

### Defense in Depth
1. **Network Layer**: Firewall, DDoS protection
2. **Application Layer**: WAF, rate limiting
3. **Service Layer**: Authentication, authorization
4. **Data Layer**: Encryption, access controls

### Compliance
- PCI DSS for payment processing
- GDPR for data privacy
- SOC 2 Type II certification
- Regular penetration testing
- Security audit logs

## Technology Stack Summary

### Frontend
- Astro 4.0 (SSR framework)
- React 18 (UI components)
- TypeScript (type safety)
- Tailwind CSS (styling)
- Recharts (data visualization)

### Backend
- Node.js 20 (runtime)
- PostgreSQL 15 (database)
- Redis 7 (caching)
- Socket.io (WebSockets)
- BullMQ (job queues)

### Infrastructure
- Docker (containerization)
- Kubernetes (orchestration)
- NGINX (reverse proxy)
- Prometheus (monitoring)
- Grafana (visualization)

### Development
- TypeScript (language)
- Drizzle ORM (database)
- Vitest (unit testing)
- Playwright (E2E testing)
- ESLint/Prettier (code quality)