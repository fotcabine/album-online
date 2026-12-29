// Foto do teste grátis COM marca d'água gravada no servidor
// (pedido de Felipe, 29/12/2026: marca em tudo no teste, para não
// gerarem testes e usarem as fotos limpas fora dele).
// Só serve evento demo dentro das 24h; evento pago nunca passa aqui.
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { ehEventoTeste, testeExpirado } from '@/lib/teste';

function svgMarca(largura: number, altura: number): Buffer {
  const fonte = Math.max(20, Math.round(largura / 11));
  const passoX = Math.round(largura / 1.6);
  const passoY = Math.round(altura / 3.2);
  let textos = '';
  for (let y = -passoY; y < altura + passoY; y += passoY) {
    for (let x = -passoX; x < largura + passoX; x += passoX) {
      textos += `<text x="${x}" y="${y}" font-family="Arial, Helvetica, sans-serif" font-size="${fonte}" font-weight="bold" fill="rgba(255,255,255,0.34)" stroke="rgba(0,0,0,0.35)" stroke-width="1" transform="rotate(-24 ${x} ${y})">FOT CABINE • TESTE</text>`;
    }
  }
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${largura}" height="${altura}">${textos}</svg>`,
  );
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const slug = (url.searchParams.get('slug') || '').trim().toLowerCase();
  const fotoId = (url.searchParams.get('foto') || '').trim();
  const capa = url.searchParams.get('capa') === '1';
  if (!slug || (!fotoId && !capa)) return new Response('Pedido inválido', { status: 400 });

  const admin = supabaseAdmin();
  if (!admin) return new Response('Indisponível', { status: 503 });

  const { data: event } = await admin
    .from('events')
    .select('id, slug, is_demo, demo_expires_at, bg_image_url')
    .eq('slug', slug)
    .maybeSingle();
  if (!event || !ehEventoTeste(event) || testeExpirado(event)) {
    return new Response('Não encontrado', { status: 404 });
  }

  let original: string | null = capa ? event.bg_image_url : null;
  if (!capa) {
    const { data: photo } = await admin
      .from('photos')
      .select('image_url, event_id')
      .eq('id', fotoId)
      .maybeSingle();
    if (!photo || photo.event_id !== event.id) {
      return new Response('Não encontrado', { status: 404 });
    }
    original = photo.image_url;
  }
  if (!original) return new Response('Não encontrado', { status: 404 });

  const resposta = await fetch(original);
  if (!resposta.ok) return new Response('Foto indisponível', { status: 502 });
  const entrada = Buffer.from(await resposta.arrayBuffer());

  try {
    const sharp = (await import('sharp')).default;
    const base = sharp(entrada).rotate().resize({
      width: 1200,
      height: 1200,
      fit: 'inside',
      withoutEnlargement: true,
    });
    const meta = await sharp(entrada).metadata();
    const escala = Math.min(1, 1200 / Math.max(meta.width || 1200, meta.height || 1200));
    const largura = Math.max(1, Math.round((meta.width || 1200) * escala));
    const altura = Math.max(1, Math.round((meta.height || 1200) * escala));
    const saida = await base
      .composite([{ input: svgMarca(largura, altura), top: 0, left: 0 }])
      .jpeg({ quality: 82 })
      .toBuffer();
    return new Response(new Uint8Array(saida), {
      headers: {
        'Content-Type': 'image/jpeg',
        'Cache-Control': 'private, max-age=300',
        'Content-Disposition': 'inline; filename="all-moments-teste.jpg"',
        'X-Robots-Tag': 'noindex',
      },
    });
  } catch {
    // Sem o processador de imagem, nunca devolve a foto limpa.
    return new Response('Foto indisponível', { status: 502 });
  }
}
