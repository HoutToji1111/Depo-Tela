import '../config/env';
import { Pool, types } from 'pg';

types.setTypeParser(1082, (value: string) => value);

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

pool.on('error', (err) => {
  console.error('Postgres connection error:', err.message);
});

export default pool;
