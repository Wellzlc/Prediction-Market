import Decimal from 'decimal.js';

export class OddsCalculator {
  private static readonly FEE_PERCENTAGE = new Decimal(0.02); // 2% platform fee
  private static readonly MIN_PROBABILITY = new Decimal(0.01); // 1%
  private static readonly MAX_PROBABILITY = new Decimal(0.99); // 99%

  /**
   * Calculate the cost of buying shares using LMSR (Logarithmic Market Scoring Rule)
   */
  static calculateBuyCost(
    currentYesShares: Decimal,
    currentNoShares: Decimal,
    sharesToBuy: Decimal,
    outcome: 'yes' | 'no',
    liquidityParameter: Decimal = new Decimal(100)
  ): { cost: Decimal; newPrice: Decimal; fee: Decimal } {
    const b = liquidityParameter;
    
    // Current cost function value
    const currentCost = this.costFunction(currentYesShares, currentNoShares, b);
    
    // New shares after purchase
    const newYesShares = outcome === 'yes' 
      ? currentYesShares.plus(sharesToBuy)
      : currentYesShares;
    const newNoShares = outcome === 'no'
      ? currentNoShares.plus(sharesToBuy)
      : currentNoShares;
    
    // New cost function value
    const newCost = this.costFunction(newYesShares, newNoShares, b);
    
    // Cost is the difference
    const rawCost = newCost.minus(currentCost);
    const fee = rawCost.times(this.FEE_PERCENTAGE);
    const totalCost = rawCost.plus(fee);
    
    // Calculate new price
    const newPrice = this.calculatePrice(newYesShares, newNoShares, outcome, b);
    
    return {
      cost: totalCost,
      newPrice: newPrice,
      fee: fee
    };
  }

  /**
   * Calculate the proceeds from selling shares
   */
  static calculateSellProceeds(
    currentYesShares: Decimal,
    currentNoShares: Decimal,
    sharesToSell: Decimal,
    outcome: 'yes' | 'no',
    liquidityParameter: Decimal = new Decimal(100)
  ): { proceeds: Decimal; newPrice: Decimal; fee: Decimal } {
    const b = liquidityParameter;
    
    // Current cost function value
    const currentCost = this.costFunction(currentYesShares, currentNoShares, b);
    
    // New shares after sale
    const newYesShares = outcome === 'yes'
      ? currentYesShares.minus(sharesToSell)
      : currentYesShares;
    const newNoShares = outcome === 'no'
      ? currentNoShares.minus(sharesToSell)
      : currentNoShares;
    
    // Ensure shares don't go negative
    if (newYesShares.lt(0) || newNoShares.lt(0)) {
      throw new Error('Insufficient shares in market');
    }
    
    // New cost function value
    const newCost = this.costFunction(newYesShares, newNoShares, b);
    
    // Proceeds is the difference (will be negative, so we negate)
    const rawProceeds = currentCost.minus(newCost);
    const fee = rawProceeds.times(this.FEE_PERCENTAGE);
    const netProceeds = rawProceeds.minus(fee);
    
    // Calculate new price
    const newPrice = this.calculatePrice(newYesShares, newNoShares, outcome, b);
    
    return {
      proceeds: netProceeds,
      newPrice: newPrice,
      fee: fee
    };
  }

  /**
   * LMSR cost function: C(q) = b * ln(sum(exp(qi/b)))
   */
  private static costFunction(
    yesShares: Decimal,
    noShares: Decimal,
    b: Decimal
  ): Decimal {
    const expYes = Decimal.exp(yesShares.div(b));
    const expNo = Decimal.exp(noShares.div(b));
    const sum = expYes.plus(expNo);
    return b.times(Decimal.ln(sum));
  }

  /**
   * Calculate current price for an outcome
   */
  static calculatePrice(
    yesShares: Decimal,
    noShares: Decimal,
    outcome: 'yes' | 'no',
    liquidityParameter: Decimal = new Decimal(100)
  ): Decimal {
    const b = liquidityParameter;
    const expYes = Decimal.exp(yesShares.div(b));
    const expNo = Decimal.exp(noShares.div(b));
    const sum = expYes.plus(expNo);
    
    const price = outcome === 'yes'
      ? expYes.div(sum)
      : expNo.div(sum);
    
    // Clamp price between min and max
    if (price.lt(this.MIN_PROBABILITY)) return this.MIN_PROBABILITY;
    if (price.gt(this.MAX_PROBABILITY)) return this.MAX_PROBABILITY;
    
    return price;
  }

  /**
   * Calculate implied probability from current shares
   */
  static getImpliedProbability(
    yesShares: Decimal,
    noShares: Decimal,
    liquidityParameter: Decimal = new Decimal(100)
  ): { yes: Decimal; no: Decimal } {
    const yesPrice = this.calculatePrice(yesShares, noShares, 'yes', liquidityParameter);
    const noPrice = this.calculatePrice(yesShares, noShares, 'no', liquidityParameter);
    
    return {
      yes: yesPrice,
      no: noPrice
    };
  }

  /**
   * Calculate shares needed to move price to target
   */
  static calculateSharesForTargetPrice(
    currentYesShares: Decimal,
    currentNoShares: Decimal,
    targetPrice: Decimal,
    outcome: 'yes' | 'no',
    liquidityParameter: Decimal = new Decimal(100)
  ): Decimal {
    const b = liquidityParameter;
    
    // Clamp target price
    const clampedTarget = Decimal.max(
      this.MIN_PROBABILITY,
      Decimal.min(this.MAX_PROBABILITY, targetPrice)
    );
    
    if (outcome === 'yes') {
      // For YES: p = exp(qYes/b) / (exp(qYes/b) + exp(qNo/b))
      // Solving for qYes: qYes = b * ln(p * exp(qNo/b) / (1 - p))
      const expNo = Decimal.exp(currentNoShares.div(b));
      const targetYesShares = b.times(
        Decimal.ln(
          clampedTarget.times(expNo).div(
            new Decimal(1).minus(clampedTarget)
          )
        )
      );
      return targetYesShares.minus(currentYesShares);
    } else {
      // Similar calculation for NO shares
      const expYes = Decimal.exp(currentYesShares.div(b));
      const targetNoShares = b.times(
        Decimal.ln(
          clampedTarget.times(expYes).div(
            new Decimal(1).minus(clampedTarget)
          )
        )
      );
      return targetNoShares.minus(currentNoShares);
    }
  }

  /**
   * Calculate market depth (liquidity at different price levels)
   */
  static calculateMarketDepth(
    currentYesShares: Decimal,
    currentNoShares: Decimal,
    liquidityParameter: Decimal = new Decimal(100),
    priceSteps: number = 20
  ): { price: number; yesDepth: number; noDepth: number }[] {
    const depth = [];
    const stepSize = new Decimal(1).div(priceSteps);
    
    for (let i = 1; i < priceSteps; i++) {
      const targetPrice = stepSize.times(i);
      
      const yesShares = this.calculateSharesForTargetPrice(
        currentYesShares,
        currentNoShares,
        targetPrice,
        'yes',
        liquidityParameter
      );
      
      const noShares = this.calculateSharesForTargetPrice(
        currentYesShares,
        currentNoShares,
        targetPrice,
        'no',
        liquidityParameter
      );
      
      depth.push({
        price: targetPrice.toNumber(),
        yesDepth: Math.abs(yesShares.toNumber()),
        noDepth: Math.abs(noShares.toNumber())
      });
    }
    
    return depth;
  }

  /**
   * Calculate slippage for a given trade size
   */
  static calculateSlippage(
    currentYesShares: Decimal,
    currentNoShares: Decimal,
    tradeSize: Decimal,
    outcome: 'yes' | 'no',
    liquidityParameter: Decimal = new Decimal(100)
  ): { slippage: Decimal; averagePrice: Decimal } {
    const currentPrice = this.calculatePrice(
      currentYesShares,
      currentNoShares,
      outcome,
      liquidityParameter
    );
    
    const { cost, newPrice } = this.calculateBuyCost(
      currentYesShares,
      currentNoShares,
      tradeSize,
      outcome,
      liquidityParameter
    );
    
    const averagePrice = cost.div(tradeSize);
    const slippage = averagePrice.minus(currentPrice).abs();
    
    return {
      slippage,
      averagePrice
    };
  }
}