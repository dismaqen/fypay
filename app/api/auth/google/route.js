export async function GET(){const id=process.env.GOOGLE_CLIENT_ID;const base=process.env.NEXT_PUBLIC_APP_URL||'http://localhost:3000';
if(!id)return Response.json({error:'Google login belum terhubung: isi GOOGLE_CLIENT_ID di Vercel'},{status:501});
const p=new URLSearchParams({client_id:id,redirect_uri:`${base}/api/auth/google/callback`,response_type:'code',scope:'openid email profile'});
return Response.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${p}`);}
