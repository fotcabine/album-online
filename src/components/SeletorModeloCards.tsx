'use client';

import React, { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { MODELOS_CARDS, type ModeloCard } from '@/lib/cardsMesas';

interface Props {
  /** Identifica o evento para guardar a escolha neste aparelho. */
  chaveEvento: string;
  titulo: string;
  dataEvento?: string | null;
  fotoFundoUrl?: string | null;
  qrUrl?: string;
  valor?: ModeloCard;
  onChange?: (modelo: ModeloCard) => void;
  compacto?: boolean;
}

export function lerModeloCard(chaveEvento: string): ModeloCard {
  if (typeof window === 'undefined') return 'preto-laranja';
  const salvo = window.localStorage.getItem(`allmoments-card-modelo-${chaveEvento}`);
  return MODELOS_CARDS.some((m) => m.id === salvo) ? (salvo as ModeloCard) : 'preto-laranja';
}

function dataCurta(dataEvento?: string | null): string {
  if (!dataEvento) return '';
  const m = String(dataEvento).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return String(dataEvento);
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

// Miniatura fiel ao modelo, montada com os dados atuais do evento.
function Miniatura({ modelo, titulo, data, foto, qr }: {
  modelo: ModeloCard;
  titulo: string;
  data: string;
  foto?: string | null;
  qr?: string;
}) {
  const qrImg = qr ? (
    <img src={qr} alt="" className="h-9 w-9 bg-white p-0.5" />
  ) : (
    <div className="flex h-9 w-9 items-center justify-center bg-white text-[8px] font-bold text-black">QR</div>
  );
  const logo = (
    <img src="/logo-fotcabine-transparente.png" alt="" className="h-4 object-contain" />
  );


  const TEMAS_MINI: Partial<Record<ModeloCard, { fundo: string; texto: string; destaque: string; serif?: boolean; decoracao: string }>> = {
    'casamento-romantico': { fundo: '#FDF6F4', texto: '#5C3A40', destaque: '#BE7882', serif: true, decoracao: '✿ ✿ ✿' },
    'quinze-anos-glam': { fundo: '#1A0C20', texto: '#FFF0F8', destaque: '#ECB45C', decoracao: '✦ ✦ ✦' },
    'aniversario-divertido': { fundo: '#FFFCF5', texto: '#23233C', destaque: '#FF6600', decoracao: '● ■ ● ■ ●' },
    'corporativo': { fundo: '#F8FAFC', texto: '#0F2340', destaque: '#1652A0', decoracao: '━━━' },
    'formatura': { fundo: '#0E0E12', texto: '#FAF4E2', destaque: '#C9A24B', serif: true, decoracao: '🎓' },
  };
  const tema = TEMAS_MINI[modelo];
  if (tema) {
    const frase = MODELOS_CARDS.find((m) => m.id === modelo)?.frase || '';
    return (
      <div className="flex h-full flex-col items-center px-2 pt-2 text-center" style={{ background: tema.fundo }}>
        <p className="text-[7px] leading-none" style={{ color: tema.destaque }}>{tema.decoracao}</p>
        <p className="mt-1 text-[5px] font-bold tracking-[0.2em]" style={{ color: tema.destaque }}>ALL MOMENTS</p>
        <p className={`line-clamp-2 text-[9px] font-bold leading-tight ${tema.serif ? 'font-serif' : ''}`} style={{ color: tema.texto }}>{titulo}</p>
        {data && <p className="text-[6px]" style={{ color: tema.destaque }}>{data}</p>}
        {foto && <img src={foto} alt="" className="mt-1 h-6 w-full object-cover" />}
        <p className="mt-1 line-clamp-2 px-0.5 text-[6px] font-bold leading-tight" style={{ color: tema.texto }}>{frase}</p>
        <div className="mt-1 rounded bg-white p-0.5">{qrImg}</div>
        <p className="mt-0.5 text-[5px]" style={{ color: tema.destaque }}>Sem baixar app</p>
        <div className="-mx-2 mt-auto flex w-[calc(100%+1rem)] justify-center bg-black py-0.5">{logo}</div>
      </div>
    );
  }

  if (modelo === 'claro-elegante') {
    return (
      <div className="flex h-full flex-col items-center bg-[#FAF7F0] px-2 pt-2 text-center">
        <div className="flex w-full flex-1 flex-col items-center border border-[#B08D57] px-1.5 pt-1.5">
          {foto && <img src={foto} alt="" className="h-7 w-full object-cover" />}
          <p className="mt-1 text-[5px] font-bold tracking-[0.2em] text-[#B08D57]">ALL MOMENTS</p>
          <p className="line-clamp-2 font-serif text-[9px] font-bold leading-tight text-[#23201C]">{titulo}</p>
          {data && <p className="font-serif text-[6px] italic text-[#B08D57]">{data}</p>}
          <div className="mt-1 border border-[#B08D57] bg-white p-0.5">{qrImg}</div>
        </div>
        <div className="-mx-2 mt-1 flex w-[calc(100%+1rem)] justify-center bg-black py-0.5">{logo}</div>
      </div>
    );
  }

  if (modelo === 'foto-cheia') {
    return (
      <div className="relative flex h-full flex-col items-center overflow-hidden bg-black px-2 pt-2 text-center">
        {foto && <img src={foto} alt="" className="absolute inset-0 h-full w-full object-cover" />}
        <div className="absolute inset-x-0 top-0 h-1/3 bg-black/50" />
        <div className="absolute inset-x-0 bottom-0 h-6 bg-black/50" />
        <p className="relative text-[5px] font-bold tracking-[0.2em] text-[#FF6600]">ALL MOMENTS</p>
        <p className="relative line-clamp-2 text-[9px] font-bold leading-tight text-white">{titulo}</p>
        {data && <p className="relative text-[6px] text-orange-200">{data}</p>}
        <div className="relative mt-2 rounded-md bg-white px-2 py-1.5">{qrImg}</div>
        <div className="relative mt-auto pb-1">{logo}</div>
      </div>
    );
  }

  if (modelo === 'minimalista') {
    return (
      <div className="flex h-full flex-col bg-white px-2.5 pt-2.5 text-left">
        <p className="text-[5px] font-bold tracking-[0.18em] text-zinc-500">ALL MOMENTS</p>
        <div className="mt-1 h-0.5 w-4 bg-[#FF6600]" />
        <p className="mt-1 line-clamp-3 text-[11px] font-bold leading-tight text-zinc-900">{titulo}</p>
        {data && <p className="text-[6px] text-zinc-500">{data}</p>}
        {foto && <img src={foto} alt="" className="mt-1.5 h-6 w-full object-cover" />}
        <div className="mt-1.5">{qrImg}</div>
        <div className="-mx-2.5 mt-auto flex w-[calc(100%+1.25rem)] justify-center bg-black py-0.5">{logo}</div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col items-center bg-black text-center">
      <div className="relative h-9 w-full overflow-hidden bg-zinc-900">
        {foto && <img src={foto} alt="" className="h-full w-full object-cover opacity-70" />}
        <div className="absolute inset-0 flex flex-col items-center justify-center px-1.5">
          <p className="text-[5px] font-bold tracking-[0.2em] text-[#FF6600]">ALL MOMENTS</p>
          <p className="line-clamp-1 text-[9px] font-bold leading-tight text-white">{titulo}</p>
          {data && <p className="text-[6px] text-orange-200">{data}</p>}
        </div>
      </div>
      <div className="h-0.5 w-full bg-[#FF6600]" />
      <p className="px-2 pt-1.5 text-[6px] font-bold leading-tight text-white">
        Aponte a câmera e entre na rede social da festa!
      </p>
      <div className="mt-1.5 rounded bg-white p-0.5">{qrImg}</div>
      <div className="mt-auto pb-1">{logo}</div>
    </div>
  );
}

export default function SeletorModeloCards({
  chaveEvento,
  titulo,
  dataEvento,
  fotoFundoUrl,
  qrUrl,
  valor,
  onChange,
  compacto,
}: Props) {
  const [interno, setInterno] = useState<ModeloCard>('preto-laranja');
  const modelo = valor ?? interno;

  useEffect(() => {
    if (valor === undefined) setInterno(lerModeloCard(chaveEvento));
  }, [chaveEvento, valor]);

  const escolher = (m: ModeloCard) => {
    setInterno(m);
    try {
      window.localStorage.setItem(`allmoments-card-modelo-${chaveEvento}`, m);
    } catch {
      // aparelho sem armazenamento: a escolha vale nesta tela
    }
    onChange?.(m);
  };

  return (
    <div>
      <p className="text-xs font-bold uppercase tracking-wide text-zinc-400">
        Modelo do card das mesas
      </p>
      <div className={`mt-2 grid ${compacto ? 'grid-cols-3 sm:grid-cols-5' : 'grid-cols-3 sm:grid-cols-5'} gap-2`}>
        {MODELOS_CARDS.map((m) => {
          const ativo = modelo === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => escolher(m.id)}
              aria-pressed={ativo}
              className={`overflow-hidden rounded-xl border-2 text-left transition cursor-pointer ${
                ativo ? 'border-[#FF6600]' : 'border-zinc-700 hover:border-zinc-500'
              }`}
            >
              <div className="aspect-[100/148.5]">
                <Miniatura
                  modelo={m.id}
                  titulo={titulo || 'Nosso evento'}
                  data={dataCurta(dataEvento)}
                  foto={fotoFundoUrl}
                  qr={qrUrl}
                />
              </div>
              <span className="flex items-start gap-1 bg-zinc-900 px-2 py-1.5">
                {ativo && <Check size={12} className="mt-0.5 shrink-0 text-[#FF6600]" />}
                <span>
                  <span className="block text-[11px] font-bold leading-tight text-white">{m.nome}</span>
                  {!compacto && (
                    <span className="block text-[10px] leading-tight text-zinc-500">{m.descricao}</span>
                  )}
                </span>
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-1.5 text-[11px] text-zinc-500">
        A arte é criada pelo sistema com seus dados — é só escolher o modelo.
      </p>
    </div>
  );
}
