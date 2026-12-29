'use client';

import { useEffect, useRef, useState } from 'react';
import { dentroDaJanelaDoEfeito } from '@/lib/lancamento';

// Efeito de lançamento da vitrine ALL MOMENTS (pedido de Felipe em
// 29/12/2026): flash de câmera rápido na abertura + papéis/confetes
// caindo nas cores da Fot Cabine (preto e laranja), como comemoração.
// Só aparece nas primeiras 24h após o lançamento (29/12 18h30 até
// 30/12 18h30, -03) e some sozinho depois, sem republicar.
// Discreto: dura poucos segundos, não bloqueia clique nem leitura
// (pointer-events none, exceto o botão de fechar), respeita
// prefers-reduced-motion e usa poucas peças no celular.

const CORES = ['#FF6600', '#ff8c42', '#ffb27a', '#ffffff', '#3f3f46'];
const DURACAO_MS = 4500;

type Papel = {
  x: number;
  y: number;
  largura: number;
  altura: number;
  velocidadeY: number;
  velocidadeX: number;
  giro: number;
  velocidadeGiro: number;
  cor: string;
  atraso: number;
};

export default function EfeitoLancamento({ forcar = false }: { forcar?: boolean }) {
  const [visivel, setVisivel] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!forcar && !dentroDaJanelaDoEfeito()) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    setVisivel(true);
    const timer = setTimeout(() => setVisivel(false), DURACAO_MS + 600);
    return () => clearTimeout(timer);
  }, [forcar]);

  useEffect(() => {
    if (!visivel) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const larguraTela = window.innerWidth;
    const alturaTela = window.innerHeight;
    canvas.width = larguraTela * dpr;
    canvas.height = alturaTela * dpr;
    ctx.scale(dpr, dpr);

    const quantidade = larguraTela < 640 ? 55 : 95;
    const papeis: Papel[] = Array.from({ length: quantidade }, (_, i) => ({
      x: Math.random() * larguraTela,
      y: -30 - Math.random() * alturaTela * 0.35,
      largura: 6 + Math.random() * 6,
      altura: 8 + Math.random() * 8,
      velocidadeY: 90 + Math.random() * 130,
      velocidadeX: -28 + Math.random() * 56,
      giro: Math.random() * Math.PI,
      velocidadeGiro: -2.4 + Math.random() * 4.8,
      cor: CORES[i % CORES.length],
      atraso: Math.random() * 700,
    }));

    let raf = 0;
    let ultimo = performance.now();
    const inicio = ultimo;

    const desenhar = (agora: number) => {
      const dt = Math.min((agora - ultimo) / 1000, 0.05);
      ultimo = agora;
      const decorrido = agora - inicio;
      ctx.clearRect(0, 0, larguraTela, alturaTela);

      for (const papel of papeis) {
        if (decorrido < papel.atraso) continue;
        papel.y += papel.velocidadeY * dt;
        papel.x += papel.velocidadeX * dt + Math.sin((decorrido + papel.atraso) / 320) * 0.6;
        papel.giro += papel.velocidadeGiro * dt;

        const restante = DURACAO_MS - decorrido;
        ctx.globalAlpha = restante < 900 ? Math.max(restante / 900, 0) : 0.92;
        ctx.save();
        ctx.translate(papel.x, papel.y);
        ctx.rotate(papel.giro);
        // Achata conforme gira, como papel caindo de verdade.
        ctx.scale(1, Math.abs(Math.cos(papel.giro)) * 0.85 + 0.15);
        ctx.fillStyle = papel.cor;
        ctx.fillRect(-papel.largura / 2, -papel.altura / 2, papel.largura, papel.altura);
        ctx.restore();
      }
      ctx.globalAlpha = 1;

      if (decorrido < DURACAO_MS) {
        raf = requestAnimationFrame(desenhar);
      }
    };
    raf = requestAnimationFrame(desenhar);
    return () => cancelAnimationFrame(raf);
  }, [visivel]);

  if (!visivel) return null;

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[70]">
      {/* Flash de câmera: clarão rápido na abertura, some em seguida. */}
      <div className="efeito-flash-lancamento absolute inset-0 bg-white" />
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
      <button
        type="button"
        aria-label="Fechar efeito de lançamento"
        onClick={() => setVisivel(false)}
        className="pointer-events-auto absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-black/70 text-lg font-bold text-white ring-1 ring-white/40 transition hover:bg-[#FF6600] hover:text-black"
      >
        ×
      </button>
      <style jsx>{`
        .efeito-flash-lancamento {
          opacity: 0;
          animation: flash-lancamento 0.9s ease-out 0.15s 1 both;
        }
        @keyframes flash-lancamento {
          0% {
            opacity: 0;
          }
          18% {
            opacity: 0.85;
          }
          45% {
            opacity: 0.25;
          }
          100% {
            opacity: 0;
          }
        }
      `}</style>
    </div>
  );
}
