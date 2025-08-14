import type { Decimal } from 'decimal.js';

export type MarketStatus = 'pending' | 'active' | 'closed' | 'resolved' | 'cancelled';
export type MarketType = 'binary' | 'multiple_choice' | 'scalar';
export type MarketCategory = 'crypto' | 'weather' | 'sports' | 'politics' | 'entertainment' | 'other';

export interface Market {
  id: string;
  title: string;
  description: string;
  category: MarketCategory;
  subcategory?: string;
  marketType: MarketType;
  creatorId: string;
  resolutionSource?: string;
  resolutionCriteria: string;
  startDate: Date;
  endDate: Date;
  resolutionDate?: Date;
  status: MarketStatus;
  outcome?: string;
  totalVolume: number;
  liquidityPool: number;
  createdAt: Date;
  updatedAt: Date;
  metadata?: Record<string, any>;
  tags?: string[];
  isFeatured: boolean;
  viewCount: number;
}

export interface MarketOutcome {
  id: string;
  marketId: string;
  outcomeValue: string;
  outcomeDescription?: string;
  initialProbability: number;
  currentProbability: number;
  totalSharesYes: number;
  totalSharesNo: number;
  createdAt: Date;
}

export interface MarketCreateInput {
  title: string;
  description: string;
  category: MarketCategory;
  subcategory?: string;
  marketType: MarketType;
  resolutionSource?: string;
  resolutionCriteria: string;
  startDate: Date;
  endDate: Date;
  outcomes?: string[]; // For multiple choice markets
  metadata?: Record<string, any>;
  tags?: string[];
}

export interface MarketUpdateInput {
  title?: string;
  description?: string;
  resolutionCriteria?: string;
  endDate?: Date;
  metadata?: Record<string, any>;
  tags?: string[];
  isFeatured?: boolean;
}

export interface MarketResolutionInput {
  marketId: string;
  outcome: string;
  resolutionSource?: string;
  evidence?: string;
}

export interface PriceHistory {
  id: number;
  marketId: string;
  outcomeId?: string;
  timestamp: Date;
  priceYes: number;
  priceNo: number;
  volume24h: number;
  trades24h: number;
}

export interface MarketStats {
  totalVolume: number;
  liquidityPool: number;
  tradersCount: number;
  commentsCount: number;
  lastTradeTime?: Date;
  priceChange24h: number;
  volumeChange24h: number;
}