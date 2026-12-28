// ALL MOMENTS — personalização pela contratante (demo e paga).
// A cliente edita título/nomes, data e foto de fundo do álbum usando
// o link exclusivo dela. A escrita passa por esta rota de servidor:
// valida o host_token, o prazo do teste e o arquivo antes de gravar.
// Nenhuma escrita pública ampla é aberta no banco/storage.
import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabaseAdmin';

const TAMANHO_MAXIMO = 8 * 1024 * 1024; // 8 MB

function tokenConfere(recebido: string, esperado: string): boolean {
  if (!recebido || !esperado) return false;
  let diff = recebido.length ^ esperado.length;
  const tamanho = Math.max(recebido.length, esperado.length);
  for (let i = 0; i < tamanho; i++) {
    diff |= (recebido.charCodeAt(i) || 0) ^ (esperado.charCodeAt(i) || 0);
  }
  return diff === 0;
}

function dataValida(valor: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const data = new Date(`${valor}T12:00:00Z`);
  if (isNaN(data.getTime())) return false;
  const ano = data.getUTCFullYear();
  return ano >= 2010 && ano <= 2035;
}

function detectarImagem(bytes: Uint8Array): { ext: string; mime: string } | null {
  const jpg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (jpg) return { ext: 'jpg', mime: 'image/jpeg' };

  const png =
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  if (png) return { ext: 'png', mime: 'image/png' };

  const riff = String.fromCharCode(...bytes.slice(0, 4));
  const webp = String.fromCharCode(...bytes.slice(8, 12));
  if (riff === 'RIFF' && webp === 'WEBP') return { ext: 'webp', mime: 'image/webp' };

  return null;
}

export async function POST(request: Request) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ erro: 'Dados inválidos.' }, { status: 400 });
  }

  const slug = String(form.get('slug') || '').trim().toLowerCase();
  const token = String(form.get('token') || '');
  const titulo = String(form.get('titulo') || '').trim().replace(/\s+/g, ' ');
  const dataEvento = String(form.get('dataEvento') || '').trim();
  // Mensagem da contratante para os convidados (Felipe, 28/12/2026
  // às 16:49). Vazia = página usa o texto padrão carinhoso do app.
  const mensagemAnfitria = String(form.get('mensagemAnfitria') || '').trim().slice(0, 500);
  const foto = form.get('fotoFundo');

  if (!/^[a-z0-9-]{3,80}$/.test(slug) || !token) {
    return NextResponse.json({ erro: 'Link da contratante inválido.' }, { status: 403 });
  }
  if (titulo.length < 2 || titulo.length > 80) {
    return NextResponse.json(
      { erro: 'Informe o título ou os nomes do evento (até 80 caracteres).' },
      { status: 400 },
    );
  }
  if (!dataValida(dataEvento)) {
    return NextResponse.json({ erro: 'Informe uma data válida para o evento.' }, { status: 400 });
  }

  const admin = supabaseAdmin();
  if (!admin) {
    return NextResponse.json(
      { erro: 'A personalização está sendo preparada. Chame a Fot Cabine no WhatsApp.' },
      { status: 503 },
    );
  }

  const { data: evento, error: erroBusca } = await admin
    .from('events')
    .select('id, slug, title, event_date, bg_image_url, host_token, is_demo, demo_expires_at')
    .eq('slug', slug)
    .maybeSingle();

  if (erroBusca || !evento || !tokenConfere(token, String(evento.host_token || ''))) {
    return NextResponse.json({ erro: 'Link da contratante inválido.' }, { status: 403 });
  }

  if (
    evento.is_demo &&
    evento.demo_expires_at &&
    new Date(evento.demo_expires_at).getTime() <= Date.now()
  ) {
    return NextResponse.json(
      { erro: 'Seu teste de 24 horas encerrou. Fale com a Fot Cabine para contratar o ALL MOMENTS.' },
      { status: 410 },
    );
  }

  let bgImageUrl = evento.bg_image_url || null;
  let caminhoNovo: string | null = null;

  if (foto instanceof File && foto.size > 0) {
    if (foto.size > TAMANHO_MAXIMO) {
      return NextResponse.json(
        { erro: 'A foto de fundo precisa ter no máximo 8 MB.' },
        { status: 400 },
      );
    }
    const bytes = new Uint8Array(await foto.arrayBuffer());
    const tipo = detectarImagem(bytes);
    if (!tipo) {
      return NextResponse.json(
        { erro: 'Envie uma foto JPG, PNG ou WebP para o fundo do álbum.' },
        { status: 400 },
      );
    }

    caminhoNovo = `fundos/${slug}/bg-${Date.now()}.${tipo.ext}`;
    const { error: erroUpload } = await admin.storage
      .from('photos')
      .upload(caminhoNovo, bytes, {
        contentType: tipo.mime,
        cacheControl: '3600',
        upsert: false,
      });
    if (erroUpload) {
      return NextResponse.json(
        { erro: 'Não foi possível enviar a foto de fundo agora. Tente novamente.' },
        { status: 500 },
      );
    }
    bgImageUrl = admin.storage.from('photos').getPublicUrl(caminhoNovo).data.publicUrl;
  }

  const base = {
    title: titulo,
    event_date: dataEvento,
    bg_image_url: bgImageUrl,
  };
  // host_message entra com a migration 20261228_all_moments_mensagem_anfitria.
  // Sem ela aplicada, a personalização segue salvando o resto e avisa
  // que a mensagem ainda não foi gravada (nada quebra).
  let { data: atualizado, error: erroUpdate }: { data: any; error: any } = await admin
    .from('events')
    .update({ ...base, host_message: mensagemAnfitria || null })
    .eq('id', evento.id)
    .select('id, slug, title, event_date, bg_image_url, host_message, plan, is_demo, demo_expires_at')
    .single();
  let mensagemSalva = !erroUpdate;
  if (erroUpdate) {
    const retry = await admin
      .from('events')
      .update(base)
      .eq('id', evento.id)
      .select('id, slug, title, event_date, bg_image_url, plan, is_demo, demo_expires_at')
      .single();
    atualizado = retry.data;
    erroUpdate = retry.error;
    mensagemSalva = false;
  }

  if (erroUpdate || !atualizado) {
    if (caminhoNovo) {
      await admin.storage.from('photos').remove([caminhoNovo]).catch(() => undefined);
    }
    return NextResponse.json(
      { erro: 'Não foi possível salvar a personalização agora. Tente novamente.' },
      { status: 500 },
    );
  }

  return NextResponse.json({ evento: atualizado, mensagemSalva });
}
