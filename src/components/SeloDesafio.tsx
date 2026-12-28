'use client';

import React, { useId } from 'react';

// Selo de verdade (medalha/roseta dourada ondulada), pedido por Felipe em
// 28/12/2026 no lugar da faixa "🏆 Desafio cumprido" sobre a foto.
// Desenhado em SVG: borda ondulada, degradê dourado, anel tracejado interno
// e só o texto "Desafio cumprido" dentro da medalha (Felipe pediu para
// retirar o troféu e deixar o selo menor, no canto superior direito da foto,
// sem cobrir partes importantes — 28/12/2026). Depois ele pediu MENOR ainda
// (~20px no feed): o texto dentro não é importante, o selo em si já é o
// detalhe que marca que a foto era de um desafio cumprido. O texto vive no
// viewBox, então escala junto; title/aria-label mantêm a acessibilidade.
function caminhoRoseta(petalas = 24, raioExterno = 49, raioInterno = 43.5) {
  const pontos: string[] = [];
  const total = petalas * 2;
  for (let i = 0; i < total; i++) {
    const angulo = (i / total) * Math.PI * 2 - Math.PI / 2;
    const raio = i % 2 === 0 ? raioExterno : raioInterno;
    const x = 50 + raio * Math.cos(angulo);
    const y = 50 + raio * Math.sin(angulo);
    pontos.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(2)},${y.toFixed(2)}`);
  }
  return `${pontos.join(' ')} Z`;
}

export default function SeloDesafio({ className = 'h-5 w-5' }: { className?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const gradBorda = `selo-borda-${uid}`;
  const gradCentro = `selo-centro-${uid}`;

  return (
    <span
      role="img"
      aria-label="Desafio cumprido"
      title="Desafio cumprido"
      className={`inline-block shrink-0 drop-shadow-[0_2px_4px_rgba(0,0,0,0.55)] ${className}`}
    >
      <svg viewBox="0 0 100 100" className="block h-full w-full" aria-hidden="true">
        <defs>
          <linearGradient id={gradBorda} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#f6d365" />
            <stop offset="35%" stopColor="#d4a017" />
            <stop offset="55%" stopColor="#f9e29c" />
            <stop offset="80%" stopColor="#b8860b" />
            <stop offset="100%" stopColor="#e8c547" />
          </linearGradient>
          <radialGradient id={gradCentro} cx="50%" cy="38%" r="75%">
            <stop offset="0%" stopColor="#fff3c4" />
            <stop offset="55%" stopColor="#f3d27a" />
            <stop offset="100%" stopColor="#d9a821" />
          </radialGradient>
        </defs>
        <path d={caminhoRoseta()} fill={`url(#${gradBorda})`} stroke="#8a6108" strokeWidth="1" />
        <circle cx="50" cy="50" r="38.5" fill={`url(#${gradCentro})`} stroke="#8a6108" strokeWidth="1.2" />
        <circle
          cx="50"
          cy="50"
          r="34.5"
          fill="none"
          stroke="#8a6108"
          strokeWidth="1"
          strokeDasharray="2.5 2.5"
          opacity="0.8"
        />
        <text
          x="50"
          y="48"
          textAnchor="middle"
          fontSize="12.5"
          fontWeight="900"
          letterSpacing="0"
          fill="#5c3d02"
        >
          DESAFIO
        </text>
        <text
          x="50"
          y="62"
          textAnchor="middle"
          fontSize="12.5"
          fontWeight="900"
          letterSpacing="0"
          fill="#5c3d02"
        >
          CUMPRIDO
        </text>
      </svg>
    </span>
  );
}
