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
    await q.query(`CREATE TABLE IF NOT EXISTS campaigns(id SERIAL PRIMARY KEY,owner_id INT REFERENCES users(id),brand_name TEXT,title TEXT NOT NULL,brief TEXT,hashtags TEXT,material_url TEXT,platforms TEXT,rate_per_1000 BIGINT NOT NULL,budget BIGINT NOT NULL,spent BIGINT DEFAULT 0,min_views INT DEFAULT 1000,max_views INT DEFAULT 2000000,deadline DATE,status TEXT DEFAULT 'pending_funding',created_at TIMESTAMPTZ DEFAULT now())`);
    await q.query(`CREATE TABLE IF NOT EXISTS submissions(id SERIAL PRIMARY KEY,campaign_id INT REFERENCES campaigns(id),user_id INT REFERENCES users(id),clip_url TEXT NOT NULL,platform TEXT,views BIGINT DEFAULT 0,payout BIGINT DEFAULT 0,status TEXT DEFAULT 'pending',created_at TIMESTAMPTZ DEFAULT now())`);
    await q.query(`CREATE TABLE IF NOT EXISTS withdrawals(id SERIAL PRIMARY KEY,user_id INT REFERENCES users(id),amount BIGINT NOT NULL,method TEXT,account TEXT,status TEXT DEFAULT 'pending',created_at TIMESTAMPTZ DEFAULT now())`);
    await q.query(`ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS platform_fee BIGINT DEFAULT 0`);
    await q.query(`ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS creator_budget BIGINT DEFAULT 0`);
    await q.query(`ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS funded_amount BIGINT DEFAULT 0`);
    await q.query(`ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS refunded_amount BIGINT DEFAULT 0`);
    await q.query(`ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS funding_note TEXT DEFAULT ''`);
    await q.query(`ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS cap_payout BIGINT DEFAULT 0`);
    await q.query(`ALTER TABLE submissions ADD COLUMN IF NOT EXISTS reviewed_by INT REFERENCES users(id)`);
    await q.query(`ALTER TABLE submissions ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ`);
    await q.query(`ALTER TABLE withdrawals ADD COLUMN IF NOT EXISTS kind TEXT DEFAULT 'creator'`);
    await q.query(`ALTER TABLE withdrawals ADD COLUMN IF NOT EXISTS campaign_id INT REFERENCES campaigns(id)`);
    await q.query(`ALTER TABLE withdrawals ADD COLUMN IF NOT EXISTS note TEXT DEFAULT ''`);
    await q.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS role_chosen BOOLEAN DEFAULT false`);
    await q.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS verify_attempts INT DEFAULT 0`);
    await q.query(`ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS status_reason TEXT DEFAULT ''`);
    await q.query(`ALTER TABLE submissions ADD COLUMN IF NOT EXISTS payment_status TEXT DEFAULT 'unpaid'`);
    await q.query(`ALTER TABLE submissions ADD COLUMN IF NOT EXISTS review_reason TEXT DEFAULT ''`);
    await q.query(`UPDATE submissions SET payment_status=CASE WHEN status='approved' AND payout>0 THEN 'credited' WHEN status='rejected' THEN 'not_paid' ELSE 'unpaid' END WHERE payment_status IS NULL OR payment_status='unpaid'`);
    await q.query(`UPDATE users SET role_chosen=true WHERE password_hash IS NOT NULL AND role_chosen=false`);
    await q.query(`CREATE TABLE IF NOT EXISTS payment_methods(id SERIAL PRIMARY KEY,kind TEXT NOT NULL DEFAULT 'bank',provider_name TEXT NOT NULL,account_number TEXT NOT NULL,account_name TEXT NOT NULL,instructions TEXT DEFAULT '',is_active BOOLEAN DEFAULT true,sort_order INT DEFAULT 0,created_at TIMESTAMPTZ DEFAULT now(),updated_at TIMESTAMPTZ DEFAULT now())`);
    await q.query(`CREATE TABLE IF NOT EXISTS deposits(id SERIAL PRIMARY KEY,user_id INT REFERENCES users(id),campaign_id INT REFERENCES campaigns(id),payment_method_id INT REFERENCES payment_methods(id),method_label TEXT DEFAULT '',account_number TEXT DEFAULT '',account_name TEXT DEFAULT '',amount BIGINT NOT NULL,unique_code INT NOT NULL,total_amount BIGINT NOT NULL,proof_url TEXT DEFAULT '',note TEXT DEFAULT '',status TEXT DEFAULT 'pending',review_note TEXT DEFAULT '',reviewed_by INT REFERENCES users(id),reviewed_at TIMESTAMPTZ,submitted_at TIMESTAMPTZ,created_at TIMESTAMPTZ DEFAULT now())`);
    await q.query(`CREATE INDEX IF NOT EXISTS deposits_user_idx ON deposits(user_id,id DESC)`);
    await q.query(`CREATE INDEX IF NOT EXISTS deposits_status_idx ON deposits(status,id DESC)`);
    await q.query(`CREATE UNIQUE INDEX IF NOT EXISTS submissions_campaign_clip_unique ON submissions(campaign_id, clip_url)`);
    await q.query(`UPDATE campaigns SET platform_fee=FLOOR(budget*0.10), creator_budget=budget-FLOOR(budget*0.10) WHERE creator_budget=0`);
  })().catch(e => { ready = null; throw e; });
  return ready;
}
export async function tx(fn) {
  await ensureSchema();
  const client = await db().connect();
  try { await client.query('BEGIN'); const out = await fn(client); await client.query('COMMIT'); return out; }
  catch (e) { await client.query('ROLLBACK'); throw e; }
  finally { client.release(); }
}
