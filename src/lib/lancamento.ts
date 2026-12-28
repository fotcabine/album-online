// Lançamento do ALL MOMENTS: 29/12/2026 às 18h30 (America/Sao_Paulo).
// Antes disso a vitrine fica fechada com contagem regressiva; depois abre
// automaticamente. Fica num módulo neutro porque é usado no servidor
// (page.tsx) e no cliente (ContagemRegressiva) — constante exportada de
// componente 'use client' não chega ao servidor.
export const LANCAMENTO_ISO = '2026-12-29T18:30:00-03:00';

export function antesDoLancamento(): boolean {
  return Date.now() < new Date(LANCAMENTO_ISO).getTime();
}
