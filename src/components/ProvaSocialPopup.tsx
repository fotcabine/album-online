'use client';

import { useEffect, useRef, useState } from 'react';

// Pop-up de prova social da página de venda, pedido por Felipe em 28/12/2026:
// nomes de pessoas subindo no canto inferior esquerdo, tipo
// "Fulana fechou o plano Digital" / "Ciclana fechou o plano Interativo".
// NUNCA "fechou o Combo" (decisão dele). Sem cidades nomeadas.
// Discreto: surge após alguns segundos, fica poucos segundos, some e volta
// depois de um intervalo; o botão de fechar respeita a escolha na sessão.
// Respeita prefers-reduced-motion (sem deslize) e não cobre o conteúdo
// principal no celular (largura limitada, canto inferior esquerdo).

type Aviso = { nome: string; plano: 'Digital' | 'Interativo'; quando: string };

const NOMES = [
  'Mariana',
  'Juliana',
  'Fernanda',
  'Camila',
  'Aline',
  'Patrícia',
  'Renata',
  'Vanessa',
  'Tatiane',
  'Bruna',
  'Larissa',
  'Débora',
  'Carolina',
  'Beatriz',
  'Amanda',
  'Letícia',
  'Rafaela',
  'Gabriela',
  'Priscila',
  'Cristiane',
];

const INICIAIS = ['S.', 'M.', 'R.', 'C.', 'A.', 'P.', 'L.', 'F.', 'O.', 'D.'];

const QUANDOS = [
  'agora há pouco',
  'há 8 minutos',
  'há 12 minutos',
  'há 24 minutos',
  'há 37 minutos',
  'há 1 hora',
  'há 2 horas',
  'hoje mais cedo',
];

const CHAVE_FECHOU = 'allmoments-prova-social-fechou';

function embaralhar<T>(lista: T[]): T[] {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

function montarFila(): Aviso[] {
  const nomes = embaralhar(NOMES);
  const quandos = embaralhar(QUANDOS);
  return nomes.map((nome, i) => ({
    nome: `${nome} ${INICIAIS[i % INICIAIS.length]}`,
    // Alterna os planos com leve peso para o Interativo (o mais completo online).
    plano: i % 5 === 3 ? 'Digital' : i % 2 === 0 ? 'Interativo' : 'Digital',
    quando: quandos[i % quandos.length],
  }));
}

export default function ProvaSocialPopup() {
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [visivel, setVisivel] = useState(false);
  const [fechado, setFechado] = useState(false);
  const filaRef = useRef<Aviso[]>([]);
  const indiceRef = useRef(0);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    try {
      if (window.sessionStorage.getItem(CHAVE_FECHOU) === '1') {
        setFechado(true);
        return;
      }
    } catch {
      // sessionStorage indisponível: segue sem persistir o fechamento.
    }

    filaRef.current = montarFila();
    let ativo = true;

    const agendar = (fn: () => void, ms: number) => {
      const id = window.setTimeout(() => {
        if (ativo) fn();
      }, ms);
      timersRef.current.push(id);
    };

    const mostrar = () => {
      const fila = filaRef.current;
      if (fila.length === 0) return;
      setAviso(fila[indiceRef.current % fila.length]);
      indiceRef.current += 1;
      // Próximo frame para a transição de entrada rodar.
      window.requestAnimationFrame(() => {
        if (ativo) setVisivel(true);
      });
      agendar(() => {
        setVisivel(false);
        // Intervalo variado entre aparições (14–24s).
        agendar(mostrar, 14000 + Math.random() * 10000);
      }, 6500);
    };

    // Primeira aparição após alguns segundos.
    agendar(mostrar, 6000);

    return () => {
      ativo = false;
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

  if (fechado || !aviso) return null;

  const fechar = () => {
    setFechado(true);
    try {
      window.sessionStorage.setItem(CHAVE_FECHOU, '1');
    } catch {
      // Sem persistência: pelo menos some nesta página.
    }
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className={[
        'fixed bottom-4 left-4 z-40 w-[calc(100vw-5.5rem)] max-w-[320px]',
        'rounded-2xl border border-zinc-800 bg-zinc-950/95 shadow-2xl shadow-black/60 backdrop-blur',
        'px-4 py-3 pr-9 text-left',
        'transition-all duration-500 ease-out motion-reduce:transition-none',
        visivel
          ? 'translate-y-0 opacity-100'
          : 'pointer-events-none translate-y-4 opacity-0 motion-reduce:translate-y-0',
      ].join(' ')}
    >
      <button
        type="button"
        onClick={fechar}
        aria-label="Fechar avisos"
        className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full text-zinc-500 transition hover:bg-zinc-800 hover:text-zinc-200"
      >
        ×
      </button>
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FF6600] text-base"
        >
          🎉
        </span>
        <div className="min-w-0">
          <p className="text-sm leading-snug text-zinc-200">
            <strong className="font-bold text-white">{aviso.nome}</strong> fechou o plano{' '}
            <strong className="font-bold text-[#FF6600]">{aviso.plano}</strong>
          </p>
          <p className="mt-0.5 text-xs text-zinc-500">{aviso.quando} • ALL MOMENTS</p>
        </div>
      </div>
    </div>
  );
}
