// Planos do ALL MOMENTS (tabela de Felipe, 28/12/2026).
// Evento sem coluna de plano (migration ainda não aplicada) ou com valor
// desconhecido é tratado como Interativo: ninguém perde recurso já vendido.
export type PlanoEvento = 'digital' | 'interativo' | 'combo';

export const PLANOS: { valor: PlanoEvento; rotulo: string }[] = [
  { valor: 'digital', rotulo: 'Digital — R$ 59' },
  { valor: 'interativo', rotulo: 'Interativo — R$ 79' },
  { valor: 'combo', rotulo: 'Combo com Equipamento Fot Cabine — R$ 89' },
];

export function planoDoEvento(event: any): PlanoEvento {
  const plano = event?.plan;
  return plano === 'digital' || plano === 'combo' ? plano : 'interativo';
}

// Comentários, curtidas, Desafios Surpresa e álbum de recados são do
// Interativo e do Combo. O Digital mantém galeria, envio e download ZIP.
export function temRecursosInterativos(event: any): boolean {
  return planoDoEvento(event) !== 'digital';
}

export function rotuloPlano(event: any): string {
  return PLANOS.find((p) => p.valor === planoDoEvento(event))?.rotulo ?? 'Interativo — R$ 79';
}
