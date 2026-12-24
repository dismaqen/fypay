import { Pool } from 'pg';
let pool;
export function db() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL belum diisi');
  if (!pool) pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
  return pool;
}
let ready;
export async function ensureSchema() {
  if (!ready) ready = (async () => {
    const q = db();
    await q.query(`CREATE TABLE IF NOT EXISTS users(id SERIAL PRIMARY KEY,email TEXT UNIQUE NOT NULL,name TEXT,password_hash TEXT,role TEXT DEFAULT 'clipper',verified BOOLEAN DEFAULT false,verify_code TEXT,verify_expires TIMESTAMPTZ,tiktok TEXT,youtube TEXT,instagram TEXT,payout_method TEXT,payout_account TEXT,balance BIGINT DEFAULT 0,created_at TIMESTAMPTZ DEFAULT now())`);
    await q.query(`CREATE TABLE IF NOT EXISTS campaigns(id SERIAL PRIMARY KEY,owner_id INT REFERENCES users(id),brand_name TEXT,title TEXT NOT NULL,brief TEXT,hashtags TEXT,material_url TEXT,platforms TEXT,rate_per_1000 BIGINT NOT NULL,budget BIGINT NOT NULL,spent BIGINT DEFAULT 0,min_views INT DEFAULT 1000,max_views INT DEFAULT 2000000,deadline DATE,status TEXT DEFAULT 'active',created_at TIMESTAMPTZ DEFAULT now())`);
    await q.query(`CREATE TABLE IF NOT EXISTS submissions(id SERIAL PRIMARY KEY,campaign_id INT REFERENCES campaigns(id),user_id INT REFERENCES users(id),clip_url TEXT NOT NULL,platform TEXT,views BIGINT DEFAULT 0,payout BIGINT DEFAULT 0,status TEXT DEFAULT 'pending',created_at TIMESTAMPTZ DEFAULT now())`);
    await q.query(`CREATE TABLE IF NOT EXISTS withdrawals(id SERIAL PRIMARY KEY,user_id INT REFERENCES users(id),amount BIGINT NOT NULL,method TEXT,account TEXT,status TEXT DEFAULT 'pending',created_at TIMESTAMPTZ DEFAULT now())`);
  })();
  return ready;
}
