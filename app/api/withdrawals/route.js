import {db} from '@/lib/db'; import {currentUser,json} from '@/lib/auth';
export async function POST(req){const u=await currentUser();if(!u)return json({error:'Login dulu'},401);const b=await req.json();const amt=Number(b.amount||0);
if(amt<10000||amt>Number(u.balance))return json({error:'Minimal Rp10.000 dan tidak melebihi saldo'},400);
await db().query('UPDATE users SET balance=balance-$1 WHERE id=$2',[amt,u.id]);
const {rows}=await db().query('INSERT INTO withdrawals(user_id,amount,method,account) VALUES($1,$2,$3,$4) RETURNING *',[u.id,amt,b.method||u.payout_method,b.account||u.payout_account]);
return json({withdrawal:rows[0]});}
