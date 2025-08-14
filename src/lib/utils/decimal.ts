import Decimal from 'decimal.js';

// Configure Decimal.js for financial precision
Decimal.set({
  precision: 40,           // Maximum number of significant digits
  rounding: Decimal.ROUND_HALF_UP,  // Standard financial rounding
  toExpNeg: -20,          // Use exponential notation for small numbers
  toExpPos: 20,           // Use exponential notation for large numbers
  maxE: 9e15,            // Maximum exponent
  minE: -9e15,           // Minimum exponent
  crypto: false,         // Don't use crypto for random (not needed)
});

/**
 * Financial calculation utilities using Decimal.js for precision
 */
export class FinancialMath {
  /**
   * Create a Decimal from various input types
   */
  static decimal(value: string | number | Decimal): Decimal {
    return new Decimal(value);
  }

  /**
   * Format a decimal value as currency
   */
  static formatCurrency(
    value: string | number | Decimal,
    currency: string = 'USD',
    decimals: number = 2
  ): string {
    const decimal = new Decimal(value);
    const formatted = decimal.toFixed(decimals);
    
    if (currency === 'USD') {
      return `$${formatted}`;
    }
    
    return `${formatted} ${currency}`;
  }

  /**
   * Calculate percentage with precision
   */
  static percentage(value: string | number | Decimal, total: string | number | Decimal): Decimal {
    if (new Decimal(total).isZero()) {
      return new Decimal(0);
    }
    
    return new Decimal(value)
      .dividedBy(total)
      .times(100);
  }

  /**
   * Calculate trading fee
   */
  static calculateFee(
    amount: string | number | Decimal,
    feeRate: string | number | Decimal
  ): Decimal {
    return new Decimal(amount).times(feeRate);
  }

  /**
   * Calculate net amount after fee
   */
  static calculateNetAmount(
    amount: string | number | Decimal,
    feeRate: string | number | Decimal
  ): Decimal {
    const fee = this.calculateFee(amount, feeRate);
    return new Decimal(amount).minus(fee);
  }

  /**
   * Calculate price for binary market outcome
   * Uses constant product formula: k = x * y
   */
  static calculateBinaryPrice(
    yesShares: string | number | Decimal,
    noShares: string | number | Decimal
  ): { yesPrice: Decimal; noPrice: Decimal } {
    const yes = new Decimal(yesShares);
    const no = new Decimal(noShares);
    const total = yes.plus(no);
    
    if (total.isZero()) {
      return {
        yesPrice: new Decimal(0.5),
        noPrice: new Decimal(0.5),
      };
    }
    
    return {
      yesPrice: no.dividedBy(total),
      noPrice: yes.dividedBy(total),
    };
  }

  /**
   * Calculate shares to buy for a given amount
   * Using AMM constant product formula
   */
  static calculateSharesToBuy(
    amount: string | number | Decimal,
    currentShares: string | number | Decimal,
    oppositeShares: string | number | Decimal,
    feeRate: string | number | Decimal = 0
  ): Decimal {
    const netAmount = this.calculateNetAmount(amount, feeRate);
    const current = new Decimal(currentShares);
    const opposite = new Decimal(oppositeShares);
    
    // k = current * opposite (constant product)
    const k = current.times(opposite);
    
    // New opposite shares after adding liquidity
    const newOpposite = opposite.plus(netAmount);
    
    // New current shares to maintain k
    const newCurrent = k.dividedBy(newOpposite);
    
    // Shares received = difference
    return current.minus(newCurrent);
  }

  /**
   * Calculate slippage for a trade
   */
  static calculateSlippage(
    expectedPrice: string | number | Decimal,
    actualPrice: string | number | Decimal
  ): Decimal {
    const expected = new Decimal(expectedPrice);
    const actual = new Decimal(actualPrice);
    
    if (expected.isZero()) {
      return new Decimal(0);
    }
    
    return actual
      .minus(expected)
      .dividedBy(expected)
      .abs()
      .times(100);
  }

  /**
   * Calculate profit/loss
   */
  static calculatePnL(
    entryPrice: string | number | Decimal,
    exitPrice: string | number | Decimal,
    quantity: string | number | Decimal,
    fees: string | number | Decimal = 0
  ): Decimal {
    const entry = new Decimal(entryPrice);
    const exit = new Decimal(exitPrice);
    const qty = new Decimal(quantity);
    const totalFees = new Decimal(fees);
    
    const grossPnL = exit.minus(entry).times(qty);
    return grossPnL.minus(totalFees);
  }

  /**
   * Calculate ROI (Return on Investment)
   */
  static calculateROI(
    profit: string | number | Decimal,
    investment: string | number | Decimal
  ): Decimal {
    const profitAmount = new Decimal(profit);
    const investmentAmount = new Decimal(investment);
    
    if (investmentAmount.isZero()) {
      return new Decimal(0);
    }
    
    return profitAmount
      .dividedBy(investmentAmount)
      .times(100);
  }

  /**
   * Calculate compound interest
   */
  static calculateCompoundInterest(
    principal: string | number | Decimal,
    rate: string | number | Decimal,
    periods: number
  ): Decimal {
    const p = new Decimal(principal);
    const r = new Decimal(rate);
    
    return p.times(new Decimal(1).plus(r).pow(periods));
  }

  /**
   * Round to specific decimal places
   */
  static round(
    value: string | number | Decimal,
    decimals: number = 2
  ): Decimal {
    return new Decimal(value).toDecimalPlaces(decimals);
  }

  /**
   * Check if value is within tolerance
   */
  static isWithinTolerance(
    value1: string | number | Decimal,
    value2: string | number | Decimal,
    tolerance: string | number | Decimal = 0.000001
  ): boolean {
    const v1 = new Decimal(value1);
    const v2 = new Decimal(value2);
    const tol = new Decimal(tolerance);
    
    return v1.minus(v2).abs().lessThanOrEqualTo(tol);
  }

  /**
   * Sum an array of values
   */
  static sum(values: Array<string | number | Decimal>): Decimal {
    return values.reduce(
      (acc, val) => acc.plus(new Decimal(val)),
      new Decimal(0)
    );
  }

  /**
   * Calculate average
   */
  static average(values: Array<string | number | Decimal>): Decimal {
    if (values.length === 0) {
      return new Decimal(0);
    }
    
    const total = this.sum(values);
    return total.dividedBy(values.length);
  }

  /**
   * Find minimum value
   */
  static min(values: Array<string | number | Decimal>): Decimal {
    if (values.length === 0) {
      return new Decimal(0);
    }
    
    return values.reduce(
      (min, val) => {
        const decimal = new Decimal(val);
        return decimal.lessThan(min) ? decimal : min;
      },
      new Decimal(values[0])
    );
  }

  /**
   * Find maximum value
   */
  static max(values: Array<string | number | Decimal>): Decimal {
    if (values.length === 0) {
      return new Decimal(0);
    }
    
    return values.reduce(
      (max, val) => {
        const decimal = new Decimal(val);
        return decimal.greaterThan(max) ? decimal : max;
      },
      new Decimal(values[0])
    );
  }

  /**
   * Validate monetary amount
   */
  static isValidAmount(
    value: string | number | Decimal,
    min: string | number | Decimal = 0,
    max?: string | number | Decimal
  ): boolean {
    try {
      const amount = new Decimal(value);
      
      if (amount.isNaN() || amount.isInfinite()) {
        return false;
      }
      
      if (amount.lessThan(min)) {
        return false;
      }
      
      if (max && amount.greaterThan(max)) {
        return false;
      }
      
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Parse user input to Decimal safely
   */
  static parseUserInput(input: string): Decimal | null {
    try {
      // Remove common formatting characters
      const cleaned = input
        .replace(/[$,]/g, '')
        .replace(/\s/g, '')
        .trim();
      
      if (!cleaned || cleaned === '') {
        return null;
      }
      
      const decimal = new Decimal(cleaned);
      
      if (decimal.isNaN() || decimal.isInfinite()) {
        return null;
      }
      
      return decimal;
    } catch {
      return null;
    }
  }
}

// Export Decimal for direct use
export { Decimal };

// Convenience functions
export const decimal = FinancialMath.decimal;
export const formatCurrency = FinancialMath.formatCurrency;
export const calculateFee = FinancialMath.calculateFee;
export const calculatePnL = FinancialMath.calculatePnL;