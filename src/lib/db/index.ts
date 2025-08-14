import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';

// Database connection configuration
const connectionConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME || 'prediction_market',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
  
  // Connection pool settings for production
  max: parseInt(process.env.DB_POOL_MAX || '20'), // Maximum number of clients
  min: parseInt(process.env.DB_POOL_MIN || '5'),  // Minimum number of clients
  idleTimeoutMillis: parseInt(process.env.DB_IDLE_TIMEOUT || '30000'),
  connectionTimeoutMillis: parseInt(process.env.DB_CONNECTION_TIMEOUT || '2000'),
  
  // Statement timeout to prevent long-running queries
  statement_timeout: parseInt(process.env.DB_STATEMENT_TIMEOUT || '30000'),
  
  // Enable query logging in development
  ...(process.env.NODE_ENV === 'development' && {
    log: console.log,
  }),
};

// Create connection pool
const pool = new Pool(connectionConfig);

// Handle pool errors
pool.on('error', (err) => {
  console.error('Unexpected database pool error:', err);
});

// Create Drizzle ORM instance with schema
export const db = drizzle(pool, { 
  schema,
  logger: process.env.NODE_ENV === 'development',
});

// Export the pool for direct access if needed
export { pool };

// Export schema for use in other files
export * from './schema';

// Helper function to test database connection
export async function testConnection(): Promise<boolean> {
  try {
    const client = await pool.connect();
    await client.query('SELECT 1');
    client.release();
    console.log('✅ Database connection successful');
    return true;
  } catch (error) {
    console.error('❌ Database connection failed:', error);
    return false;
  }
}

// Helper function to close all connections
export async function closeConnection(): Promise<void> {
  await pool.end();
  console.log('Database connections closed');
}

// Transaction helper with automatic rollback on error
export async function withTransaction<T>(
  callback: (tx: typeof db) => Promise<T>
): Promise<T> {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    const result = await callback(drizzle(client, { schema }));
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

// Helper for read replicas (if configured)
export function getReadDb() {
  if (process.env.DB_READ_HOST) {
    const readPool = new Pool({
      ...connectionConfig,
      host: process.env.DB_READ_HOST,
      port: parseInt(process.env.DB_READ_PORT || '5432'),
    });
    
    return drizzle(readPool, { 
      schema,
      logger: process.env.NODE_ENV === 'development',
    });
  }
  
  // Fallback to main database if no read replica configured
  return db;
}

// Export types for use in application
export type Database = typeof db;
export type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];