import {db,ensureSchema} from '@/lib/db'; import {currentUser,json} from '@/lib/auth';
async function guard(){const u=await currentUser();return u?.isAdmin?u:null}
export async function GET(){if(!await guard())return json({error:'Khusus owner'},403);await ensureSchema();
const [users,campaigns,subs,wds]=await Promise.all([db().query('SELECT id,email,name,role,verified,balance FROM users ORDER BY id DESC'),db().query('SELECT * FROM campaigns ORDER BY id DESC'),db().query('SELECT s.*,c.title,u.email FROM submissions s JOIN campaigns c ON c.id=s.campaign_id JOIN users u ON u.id=s.user_id ORDER BY s.id DESC'),db().query('SELECT w.*,u.email FROM withdrawals w JOIN users u ON u.id=w.user_id ORDER BY w.id DESC')]);
return json({users:users.rows,campaigns:campaigns.rows,submissions:subs.rows,withdrawals:wds.rows});}
export async function POST(req){if(!await guard())return json({error:'Khusus owner'},403);const b=await req.json();
if(b.action==='activateUser')await db().query('UPDATE users SET verified=true WHERE id=$1',[b.id]);
if(b.action==='review'){const {rows}=await db().query('SELECT s.*,c.rate_per_1000,c.budget,c.spent,c.max_views FROM submissions s JOIN campaigns c ON c.id=s.campaign_id WHERE s.id=$1',[b.id]);const s=rows[0];
const views=Math.min(Number(b.views||0),Number(s.max_views));const payout=b.status==='approved'?Math.min(Math.floor(views/1000)*Number(s.rate_per_1000),Number(s.budget)-Number(s.spent)):0;
await db().query('UPDATE submissions SET status=$1,views=$2,payout=$3 WHERE id=$4',[b.status,views,payout,b.id]);
if(payout>0){await db().query('UPDATE users SET balance=balance+$1 WHERE id=$2',[payout,s.user_id]);await db().query('UPDATE campaigns SET spent=spent+$1 WHERE id=$2',[payout,s.campaign_id]);}}
if(b.action==='withdrawal')await db().query('UPDATE withdrawals SET status=$1 WHERE id=$2',[b.status,b.id]);
if(b.action==='campaignStatus')await db().query('UPDATE campaigns SET status=$1 WHERE id=$2',[b.status,b.id]);
return json({ok:true});}
