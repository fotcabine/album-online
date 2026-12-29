'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { LANCAMENTO_ISO } from '@/lib/lancamento';

// Tela de contagem regressiva da vitrine ALL MOMENTS (pedido de Felipe,
// 28/12/2026): o site de vendas fica "fechado" com teaser até o lançamento
// de 29/12/2026 às 18h30 (America/Sao_Paulo). Ao zerar, recarrega a página
// e a vitrine abre sozinha, sem precisar republicar.
// Só a vitrine usa este componente: albumonline, /e/[slug], contratante
// e painel ADM nunca são bloqueados.

function restante(alvo: number) {
  const diff = Math.max(0, alvo - Date.now());
  const totalSeg = Math.floor(diff / 1000);
  return {
    dias: Math.floor(totalSeg / 86400),
    horas: Math.floor((totalSeg % 86400) / 3600),
    minutos: Math.floor((totalSeg % 3600) / 60),
    segundos: totalSeg % 60,
    zerou: diff <= 0,
  };
}

const dois = (n: number) => String(n).padStart(2, '0');

export default function ContagemRegressiva() {
  const alvo = new Date(LANCAMENTO_ISO).getTime();
  const [tempo, setTempo] = useState(() => restante(alvo));
  const [tentativas, setTentativas] = useState(0);

  useEffect(() => {
    const abrir = () => {
      // Reload comum pode receber de novo o HTML da contagem guardado em
      // cache (navegador/CDN) — foi o que travou a abertura às 18h30 de
      // 29/12/2026. O parâmetro com a hora força buscar a página nova.
      // Limite de tentativas para nunca entrar em loop de recarregar.
      const chave = 'allmoments-abertura-tentativas';
      const feitas = Number(sessionStorage.getItem(chave) ?? '0');
      if (feitas >= 5) {
        setTentativas(feitas);
        return;
      }
      sessionStorage.setItem(chave, String(feitas + 1));
      window.location.replace(`/?abriu=${Date.now()}`);
    };
    if (restante(alvo).zerou) {
      abrir();
      return;
    }
    const timer = setInterval(() => {
      const atual = restante(alvo);
      setTempo(atual);
      if (atual.zerou) {
        clearInterval(timer);
        abrir();
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [alvo]);

  const blocos = [
    { valor: dois(tempo.dias), rotulo: tempo.dias === 1 ? 'dia' : 'dias' },
    { valor: dois(tempo.horas), rotulo: 'horas' },
    { valor: dois(tempo.minutos), rotulo: 'min' },
    { valor: dois(tempo.segundos), rotulo: 'seg' },
  ];

  return (
    <div className="min-h-screen bg-zinc-950 text-white selection:bg-[#FF6600] selection:text-black flex flex-col">
      <main className="flex-1 flex items-center justify-center px-6 py-14">
        <div className="w-full max-w-2xl text-center">
          <Image
            src="/logo-fundo-preto.png"
            alt="Fot Cabine — logo completa"
            width={320}
            height={225}
            className="mx-auto w-44 sm:w-56 h-auto object-contain"
            priority
          />
          <p className="mt-10 inline-block bg-[#FF6600] text-black text-xs font-black tracking-widest uppercase px-4 py-1.5 rounded-full">
            All Moments
          </p>
          <h1 className="mt-5 text-5xl sm:text-7xl font-black leading-none tracking-tight">
            VEM <span className="text-[#FF6600]">NOVIDADE</span> AÍ!
          </h1>
          <p className="mt-5 text-xl sm:text-2xl font-light text-zinc-200">
            Uma rede social na sua festa...
          </p>

          <div
            className="mt-10 grid grid-cols-4 gap-2 sm:gap-4 max-w-xl mx-auto"
            role="timer"
            aria-label="Contagem regressiva para o lançamento"
          >
            {blocos.map((bloco) => (
              <div
                key={bloco.rotulo}
                className="bg-zinc-900 border-2 border-[#FF6600]/60 rounded-2xl px-2 py-4 sm:py-6 shadow-2xl shadow-[#FF6600]/10"
              >
                <p className="text-4xl sm:text-6xl font-black tabular-nums leading-none">
                  {bloco.valor}
                </p>
                <p className="mt-2 text-[11px] sm:text-xs font-bold uppercase tracking-widest text-[#FF6600]">
                  {bloco.rotulo}
                </p>
              </div>
            ))}
          </div>

          {tempo.zerou && tentativas >= 5 && (
            <p className="mt-10">
              <a
                href={`/?abriu=${Date.now()}`}
                className="inline-block bg-[#FF6600] text-black font-black px-8 py-4 rounded-full text-lg"
              >
                Já abriu! Toque para entrar →
              </a>
            </p>
          )}

          <p className="mt-10 text-lg font-bold text-zinc-100">
            📸 Instagram:{' '}
            <a
              href="https://www.instagram.com/fotcabine/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Abrir o Instagram da Fot Cabine (@fotcabine) em nova aba"
              className="inline-block px-3 py-2 -mx-1 rounded-full text-[#FF6600] underline decoration-2 underline-offset-4 hover:bg-[#FF6600] hover:text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6600] focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950 transition-colors"
            >
              @fotcabine
            </a>{' '}
            — hoje, 29/12, às 18h30
          </p>
          <p className="mt-2 text-sm text-zinc-500">
            todos os momentos, reunidos para você.
          </p>
        </div>
      </main>
      <footer className="px-6 py-6 border-t border-zinc-900 bg-black text-center text-xs text-zinc-600">
        Fot Cabine © 2026 • Desde 2014 • Família Teixeira
      </footer>
    </div>
  );
}
