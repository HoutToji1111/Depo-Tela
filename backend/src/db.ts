import dotenv from 'dotenv';
import { Pool, types } from 'pg';

dotenv.config();

types.setTypeParser(1082, (value: string) => value);

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

pool.on('error', (err) => {
  console.error('Postgres connection error:', err.message);
});

export default pool;
