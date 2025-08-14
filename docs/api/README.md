# API Documentation

## Overview

The Prediction Market API provides programmatic access to all platform features including market creation, trading, and settlement. All API endpoints follow RESTful conventions and return JSON responses.

## Base URL

```
Production: https://api.predictionmarket.com/v1
Staging: https://staging-api.predictionmarket.com/v1
Development: http://localhost:4321/api/v1
```

## Authentication

### JWT Authentication

All authenticated endpoints require a JWT token in the Authorization header:

```http
Authorization: Bearer <jwt_token>
```

### Obtaining a Token

```http
POST /auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "secure_password",
  "totp": "123456"  // Optional: 2FA code
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIs...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIs...",
    "expiresIn": 3600,
    "user": {
      "id": "usr_1234567890",
      "email": "user@example.com",
      "role": "trader"
    }
  }
}
```

### API Key Authentication

For programmatic access, use API keys:

```http
X-API-Key: your_api_key_here
```

## Rate Limiting

| Tier | Requests/Minute | Requests/Hour | Burst Limit |
|------|----------------|---------------|-------------|
| Free | 60 | 1,000 | 10 |
| Basic | 300 | 10,000 | 50 |
| Pro | 1,000 | 50,000 | 100 |
| Enterprise | Custom | Custom | Custom |

Rate limit headers:
```http
X-RateLimit-Limit: 60
X-RateLimit-Remaining: 45
X-RateLimit-Reset: 1640995200
```

## Error Handling

### Error Response Format

```json
{
  "success": false,
  "error": {
    "code": "INSUFFICIENT_FUNDS",
    "message": "Insufficient balance for this order",
    "details": {
      "required": "1000.00",
      "available": "500.00"
    },
    "requestId": "req_abc123",
    "timestamp": "2024-01-15T10:30:00Z"
  }
}
```

### HTTP Status Codes

| Code | Description |
|------|------------|
| 200 | Success |
| 201 | Created |
| 400 | Bad Request |
| 401 | Unauthorized |
| 403 | Forbidden |
| 404 | Not Found |
| 409 | Conflict |
| 422 | Unprocessable Entity |
| 429 | Too Many Requests |
| 500 | Internal Server Error |
| 503 | Service Unavailable |

## Core Endpoints

### Markets

#### List Markets

```http
GET /markets
```

**Query Parameters:**
- `status` (string): active, resolved, cancelled
- `category` (string): Category slug
- `search` (string): Search term
- `sort` (string): volume, created, closing
- `order` (string): asc, desc
- `limit` (number): Max results (default: 20, max: 100)
- `offset` (number): Pagination offset

**Response:**
```json
{
  "success": true,
  "data": {
    "markets": [
      {
        "id": "mkt_abc123",
        "title": "Will BTC reach $100k by end of 2024?",
        "description": "Market resolves YES if...",
        "status": "active",
        "type": "binary",
        "category": "cryptocurrency",
        "volume": "250000.00",
        "liquidity": "50000.00",
        "outcomes": [
          {
            "id": "out_yes",
            "name": "Yes",
            "probability": 0.65,
            "price": 0.65
          },
          {
            "id": "out_no",
            "name": "No",
            "probability": 0.35,
            "price": 0.35
          }
        ],
        "createdAt": "2024-01-01T00:00:00Z",
        "closesAt": "2024-12-31T23:59:59Z",
        "resolvedAt": null
      }
    ],
    "total": 156,
    "limit": 20,
    "offset": 0
  }
}
```

#### Get Market Details

```http
GET /markets/{marketId}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "mkt_abc123",
    "title": "Will BTC reach $100k by end of 2024?",
    "description": "Detailed market description...",
    "status": "active",
    "type": "binary",
    "category": "cryptocurrency",
    "volume": "250000.00",
    "liquidity": "50000.00",
    "totalPositions": 1523,
    "uniqueTraders": 892,
    "outcomes": [
      {
        "id": "out_yes",
        "name": "Yes",
        "probability": 0.65,
        "price": 0.65,
        "volume": "175000.00",
        "positions": 823
      }
    ],
    "orderBook": {
      "bids": [
        {"price": 0.64, "quantity": 1000, "total": 640},
        {"price": 0.63, "quantity": 2000, "total": 1260}
      ],
      "asks": [
        {"price": 0.66, "quantity": 1500, "total": 990},
        {"price": 0.67, "quantity": 1000, "total": 670}
      ]
    },
    "resolutionCriteria": "Market resolves YES if...",
    "creator": {
      "id": "usr_creator",
      "username": "marketmaker"
    },
    "createdAt": "2024-01-01T00:00:00Z",
    "closesAt": "2024-12-31T23:59:59Z",
    "metadata": {
      "source": "manual",
      "tags": ["bitcoin", "price-prediction"]
    }
  }
}
```

#### Create Market

```http
POST /markets
Content-Type: application/json

{
  "title": "Will SpaceX land on Mars by 2030?",
  "description": "Detailed description of the market",
  "type": "binary",
  "category": "technology",
  "outcomes": [
    {"name": "Yes", "initialProbability": 0.3},
    {"name": "No", "initialProbability": 0.7}
  ],
  "closesAt": "2030-12-31T23:59:59Z",
  "resolutionCriteria": "Market resolves YES if...",
  "initialLiquidity": "10000.00",
  "tags": ["space", "spacex", "mars"]
}
```

### Trading

#### Place Order

```http
POST /orders
Content-Type: application/json

{
  "marketId": "mkt_abc123",
  "outcomeId": "out_yes",
  "type": "limit",  // limit or market
  "side": "buy",    // buy or sell
  "quantity": 100,
  "price": 0.65,    // Required for limit orders
  "timeInForce": "GTC"  // GTC, IOC, FOK
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "orderId": "ord_xyz789",
    "status": "filled",
    "filledQuantity": 100,
    "averagePrice": 0.65,
    "totalCost": "65.00",
    "fee": "0.65",
    "timestamp": "2024-01-15T10:30:00Z",
    "fills": [
      {
        "price": 0.65,
        "quantity": 100,
        "timestamp": "2024-01-15T10:30:00Z"
      }
    ]
  }
}
```

#### Cancel Order

```http
DELETE /orders/{orderId}
```

#### Get Order Status

```http
GET /orders/{orderId}
```

#### List User Orders

```http
GET /orders
```

**Query Parameters:**
- `marketId` (string): Filter by market
- `status` (string): open, filled, cancelled
- `side` (string): buy, sell
- `limit` (number): Max results
- `offset` (number): Pagination

### Portfolio

#### Get Portfolio Summary

```http
GET /portfolio
```

**Response:**
```json
{
  "success": true,
  "data": {
    "balance": {
      "available": "10000.00",
      "locked": "2500.00",
      "total": "12500.00"
    },
    "positions": {
      "open": 15,
      "totalValue": "8500.00",
      "unrealizedPnL": "1250.00",
      "realizedPnL": "3200.00"
    },
    "performance": {
      "roi": 0.38,
      "winRate": 0.65,
      "averageReturn": 0.12,
      "sharpeRatio": 1.85
    }
  }
}
```

#### Get Positions

```http
GET /portfolio/positions
```

**Response:**
```json
{
  "success": true,
  "data": {
    "positions": [
      {
        "marketId": "mkt_abc123",
        "marketTitle": "Will BTC reach $100k?",
        "outcomeId": "out_yes",
        "outcomeName": "Yes",
        "quantity": 100,
        "averagePrice": 0.55,
        "currentPrice": 0.65,
        "value": "65.00",
        "cost": "55.00",
        "unrealizedPnL": "10.00",
        "pnlPercent": 0.18
      }
    ]
  }
}
```

### Transactions

#### Get Transaction History

```http
GET /transactions
```

**Query Parameters:**
- `type` (string): deposit, withdrawal, trade, fee
- `from` (string): ISO date
- `to` (string): ISO date
- `limit` (number): Max results
- `offset` (number): Pagination

#### Initiate Withdrawal

```http
POST /transactions/withdraw
Content-Type: application/json

{
  "amount": "1000.00",
  "method": "algorand",
  "address": "ALGO_WALLET_ADDRESS",
  "twoFactorCode": "123456"
}
```

### WebSocket API

#### Connection

```javascript
const socket = io('wss://ws.predictionmarket.com', {
  auth: {
    token: 'your_jwt_token'
  }
});
```

#### Subscribe to Market

```javascript
socket.emit('subscribe', {
  channel: 'market',
  marketId: 'mkt_abc123'
});

socket.on('market:update', (data) => {
  console.log('Market update:', data);
});
```

#### Real-time Events

**Market Updates:**
```javascript
{
  "type": "market:update",
  "marketId": "mkt_abc123",
  "data": {
    "price": 0.66,
    "volume": "251000.00",
    "lastTrade": {
      "price": 0.66,
      "quantity": 50,
      "timestamp": "2024-01-15T10:31:00Z"
    }
  }
}
```

**Order Book Updates:**
```javascript
{
  "type": "orderbook:update",
  "marketId": "mkt_abc123",
  "data": {
    "bids": [...],
    "asks": [...],
    "spread": 0.02
  }
}
```

## Webhooks

### Configure Webhook

```http
POST /webhooks
Content-Type: application/json

{
  "url": "https://your-server.com/webhook",
  "events": ["order.filled", "market.resolved"],
  "secret": "your_webhook_secret"
}
```

### Webhook Events

- `order.placed`
- `order.filled`
- `order.cancelled`
- `market.created`
- `market.resolved`
- `position.liquidated`
- `withdrawal.completed`

### Webhook Payload

```json
{
  "event": "order.filled",
  "timestamp": "2024-01-15T10:30:00Z",
  "data": {
    "orderId": "ord_xyz789",
    "marketId": "mkt_abc123",
    "quantity": 100,
    "price": 0.65
  },
  "signature": "sha256_hmac_signature"
}
```

## SDK Examples

### JavaScript/TypeScript

```typescript
import { PredictionMarketSDK } from '@predictionmarket/sdk';

const sdk = new PredictionMarketSDK({
  apiKey: 'your_api_key',
  environment: 'production'
});

// Get markets
const markets = await sdk.markets.list({
  status: 'active',
  category: 'cryptocurrency'
});

// Place order
const order = await sdk.orders.create({
  marketId: 'mkt_abc123',
  outcomeId: 'out_yes',
  type: 'limit',
  side: 'buy',
  quantity: 100,
  price: 0.65
});
```

### Python

```python
from predictionmarket import Client

client = Client(api_key="your_api_key")

# Get market details
market = client.markets.get("mkt_abc123")

# Place order
order = client.orders.create(
    market_id="mkt_abc123",
    outcome_id="out_yes",
    order_type="limit",
    side="buy",
    quantity=100,
    price=0.65
)
```

## Testing

### Sandbox Environment

Use the sandbox environment for testing:
- Base URL: `https://sandbox-api.predictionmarket.com/v1`
- Test funds available upon registration
- Orders execute against simulated market makers
- Markets resolve automatically for testing

### Test API Keys

Generate test API keys from the dashboard:
1. Go to Settings → API Keys
2. Toggle "Sandbox Mode"
3. Generate new key
4. Use with sandbox base URL

## Changelog

See [API Changelog](./CHANGELOG.md) for version history and breaking changes.