export type KYCStatus = 'pending' | 'verified' | 'rejected' | 'expired';

export interface User {
  id: string;
  email: string;
  username: string;
  algorandAddress?: string;
  kycStatus: KYCStatus;
  kycVerifiedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
  isActive: boolean;
  twoFactorEnabled: boolean;
  lastLoginAt?: Date;
  loginStreak: number;
  totalVolumeUsd: number;
  totalProfitUsd: number;
  reputationScore: number;
}

export interface UserProfile extends User {
  bio?: string;
  avatarUrl?: string;
  socialLinks?: {
    twitter?: string;
    discord?: string;
    telegram?: string;
  };
  preferences?: {
    emailNotifications: boolean;
    pushNotifications: boolean;
    marketCategories: string[];
  };
}

export interface UserRegistrationInput {
  email: string;
  username: string;
  password: string;
  algorandAddress?: string;
  referralCode?: string;
}

export interface UserLoginInput {
  email: string;
  password: string;
  twoFactorCode?: string;
}

export interface UserUpdateInput {
  username?: string;
  bio?: string;
  avatarUrl?: string;
  socialLinks?: {
    twitter?: string;
    discord?: string;
    telegram?: string;
  };
  preferences?: {
    emailNotifications?: boolean;
    pushNotifications?: boolean;
    marketCategories?: string[];
  };
}

export interface UserStats {
  totalTrades: number;
  winRate: number;
  profitLoss: number;
  roi: number;
  marketsCreated: number;
  marketsTraded: number;
  avgPositionSize: number;
  bestTrade: {
    marketId: string;
    profit: number;
    date: Date;
  };
  worstTrade: {
    marketId: string;
    loss: number;
    date: Date;
  };
}

export interface Session {
  id: string;
  userId: string;
  token: string;
  ipAddress: string;
  userAgent: string;
  expiresAt: Date;
  createdAt: Date;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface Wallet {
  id: string;
  userId: string;
  currency: string;
  balance: number;
  lockedBalance: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  username: string;
  avatarUrl?: string;
  profitUsd: number;
  roiPercentage: number;
  totalTrades: number;
  winRate: number;
  period: 'daily' | 'weekly' | 'monthly' | 'all_time';
}