# Prediction Market Platform - Implementation Guide

## Quick Start

### 1. Prerequisites
- Node.js 18+ installed
- PostgreSQL 14+ installed and running
- Redis installed (optional for development)
- Algorand account for blockchain integration

### 2. Initial Setup

```bash
# Clone and install dependencies
npm install

# Copy environment variables
cp .env.example .env
# Edit .env with your database credentials and API keys

# Set up the database
npm run db:setup

# Start development server
npm run dev

# In another terminal, start WebSocket server
npm run ws:dev
```

### 3. Database Setup

Make sure PostgreSQL is running, then:

```bash
# Create database
psql -U postgres -c "CREATE DATABASE prediction_market;"

# Run setup script
npm run db:setup

# Verify tables were created
psql -U postgres -d prediction_market -c "\dt"
```

## Architecture Overview

The platform is built with:
- **Frontend**: Astro with React islands for interactive components
- **Backend**: Astro API routes with Node.js
- **Database**: PostgreSQL for ACID compliance
- **Real-time**: WebSocket server for live updates
- **Payments**: Algorand blockchain integration
- **Caching**: Redis for performance optimization

## Key Implementation Files Created

### Core Configuration
- `package.json` - All dependencies and scripts
- `astro.config.mjs` - Astro configuration with React and Node adapter
- `tsconfig.json` - TypeScript configuration with path aliases
- `.env.example` - Environment variables template

### Database Layer
- `src/lib/db/client.ts` - PostgreSQL connection pool
- `scripts/setup-db.ts` - Database initialization script

### Type Definitions
- `src/lib/types/market.ts` - Market-related types
- `src/lib/types/user.ts` - User and authentication types
- `src/lib/types/trade.ts` - Trading and position types

### Core Utilities
- `src/lib/utils/odds-calculator.ts` - LMSR market making algorithm
- `src/lib/utils/validation.ts` - Input validation schemas

### Documentation
- `ARCHITECTURE.md` - Complete system architecture
- `IMPLEMENTATION_GUIDE.md` - This guide

## Next Steps for Development

### Week 1: Core Features
1. **Authentication System**
   ```typescript
   // Create src/lib/services/auth.service.ts
   // Implement JWT authentication
   // Add 2FA support
   ```

2. **Market Management**
   ```typescript
   // Create src/lib/services/market.service.ts
   // Implement CRUD operations
   // Add market resolution logic
   ```

3. **Trading Engine**
   ```typescript
   // Create src/lib/services/trading.service.ts
   // Implement order matching
   // Add position management
   ```

### Week 2: Integrations
1. **Algorand Integration**
   ```typescript
   // Create src/lib/integrations/algorand/client.ts
   // Implement wallet connection
   // Add transaction processing
   ```

2. **External APIs**
   ```typescript
   // Create src/lib/integrations/coingecko/client.ts
   // Create src/lib/integrations/weather/client.ts
   // Implement data fetching and caching
   ```

3. **WebSocket Server**
   ```typescript
   // Create src/lib/websocket/server.ts
   // Implement real-time price updates
   // Add order book streaming
   ```

### Week 3: UI & Launch
1. **Frontend Components**
   - Market cards and lists
   - Betting interface
   - User dashboard
   - Admin panel

2. **Performance Optimization**
   - Implement Redis caching
   - Add database indexes
   - Optimize queries

3. **Testing & Deployment**
   - Write unit tests
   - Set up CI/CD
   - Deploy to production

## API Implementation Example

Here's how to implement a basic market creation endpoint:

```typescript
// src/pages/api/markets/create.ts
import type { APIRoute } from 'astro';
import { marketCreateSchema } from '@lib/utils/validation';
import { db } from '@lib/db/client';

export const POST: APIRoute = async ({ request }) => {
  try {
    // Parse and validate input
    const body = await request.json();
    const validatedData = marketCreateSchema.parse(body);
    
    // Create market in database
    const market = await db.query(
      `INSERT INTO markets (title, description, category, ...) 
       VALUES ($1, $2, $3, ...) 
       RETURNING *`,
      [validatedData.title, validatedData.description, ...]
    );
    
    return new Response(JSON.stringify({
      success: true,
      data: market.rows[0]
    }), {
      status: 201,
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (error) {
    return new Response(JSON.stringify({
      success: false,
      error: error.message
    }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' }
    });
  }
};
```

## Security Checklist

Before launch, ensure:
- [ ] All user inputs are validated using Zod schemas
- [ ] SQL queries use parameterized statements
- [ ] JWT secrets are strong and unique
- [ ] CORS is properly configured
- [ ] Rate limiting is implemented
- [ ] HTTPS is enforced in production
- [ ] Sensitive data is encrypted
- [ ] Audit logging is enabled
- [ ] 2FA is available for users
- [ ] Regular security updates are scheduled

## Performance Optimization

### Database
- Indexes are already created in the schema
- Use connection pooling (configured in `db/client.ts`)
- Implement query result caching with Redis

### Caching Strategy
```typescript
// Example Redis caching
import Redis from 'ioredis';
const redis = new Redis(process.env.REDIS_URL);

// Cache market data
const cacheKey = `market:${marketId}`;
const cached = await redis.get(cacheKey);
if (cached) return JSON.parse(cached);

// If not cached, fetch and cache
const market = await fetchMarket(marketId);
await redis.set(cacheKey, JSON.stringify(market), 'EX', 60);
```

### Real-time Updates
- Use WebSocket for live price feeds
- Implement event-driven architecture
- Batch database writes for high-frequency updates

## Monitoring & Logging

Set up monitoring for:
- Application errors (Sentry)
- Performance metrics (response times, throughput)
- Business metrics (trades/minute, active users)
- Database performance (slow queries, connection pool)

## Deployment

### Production Checklist
1. Set production environment variables
2. Run database migrations
3. Build the application: `npm run build`
4. Set up SSL certificates
5. Configure reverse proxy (nginx)
6. Set up process manager (PM2)
7. Configure automatic backups
8. Set up monitoring alerts

### Recommended Hosting
- **Application**: Vercel, Railway, or AWS ECS
- **Database**: Supabase, Neon, or AWS RDS
- **Redis**: Upstash or AWS ElastiCache
- **File Storage**: AWS S3 or Cloudflare R2

## Support & Resources

- [Astro Documentation](https://docs.astro.build)
- [Algorand Developer Portal](https://developer.algorand.org)
- [PostgreSQL Documentation](https://www.postgresql.org/docs)
- [WebSocket Guide](https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API)

## Common Issues & Solutions

### Database Connection Issues
```bash
# Check PostgreSQL is running
pg_isready

# Check connection string
psql $DATABASE_URL

# Reset database
DROP DATABASE prediction_market;
CREATE DATABASE prediction_market;
npm run db:setup
```

### Port Conflicts
```bash
# Change ports in .env
PORT=4322  # Instead of 4321
WS_PORT=3002  # Instead of 3001
```

### Build Errors
```bash
# Clear cache and rebuild
rm -rf node_modules .astro dist
npm install
npm run build
```

## Development Workflow

1. **Feature Branch**: Create feature branch from main
2. **Development**: Make changes with hot reload
3. **Testing**: Run tests before committing
4. **Code Review**: Create pull request
5. **Deployment**: Merge to main triggers deployment

## Contact & Support

For questions or issues with the architecture, refer to:
- `ARCHITECTURE.md` for system design details
- GitHub Issues for bug reports
- Discord community for discussions

---

This platform is designed for rapid development while maintaining production-quality standards. Follow the security checklist and performance guidelines to ensure a successful launch.