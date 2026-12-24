import {cookies} from 'next/headers'; import {json} from '@/lib/auth';
export async function POST(){(await cookies()).delete('fypay_session');return json({ok:true});}
