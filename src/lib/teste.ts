// ALL MOMENTS — teste grátis de 24 horas (pedido de Felipe, 28/12/2026).
// Limites do ambiente de teste: até 15 fotos, até 3 Desafios Surpresa,
// álbum de recados em PDF com marca d'água Fot Cabine e acesso por
// 24 horas após a criação. Eventos pagos não usam nada daqui.

export const TESTE_FOTO_LIMITE = 15;
export const TESTE_DESAFIO_LIMITE = 3;
export const TESTE_DURACAO_HORAS = 24;

export function ehEventoTeste(event: any): boolean {
  return event?.is_demo === true;
}

export function testeExpirado(event: any, agora = new Date()): boolean {
  if (!ehEventoTeste(event) || !event?.demo_expires_at) return false;
  const expira = new Date(event.demo_expires_at).getTime();
  return Number.isFinite(expira) && expira <= agora.getTime();
}

export function limiteFotosTeste(event: any): number {
  const limite = Number(event?.demo_photo_limit);
  return Number.isFinite(limite) && limite > 0 ? limite : TESTE_FOTO_LIMITE;
}

export function ehFotoReal(photo: any): boolean {
  return !(typeof photo?.image_url === 'string' && photo.image_url.includes('/mensagem-'));
}

export function fotosReais(photos: any[]): number {
  return (photos || []).filter(ehFotoReal).length;
}

export function fotosRestantesTeste(event: any, totalFotosReais: number): number {
  return Math.max(0, limiteFotosTeste(event) - totalFotosReais);
}

// Normaliza WhatsApp brasileiro para dígitos com DDI 55.
// Aceita (21) 99999-9999, 21999999999 ou 5521999999999.
export function normalizarWhatsapp(bruto: string): string | null {
  const digitos = String(bruto || '').replace(/\D/g, '');
  const comDdi = digitos.startsWith('55') ? digitos : `55${digitos}`;
  if (!/^55\d{10,11}$/.test(comDdi)) return null;
  const ddd = Number(comDdi.slice(2, 4));
  if (ddd < 11 || ddd > 99) return null;
  // Celular brasileiro atual: DDD + 9 + 8 dígitos.
  if (comDdi.length === 13 && comDdi[4] !== '9') return null;
  return comDdi;
}

export function formatarWhatsapp(digitos: string): string {
  const d = String(digitos || '').replace(/\D/g, '');
  if (d.length === 13) return `(${d.slice(2, 4)}) ${d.slice(4, 9)}-${d.slice(9)}`;
  if (d.length === 12) return `(${d.slice(2, 4)}) ${d.slice(4, 8)}-${d.slice(8)}`;
  return digitos;
}

// Data do evento informada no formulário: hoje até 5 anos à frente.
export function dataEventoValida(valor: string, agora = new Date()): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor || '')) return false;
  const data = new Date(`${valor}T12:00:00`);
  if (isNaN(data.getTime())) return false;
  const hoje = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate());
  const limite = new Date(hoje);
  limite.setFullYear(limite.getFullYear() + 5);
  return data >= hoje && data <= limite;
}

export function validarPedidoTeste(input: {
  nome?: unknown;
  whatsapp?: unknown;
  dataEvento?: unknown;
}): { ok: true; nome: string; whatsapp: string; dataEvento: string } | { ok: false; erro: string } {
  const nome = String(input.nome ?? '').trim().replace(/\s+/g, ' ');
  if (nome.length < 2 || nome.length > 80) {
    return { ok: false, erro: 'Informe seu nome para abrir o teste.' };
  }
  const whatsapp = normalizarWhatsapp(String(input.whatsapp ?? ''));
  if (!whatsapp) {
    return { ok: false, erro: 'Informe um WhatsApp válido com DDD, por exemplo (21) 99999-9999.' };
  }
  const dataEvento = String(input.dataEvento ?? '');
  if (!dataEventoValida(dataEvento)) {
    return { ok: false, erro: 'Informe a data do seu evento (hoje ou uma data futura).' };
  }
  return { ok: true, nome, whatsapp, dataEvento };
}

export function textoContatoTeste(lead: { nome: string; data_evento?: string | null }): string {
  const primeiroNome = (lead.nome || '').trim().split(/\s+/)[0] || '';
  const data = lead.data_evento
    ? new Date(`${lead.data_evento}T12:00:00`).toLocaleDateString('pt-BR')
    : '';
  return [
    `Olá, ${primeiroNome}! Aqui é da Fot Cabine. 🖤🧡`,
    '',
    `Vi que você abriu o teste grátis do ALL MOMENTS${data ? ` para o seu evento de ${data}` : ''}. Conseguiu testar o feed, os comentários, as curtidas e os Desafios Surpresa?`,
    '',
    'No evento de verdade, o álbum fica aberto para todos os convidados, sem o limite de fotos do teste e com o álbum de recados sem marca d\'água.',
    '',
    'Quer que eu te passe os planos e já deixe a sua data reservada?',
  ].join('\n');
}
