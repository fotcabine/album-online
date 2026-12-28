// Lista de leads do teste grátis — só para o painel ADM.
// A tabela demo_leads é fechada para anon (RLS sem políticas); quem lê
// é esta rota de servidor, depois de conferir a senha do painel
// (ALLMOMENTS_ADMIN_PIN) no servidor.
import { NextResponse } from 'next/server';
import { pinAdminValido, supabaseAdmin } from '@/lib/supabaseAdmin';


export async function GET(request: Request) {
  if (!process.env.ALLMOMENTS_ADMIN_PIN) {
    return NextResponse.json(
      { erro: 'Configure ALLMOMENTS_ADMIN_PIN no servidor para ver os leads.' },
      { status: 503 },
    );
  }
  if (!pinAdminValido(request.headers.get('x-admin-pin'))) {
    return NextResponse.json({ erro: 'Senha incorreta.' }, { status: 401 });
  }
  const admin = supabaseAdmin();
  if (!admin) {
    return NextResponse.json(
      { erro: 'Configure SUPABASE_SERVICE_ROLE_KEY no servidor para ver os leads.' },
      { status: 503 },
    );
  }

  const { data, error } = await admin
    .from('demo_leads')
    .select('id, nome, whatsapp, event_date, slug, created_at, expires_at')
    .order('created_at', { ascending: false })
    .limit(200);

  if (error) {
    return NextResponse.json(
      { erro: 'A tabela de leads ainda não existe. Aplique a migration do teste no Supabase.' },
      { status: 503 },
    );
  }
  return NextResponse.json({ leads: data || [] });
}
