// Marca d'água do teste grátis em TUDO (pedido de Felipe, 29/12/2026):
// no teste, a foto exibida vem do servidor já com a marca gravada
// (/api/foto-teste), para não circular foto limpa fora do teste.
// Evento pago nunca passa por aqui: continua 100% limpo.
import { ehEventoTeste } from './teste';

export function urlFotoComMarca(slug: string, photoId: string | number): string {
  return `/api/foto-teste?slug=${encodeURIComponent(slug)}&foto=${encodeURIComponent(String(photoId))}`;
}

export function urlCapaComMarca(slug: string): string {
  return `/api/foto-teste?slug=${encodeURIComponent(slug)}&capa=1`;
}

// URL de exibição da foto: no teste, versão com marca do servidor;
// no pago, a URL original limpa.
export function urlExibicaoFoto(event: any, slug: string, photo: any): string {
  if (ehEventoTeste(event) && photo?.id != null) return urlFotoComMarca(slug, photo.id);
  return photo?.image_url || '';
}

export function urlExibicaoCapa(event: any, slug: string): string | null {
  if (!event?.bg_image_url) return null;
  if (ehEventoTeste(event)) return urlCapaComMarca(slug);
  return event.bg_image_url;
}
