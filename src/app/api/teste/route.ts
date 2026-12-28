// Criação do teste grátis de 24 horas do ALL MOMENTS.
// Rota de servidor: usa service role (nunca exposta no navegador),
// salva o lead (nome, WhatsApp, data do evento) em tabela fechada
// e cria o evento demo Interativo com limites de 15 fotos / 3 desafios.
import { NextResponse } from 'next/server';
import { randomBytes, randomInt } from 'crypto';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import {
  TESTE_DESAFIO_LIMITE,
  TESTE_DURACAO_HORAS,
  TESTE_FOTO_LIMITE,
  validarPedidoTeste,
} from '@/lib/teste';


// Anti-abuso básico por IP nesta instância (o limite forte é 1 teste
// ativo por WhatsApp, conferido no banco).
const tentativasPorIp = new Map<string, number[]>();

function ipDaRequisicao(request: Request): string {
  const encaminhado = request.headers.get('x-forwarded-for');
  return (encaminhado?.split(',')[0] || request.headers.get('x-real-ip') || 'desconhecido').trim();
}

function excessoDeTentativas(ip: string): boolean {
  const agora = Date.now();
  const recentes = (tentativasPorIp.get(ip) || []).filter((t) => agora - t < 60 * 60 * 1000);
  recentes.push(agora);
  tentativasPorIp.set(ip, recentes);
  return recentes.length > 5;
}

function slugAleatorio(): string {
  const chars = '23456789abcdefghjkmnpqrstuvwxyz';
  let slug = 'teste-';
  for (let i = 0; i < 10; i++) slug += chars[randomInt(chars.length)];
  return slug;
}

export async function POST(request: Request) {
  let corpo: any;
  try {
    corpo = await request.json();
  } catch {
    return NextResponse.json({ erro: 'Dados inválidos.' }, { status: 400 });
  }

  // Campo isca anti-robô: pessoa de verdade nunca preenche.
  if (corpo?.site) {
    return NextResponse.json({ erro: 'Não foi possível abrir o teste.' }, { status: 400 });
  }

  const validado = validarPedidoTeste({
    nome: corpo?.nome,
    whatsapp: corpo?.whatsapp,
    dataEvento: corpo?.dataEvento,
  });
  if (!validado.ok) {
    return NextResponse.json({ erro: validado.erro }, { status: 400 });
  }

  if (excessoDeTentativas(ipDaRequisicao(request))) {
    return NextResponse.json(
      { erro: 'Muitas tentativas seguidas. Aguarde um pouco ou chame a Fot Cabine no WhatsApp.' },
      { status: 429 },
    );
  }

  const admin = supabaseAdmin();
  if (!admin) {
    return NextResponse.json(
      { erro: 'O teste está sendo preparado. Chame a Fot Cabine no WhatsApp para testar agora.' },
      { status: 503 },
    );
  }

  const agora = new Date();
  const expiraEm = new Date(agora.getTime() + TESTE_DURACAO_HORAS * 60 * 60 * 1000);

  // Um teste ativo por WhatsApp: não devolve links de teste alheio.
  const { data: ativo, error: erroBusca } = await admin
    .from('demo_leads')
    .select('id')
    .eq('whatsapp', validado.whatsapp)
    .gt('expires_at', agora.toISOString())
    .limit(1)
    .maybeSingle();
  if (erroBusca) {
    return NextResponse.json(
      { erro: 'O teste está sendo preparado. Chame a Fot Cabine no WhatsApp para testar agora.' },
      { status: 503 },
    );
  }
  if (ativo) {
    return NextResponse.json(
      {
        erro:
          'Já existe um teste aberto para este WhatsApp nas últimas 24 horas. Use o link que você recebeu ou chame a Fot Cabine para a gente reenviar.',
      },
      { status: 409 },
    );
  }

  const primeiroNome = validado.nome.split(/\s+/)[0];
  const slug = slugAleatorio();
  const hostToken = randomBytes(24).toString('hex');

  const { data: evento, error: erroEvento } = await admin
    .from('events')
    .insert({
      title: `Teste ALL MOMENTS — ${primeiroNome}`,
      slug,
      event_date: validado.dataEvento,
      plan: 'interativo',
      host_token: hostToken,
      is_demo: true,
      demo_expires_at: expiraEm.toISOString(),
      demo_photo_limit: TESTE_FOTO_LIMITE,
      demo_challenge_limit: TESTE_DESAFIO_LIMITE,
      // Primeiro desafio do teste aparece cedo (janela curta do demo).
      challenge_next_photos: 3 + randomInt(3),
    })
    .select('id, slug')
    .single();

  if (erroEvento || !evento) {
    return NextResponse.json(
      { erro: 'Não foi possível abrir o teste agora. Tente de novo ou chame a Fot Cabine no WhatsApp.' },
      { status: 500 },
    );
  }

  const { error: erroLead } = await admin.from('demo_leads').insert({
    nome: validado.nome,
    whatsapp: validado.whatsapp,
    event_date: validado.dataEvento,
    event_id: evento.id,
    slug,
    expires_at: expiraEm.toISOString(),
  });

  if (erroLead) {
    // Sem lead salvo, não deixa evento de teste órfão aberto.
    await admin.from('events').delete().eq('id', evento.id);
    return NextResponse.json(
      { erro: 'Não foi possível abrir o teste agora. Tente de novo ou chame a Fot Cabine no WhatsApp.' },
      { status: 500 },
    );
  }

  return NextResponse.json({
    slug,
    caminhoConvidados: `/e/${slug}`,
    caminhoContratante: `/e/${slug}/anfitriao?token=${hostToken}`,
    expiraEm: expiraEm.toISOString(),
    limites: { fotos: TESTE_FOTO_LIMITE, desafios: TESTE_DESAFIO_LIMITE, horas: TESTE_DURACAO_HORAS },
  });
}
