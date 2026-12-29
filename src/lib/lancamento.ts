// Lançamento do ALL MOMENTS: 29/12/2026 às 18h30 (America/Sao_Paulo).
// Antes disso a vitrine fica fechada com contagem regressiva; depois abre
// automaticamente. Fica num módulo neutro porque é usado no servidor
// (page.tsx) e no cliente (ContagemRegressiva) — constante exportada de
// componente 'use client' não chega ao servidor.
export const LANCAMENTO_ISO = '2026-12-29T18:30:00-03:00';

// Efeito de lançamento (confetes + flash de câmera, pedido de Felipe em
// 29/12/2026): aparece só nas primeiras 24h da vitrine aberta e some
// sozinho depois, sem precisar republicar.
export const FIM_EFEITO_LANCAMENTO_ISO = '2026-12-30T18:30:00-03:00';

export function antesDoLancamento(): boolean {
  return Date.now() < new Date(LANCAMENTO_ISO).getTime();
}

export function dentroDaJanelaDoEfeito(agora: number = Date.now()): boolean {
  return (
    agora >= new Date(LANCAMENTO_ISO).getTime() &&
    agora < new Date(FIM_EFEITO_LANCAMENTO_ISO).getTime()
  );
}
