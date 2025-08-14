export type TradeType = 'buy' | 'sell';
export type PositionType = 'yes' | 'no';
export type TradeStatus = 'pending' | 'completed' | 'cancelled' | 'failed';
export type TransactionType = 'deposit' | 'withdrawal' | 'trade' | 'fee' | 'bonus';

export interface Trade {
  id: string;
  userId: string;
  marketId: string;
  outcomeId?: string;
  tradeType: TradeType;
  positionType: PositionType;
  shares: number;
  price: number;
  totalCost: number;
  fee: number;
  status: TradeStatus;
  executedAt?: Date;
  createdAt: Date;
  ipAddress?: string;
  userAgent?: string;
}

export interface Position {
  id: string;
  userId: string;
  marketId: string;
  outcomeId?: string;
  positionType: PositionType;
  shares: number;
  averagePrice: number;
  currentValue?: number;
  realizedPnl: number;
  unrealizedPnl: number;
  isClosed: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface TradeCreateInput {
  marketId: string;
  outcomeId?: string;
  tradeType: TradeType;
  positionType: PositionType;
  shares: number;
  maxPrice?: number; // For limit orders
  minPrice?: number; // For limit orders
}

export interface OrderBook {
  marketId: string;
  timestamp: Date;
  bids: OrderBookEntry[];
  asks: OrderBookEntry[];
  spread: number;
  midPrice: number;
}

export interface OrderBookEntry {
  price: number;
  shares: number;
  orders: number;
}

export interface Transaction {
  id: string;
  userId: string;
  type: TransactionType;
  currency: string;
  amount: number;
  fee: number;
  status: 'pending' | 'completed' | 'failed';
  blockchainHash?: string;
  referenceType?: string;
  referenceId?: string;
  metadata?: Record<string, any>;
  createdAt: Date;
  completedAt?: Date;
}

export interface DepositInput {
  currency: string;
  amount: number;
  algorandTxId?: string;
}

export interface WithdrawalInput {
  currency: string;
  amount: number;
  destinationAddress: string;
}

export interface PortfolioSummary {
  totalValue: number;
  totalInvested: number;
  totalPnl: number;
  totalPnlPercentage: number;
  openPositions: number;
  closedPositions: number;
  winningPositions: number;
  losingPositions: number;
  largestPosition: Position;
  bestPerformer: Position;
  worstPerformer: Position;
}

export interface TradeHistory {
  trades: Trade[];
  totalCount: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}