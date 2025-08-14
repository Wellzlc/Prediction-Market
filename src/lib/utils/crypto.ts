import crypto from 'crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import speakeasy from 'speakeasy';
import QRCode from 'qrcode';

/**
 * Cryptographic utilities for security operations
 */
export class CryptoUtils {
  private static readonly ALGORITHM = 'aes-256-gcm';
  private static readonly IV_LENGTH = 16;
  private static readonly SALT_LENGTH = 32;
  private static readonly TAG_LENGTH = 16;
  private static readonly ITERATIONS = 100000;
  private static readonly KEY_LENGTH = 32;

  /**
   * Get encryption key from environment or generate one
   */
  private static getEncryptionKey(): Buffer {
    const key = process.env.ENCRYPTION_KEY;
    if (!key) {
      throw new Error('ENCRYPTION_KEY environment variable is not set');
    }
    
    // Ensure key is 32 bytes (256 bits)
    const keyBuffer = Buffer.from(key, 'hex');
    if (keyBuffer.length !== 32) {
      throw new Error('ENCRYPTION_KEY must be 32 bytes (64 hex characters)');
    }
    
    return keyBuffer;
  }

  /**
   * Encrypt sensitive data
   */
  static encrypt(text: string): string {
    const key = this.getEncryptionKey();
    const iv = crypto.randomBytes(this.IV_LENGTH);
    const cipher = crypto.createCipheriv(this.ALGORITHM, key, iv);
    
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    const authTag = cipher.getAuthTag();
    
    // Combine IV, auth tag, and encrypted data
    return iv.toString('hex') + ':' + authTag.toString('hex') + ':' + encrypted;
  }

  /**
   * Decrypt sensitive data
   */
  static decrypt(encryptedData: string): string {
    const key = this.getEncryptionKey();
    const parts = encryptedData.split(':');
    
    if (parts.length !== 3) {
      throw new Error('Invalid encrypted data format');
    }
    
    const iv = Buffer.from(parts[0], 'hex');
    const authTag = Buffer.from(parts[1], 'hex');
    const encrypted = parts[2];
    
    const decipher = crypto.createDecipheriv(this.ALGORITHM, key, iv);
    decipher.setAuthTag(authTag);
    
    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
  }

  /**
   * Hash password using bcrypt
   */
  static async hashPassword(password: string): Promise<string> {
    const saltRounds = parseInt(process.env.BCRYPT_ROUNDS || '12');
    return bcrypt.hash(password, saltRounds);
  }

  /**
   * Verify password against hash
   */
  static async verifyPassword(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }

  /**
   * Generate secure random token
   */
  static generateToken(length: number = 32): string {
    return crypto.randomBytes(length).toString('hex');
  }

  /**
   * Generate UUID v4
   */
  static generateUUID(): string {
    return crypto.randomUUID();
  }

  /**
   * Hash data using SHA-256
   */
  static hash(data: string): string {
    return crypto
      .createHash('sha256')
      .update(data)
      .digest('hex');
  }

  /**
   * Generate HMAC signature
   */
  static generateHMAC(data: string, secret: string): string {
    return crypto
      .createHmac('sha256', secret)
      .update(data)
      .digest('hex');
  }

  /**
   * Verify HMAC signature
   */
  static verifyHMAC(data: string, signature: string, secret: string): boolean {
    const expectedSignature = this.generateHMAC(data, secret);
    return crypto.timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(expectedSignature)
    );
  }

  /**
   * Derive key from password using PBKDF2
   */
  static async deriveKey(password: string, salt: string): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      crypto.pbkdf2(password, salt, this.ITERATIONS, this.KEY_LENGTH, 'sha256', (err, derivedKey) => {
        if (err) reject(err);
        else resolve(derivedKey);
      });
    });
  }

  /**
   * Generate salt
   */
  static generateSalt(): string {
    return crypto.randomBytes(this.SALT_LENGTH).toString('hex');
  }

  /**
   * Sanitize user input to prevent injection attacks
   */
  static sanitizeInput(input: string): string {
    // Remove null bytes
    let sanitized = input.replace(/\0/g, '');
    
    // Escape HTML entities
    sanitized = sanitized
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#x27;')
      .replace(/\//g, '&#x2F;');
    
    return sanitized;
  }

  /**
   * Generate secure filename
   */
  static generateSecureFilename(originalName: string): string {
    const ext = originalName.split('.').pop();
    const timestamp = Date.now();
    const random = crypto.randomBytes(8).toString('hex');
    return `${timestamp}_${random}.${ext}`;
  }

  /**
   * Calculate file checksum
   */
  static calculateChecksum(data: Buffer | string): string {
    const buffer = typeof data === 'string' ? Buffer.from(data) : data;
    return crypto
      .createHash('sha256')
      .update(buffer)
      .digest('hex');
  }
}

/**
 * JWT utilities
 */
export class JWTUtils {
  private static getSecret(): string {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      throw new Error('JWT_SECRET environment variable is not set');
    }
    return secret;
  }

  /**
   * Sign JWT token
   */
  static sign(
    payload: object,
    options?: jwt.SignOptions
  ): string {
    return jwt.sign(payload, this.getSecret(), {
      expiresIn: '1h',
      issuer: 'predictionmarket.com',
      audience: 'api.predictionmarket.com',
      ...options,
    });
  }

  /**
   * Verify JWT token
   */
  static verify(token: string): any {
    return jwt.verify(token, this.getSecret(), {
      issuer: 'predictionmarket.com',
      audience: 'api.predictionmarket.com',
    });
  }

  /**
   * Decode JWT token without verification
   */
  static decode(token: string): any {
    return jwt.decode(token);
  }

  /**
   * Generate refresh token
   */
  static generateRefreshToken(): string {
    return CryptoUtils.generateToken(64);
  }

  /**
   * Extract token from Authorization header
   */
  static extractFromHeader(authHeader?: string): string | null {
    if (!authHeader) return null;
    
    const parts = authHeader.split(' ');
    if (parts.length !== 2 || parts[0] !== 'Bearer') {
      return null;
    }
    
    return parts[1];
  }
}

/**
 * Two-Factor Authentication utilities
 */
export class TwoFactorAuth {
  /**
   * Generate 2FA secret
   */
  static generateSecret(email: string): speakeasy.GeneratedSecret {
    return speakeasy.generateSecret({
      name: `PredictionMarket (${email})`,
      issuer: 'PredictionMarket',
      length: 32,
    });
  }

  /**
   * Generate QR code for 2FA setup
   */
  static async generateQRCode(secret: speakeasy.GeneratedSecret): Promise<string> {
    if (!secret.otpauth_url) {
      throw new Error('No OTP auth URL in secret');
    }
    return QRCode.toDataURL(secret.otpauth_url);
  }

  /**
   * Verify TOTP token
   */
  static verifyToken(token: string, secret: string): boolean {
    return speakeasy.totp.verify({
      secret,
      encoding: 'base32',
      token,
      window: 2, // Allow 2 time steps before/after
    });
  }

  /**
   * Generate backup codes
   */
  static generateBackupCodes(count: number = 10): string[] {
    const codes: string[] = [];
    for (let i = 0; i < count; i++) {
      // Generate 8-character alphanumeric codes
      const code = crypto
        .randomBytes(6)
        .toString('base64')
        .replace(/[^a-zA-Z0-9]/g, '')
        .substring(0, 8)
        .toUpperCase();
      codes.push(code);
    }
    return codes;
  }

  /**
   * Hash backup code for storage
   */
  static hashBackupCode(code: string): string {
    return CryptoUtils.hash(code.toUpperCase());
  }
}

/**
 * API Key utilities
 */
export class APIKeyUtils {
  /**
   * Generate API key
   */
  static generateAPIKey(): { key: string; hash: string; lastFour: string } {
    const prefix = 'pk_live_';
    const random = crypto.randomBytes(32).toString('base64')
      .replace(/[^a-zA-Z0-9]/g, '')
      .substring(0, 32);
    
    const key = prefix + random;
    const hash = CryptoUtils.hash(key);
    const lastFour = key.slice(-4);
    
    return { key, hash, lastFour };
  }

  /**
   * Verify API key
   */
  static verifyAPIKey(key: string, hash: string): boolean {
    const keyHash = CryptoUtils.hash(key);
    return crypto.timingSafeEqual(
      Buffer.from(keyHash),
      Buffer.from(hash)
    );
  }

  /**
   * Generate webhook signature
   */
  static generateWebhookSignature(payload: string, secret: string): string {
    const timestamp = Math.floor(Date.now() / 1000);
    const signedPayload = `${timestamp}.${payload}`;
    const signature = CryptoUtils.generateHMAC(signedPayload, secret);
    return `t=${timestamp},v1=${signature}`;
  }

  /**
   * Verify webhook signature
   */
  static verifyWebhookSignature(
    payload: string,
    signature: string,
    secret: string,
    tolerance: number = 300 // 5 minutes
  ): boolean {
    const parts = signature.split(',');
    const timestamp = parseInt(parts[0].split('=')[1]);
    const receivedSignature = parts[1].split('=')[1];
    
    // Check timestamp tolerance
    const currentTime = Math.floor(Date.now() / 1000);
    if (currentTime - timestamp > tolerance) {
      return false;
    }
    
    // Verify signature
    const expectedSignature = CryptoUtils.generateHMAC(
      `${timestamp}.${payload}`,
      secret
    );
    
    return crypto.timingSafeEqual(
      Buffer.from(receivedSignature),
      Buffer.from(expectedSignature)
    );
  }
}

// Export convenience functions
export const encrypt = CryptoUtils.encrypt.bind(CryptoUtils);
export const decrypt = CryptoUtils.decrypt.bind(CryptoUtils);
export const hashPassword = CryptoUtils.hashPassword.bind(CryptoUtils);
export const verifyPassword = CryptoUtils.verifyPassword.bind(CryptoUtils);
export const generateToken = CryptoUtils.generateToken.bind(CryptoUtils);
export const signJWT = JWTUtils.sign.bind(JWTUtils);
export const verifyJWT = JWTUtils.verify.bind(JWTUtils);