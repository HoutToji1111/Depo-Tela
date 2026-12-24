import path from 'path';
import dotenv from 'dotenv';

// Import this first: other modules read process.env as soon as they load.
dotenv.config({ path: path.join(__dirname, '..', '..', '.env') });
