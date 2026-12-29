// Мұғалім оқушыға жаңа құпиясөз береді (оқушы ұмытып қалғанда). Тексерулер handler.mjs-те.
// Құпия кілт (service role) тек осы серверде, браузерге шықпайды.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { resetPassword } from './handler.mjs';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type' };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return reply('ok');
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer /, '');
  const [status, body] = await resetPassword(admin, token, await req.json().catch(() => ({})));
  return reply(body, status);
});
