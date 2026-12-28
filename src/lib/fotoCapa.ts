// ALL MOMENTS — ponto focal da foto de capa/fundo do evento.
// Felipe (28/12/2026 às 18:53): a foto de capa ficava cortada em
// vários lugares. A contratante ajusta o enquadramento uma vez
// (arrastar/sliders na personalização) e o mesmo ponto focal vale
// para cabeçalho do álbum, fundo desfocado, cards e capa do PDF.
// Sem ajuste, o padrão é centro-superior (50% / 30%), que preserva
// rostos de pessoas em pé melhor que o centro geométrico.

export interface PosicaoFotoCapa {
  x: number; // 0–100 (esquerda → direita)
  y: number; // 0–100 (topo → base)
}

export const POSICAO_CAPA_PADRAO: PosicaoFotoCapa = { x: 50, y: 30 };

function clamp(valor: unknown, padrao: number): number {
  const n = typeof valor === 'number' ? valor : Number(valor);
  if (!Number.isFinite(n)) return padrao;
  return Math.min(100, Math.max(0, Math.round(n * 10) / 10));
}

/** Lê bg_position_x/y do evento (ou qualquer objeto) com padrão seguro. */
export function posicaoCapaDe(evento: any): PosicaoFotoCapa {
  return {
    x: clamp(evento?.bg_position_x, POSICAO_CAPA_PADRAO.x),
    y: clamp(evento?.bg_position_y, POSICAO_CAPA_PADRAO.y),
  };
}

export function normalizarPosicaoCapa(pos?: Partial<PosicaoFotoCapa> | null): PosicaoFotoCapa {
  return {
    x: clamp(pos?.x, POSICAO_CAPA_PADRAO.x),
    y: clamp(pos?.y, POSICAO_CAPA_PADRAO.y),
  };
}

/** object-position / background-position CSS. */
export function posicaoCapaCss(pos?: Partial<PosicaoFotoCapa> | null): string {
  const p = normalizarPosicaoCapa(pos);
  return `${p.x}% ${p.y}%`;
}

/**
 * Deslocamento para "cover" em PDF/canvas: dada a caixa destino e o
 * tamanho da imagem já escalada para cobrir, devolve o canto superior
 * esquerdo alinhando o ponto focal (mesma semântica do object-position).
 */
export function deslocamentoCover(
  caixaW: number,
  caixaH: number,
  imgW: number,
  imgH: number,
  pos?: Partial<PosicaoFotoCapa> | null,
): { dx: number; dy: number } {
  const p = normalizarPosicaoCapa(pos);
  return {
    dx: ((caixaW - imgW) * p.x) / 100,
    dy: ((caixaH - imgH) * p.y) / 100,
  };
}
