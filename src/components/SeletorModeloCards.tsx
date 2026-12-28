'use client';

import React, { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { MODELOS_CARDS, MODELOS_PASSO_A_PASSO, normalizarTipoPasso, passosDoCard, type ModeloCard, type TipoPassoCard } from '@/lib/cardsMesas';

interface Props {
  /** Identifica o evento para guardar a escolha neste aparelho. */
  chaveEvento: string;
  titulo: string;
  dataEvento?: string | null;
  fotoFundoUrl?: string | null;
  fotoPosicao?: { x: number; y: number } | null;
  qrUrl?: string;
  valor?: ModeloCard;
  onChange?: (modelo: ModeloCard) => void;
  compacto?: boolean;
}

export function lerModeloCard(chaveEvento: string): ModeloCard {
  if (typeof window === 'undefined') return 'claro-elegante';
  const salvo = window.localStorage.getItem(`allmoments-card-modelo-${chaveEvento}`);
  return MODELOS_CARDS.some((m) => m.id === salvo) ? (salvo as ModeloCard) : 'claro-elegante';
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
function Miniatura({ modelo, titulo, data, foto, fotoPosicao, qr }: {
  modelo: ModeloCard;
  titulo: string;
  data: string;
  foto?: string | null;
  fotoPosicao?: { x: number; y: number } | null;
  qr?: string;
}) {
  const qrImg = qr ? (
    <img src={qr} alt="" className="h-12 w-12 bg-white p-0.5" />
  ) : (
    <div className="flex h-12 w-12 items-center justify-center bg-white text-[8px] font-bold text-black">QR</div>
  );
  // Logos sem fundo: letras brancas no modelo escuro, letras pretas
  // nos modelos claros — sem caixa preta atrás (Felipe, 18:53).
  const logo = (
    <img src="/logo-fundo-preto.png" alt="" className="h-4 object-contain" />
  );
  const seloLogo = (
    <div className="mt-auto flex justify-center pb-1">
      <img src="/logo-fundo-branco.png" alt="" className="h-4 object-contain" />
    </div>
  );


  const TEMAS_MINI: Partial<Record<ModeloCard, { fundo: string; texto: string; destaque: string; serif?: boolean; decoracao: string }>> = {
    'casamento-romantico': { fundo: '#FDF6F4', texto: '#5C3A40', destaque: '#BE7882', serif: true, decoracao: '✿ ✿ ✿' },
    'quinze-anos-glam': { fundo: '#FDF4F3', texto: '#6E424E', destaque: '#BE846E', serif: true, decoracao: '✦ ✦ ✦' },
    'aniversario-divertido': { fundo: '#FDFaf2', texto: '#544634', destaque: '#C48A5C', serif: true, decoracao: '● ■ ● ■ ●' },
    'corporativo': { fundo: '#FBFAF6', texto: '#223048', destaque: '#7A6C4E', serif: true, decoracao: '─ ─ ─' },
    'formatura': { fundo: '#FCF9F1', texto: '#222C44', destaque: '#B08D57', serif: true, decoracao: '🎓' },
  };
  const tema = TEMAS_MINI[modelo];
  if (tema) {
    const frase = MODELOS_CARDS.find((m) => m.id === modelo)?.frase || '';
    return (
      <div className="flex h-full flex-col items-center px-2 pt-2 text-center" style={{ background: tema.fundo }}>
        <p className="text-[7px] leading-none" style={{ color: tema.destaque }}>{tema.decoracao}</p>
        <p className="mt-1 text-[5px] font-serif font-bold tracking-[0.2em]" style={{ color: tema.destaque }}>ALL MOMENTS</p>
        <p className={`line-clamp-2 text-[9px] font-bold leading-tight ${tema.serif ? 'font-serif' : ''}`} style={{ color: tema.texto }}>{titulo}</p>
        {data && <p className="text-[6px]" style={{ color: tema.destaque }}>{data}</p>}
        <p className="mt-0.5 font-serif text-[7px] italic" style={{ color: tema.destaque }}>{titulo.split(/\s*(?:&|e)\s*/i).slice(0,2).map(w=>w.charAt(0).toUpperCase()).join(' & ')}</p>
        <p className="mt-0.5 line-clamp-2 px-0.5 font-serif text-[6px] italic leading-tight" style={{ color: tema.texto }}>{frase}</p>
        <div className="mt-1 rounded bg-white p-0.5">{qrImg}</div>
        <p className="mt-0.5 text-[5px]" style={{ color: tema.destaque }}>Sem baixar app</p>
        {seloLogo}
      </div>
    );
  }

  if (modelo === 'claro-elegante') {
    return (
      <div className="flex h-full flex-col items-center bg-[#FAF7F0] px-2 pt-2 text-center">
        <div className="flex w-full flex-1 flex-col items-center border border-[#B08D57] px-1.5 pt-1.5">
          <p className="font-serif text-[8px] italic text-[#B08D57]">{titulo.split(/\s*(?:&|e)\s*/i).slice(0,2).map(w=>w.charAt(0).toUpperCase()).join(' & ')}</p>
          <p className="mt-1 text-[5px] font-bold tracking-[0.2em] text-[#B08D57]">ALL MOMENTS</p>
          <p className="line-clamp-2 font-serif text-[9px] font-bold leading-tight text-[#23201C]">{titulo}</p>
          {data && <p className="font-serif text-[6px] italic text-[#B08D57]">{data}</p>}
          <div className="mt-1 border border-[#B08D57] bg-white p-0.5">{qrImg}</div>
        </div>
        {seloLogo}
      </div>
    );
  }

  if (modelo === 'foto-cheia') {
    return (
      <div className="flex h-full flex-col items-center bg-[#FCF9F3] px-2 pt-2 text-center">
        <div className="flex w-full flex-1 flex-col items-center border border-[#B08D57] px-1.5 pt-1.5">
          {foto ? (
            <img src={foto} alt="" className="h-10 w-full border border-[#B08D57] object-cover" style={{ objectPosition: `${fotoPosicao?.x ?? 50}% ${fotoPosicao?.y ?? 30}%` }} />
          ) : (
            <div className="h-10 w-full border border-[#B08D57] bg-[#F3ECE0]" />
          )}
          <p className="mt-1 font-serif text-[5px] font-bold tracking-[0.2em] text-[#B08D57]">ALL MOMENTS</p>
          <p className="line-clamp-2 font-serif text-[9px] font-bold leading-tight text-[#3A342A]">{titulo}</p>
          {data && <p className="font-serif text-[6px] italic text-[#8A7452]">{data}</p>}
          <div className="mt-1 border border-[#B08D57] bg-white p-0.5">{qrImg}</div>
        </div>
        {seloLogo}
      </div>
    );
  }

  if (modelo === 'minimalista') {
    return (
      <div className="flex h-full flex-col bg-[#FDFBF6] px-2.5 pt-2.5 text-left">
        <p className="font-serif text-[5px] font-bold tracking-[0.18em] text-[#96805C]">ALL MOMENTS</p>
        <div className="mt-1 h-px w-4 bg-[#B08D57]" />
        <p className="mt-1 line-clamp-3 font-serif text-[11px] font-bold leading-tight text-[#342E26]">{titulo}</p>
        {data && <p className="text-[6px] text-zinc-500">{data}</p>}
        <div className="mt-1.5 flex justify-center">{qrImg}</div>
        {seloLogo}
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col items-center bg-black text-center">
      <div className="relative h-9 w-full overflow-hidden bg-zinc-900">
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
  fotoPosicao,
  qrUrl,
  valor,
  onChange,
  compacto,
}: Props) {
  const [interno, setInterno] = useState<ModeloCard>('claro-elegante');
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
                  fotoPosicao={fotoPosicao}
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
        Modelos de papelaria sem foto, QR em destaque — só o Foto em Moldura usa sua foto. A arte é criada pelo sistema com seus dados.
      </p>
    </div>
  );
}

export function lerTipoPasso(chaveEvento: string): TipoPassoCard {
  if (typeof window === 'undefined') return 'floral-rose';
  // Chaves antigas (tipo de evento/desafio) viram o modelo delicado próximo.
  const salvo = window.localStorage.getItem(`allmoments-passo-tipo-${chaveEvento}`)
    || window.localStorage.getItem(`allmoments-desafio-tipo-${chaveEvento}`);
  return normalizarTipoPasso(salvo);
}

const CORES_PASSO: Record<TipoPassoCard, { fundo: string; texto: string; destaque: string; decoracao: string }> = {
  'floral-rose': { fundo: '#FDF8F3', texto: '#5C3A40', destaque: '#B26E76', decoracao: '✿ ✿ ✿' },
  'floral-amarelo': { fundo: '#FDFAF0', texto: '#604A2A', destaque: '#BE9448', decoracao: '✿ ✿ ✿' },
  'folhagem-camera': { fundo: '#FCFBF6', texto: '#343E32', destaque: '#6A8A60', decoracao: '🌿 📷 🌿' },
  'escuro-elegante': { fundo: '#242224', texto: '#F6F0E8', destaque: '#C4A46E', decoracao: '— ✦ —' },
  'azul-simples': { fundo: '#2F4A73', texto: '#FFFFFF', destaque: '#A8C4E8', decoracao: '— ✦ —' },
  'claro-minimalista': { fundo: '#FDFBF6', texto: '#342E26', destaque: '#B08D57', decoracao: '─ ─ ─' },
};

// Card passo a passo (Felipe, 28/12/2026 às 16:34): sem desafios no
// impresso — só ensina acessar, colocar o nome, postar e, no
// Interativo/Combo, comentar e curtir. No Digital, ver o álbum.
export function SeletorPassoCards({ chaveEvento, titulo, qrUrl, valor, onChange, compacto, interativo = true }: {
  chaveEvento: string; titulo: string; qrUrl?: string;
  valor?: TipoPassoCard; onChange?: (t: TipoPassoCard) => void; compacto?: boolean;
  interativo?: boolean;
}) {
  const [interno, setInterno] = useState<TipoPassoCard>('floral-rose');
  const tipo = valor ?? interno;
  useEffect(() => { if (valor === undefined) setInterno(lerTipoPasso(chaveEvento)); }, [chaveEvento, valor]);
  const escolher = (t: TipoPassoCard) => {
    setInterno(t);
    try { window.localStorage.setItem(`allmoments-passo-tipo-${chaveEvento}`, t); } catch {}
    onChange?.(t);
  };
  return (
    <div>
      <p className="text-xs font-bold uppercase tracking-wide text-zinc-400">Card passo a passo das mesas</p>
      <div className="mt-2 grid grid-cols-3 gap-2">
        {MODELOS_PASSO_A_PASSO.map((m) => {
          const ativo = tipo === m.id; const c = CORES_PASSO[m.id];
          return (
            <button key={m.id} type="button" onClick={() => escolher(m.id)} aria-pressed={ativo}
              className={`overflow-hidden rounded-xl border-2 text-left transition cursor-pointer ${ativo ? 'border-[#FF6600]' : 'border-zinc-700 hover:border-zinc-500'}`}>
              <div className="flex aspect-[100/148.5] flex-col items-center px-1.5 pt-2 text-center" style={{ background: c.fundo }}>
                <p className="text-[6px]" style={{ color: c.destaque }}>{c.decoracao}</p>
                <p className="font-serif text-[8px] font-bold leading-tight" style={{ color: c.texto }}>{m.titulo}</p>
                <p className="mt-0.5 line-clamp-1 text-[6px] font-bold" style={{ color: c.texto }}>{titulo}</p>
                <ol className="mt-1 space-y-1 text-left">
                  {passosDoCard(interativo).map((passo, i) => (
                    <li key={passo.titulo} className="flex items-center gap-1 text-[5.5px] leading-tight" style={{ color: c.texto }}>
                      <span className="flex h-2.5 w-2.5 shrink-0 items-center justify-center rounded-full text-[5px] font-bold text-white" style={{ background: c.destaque }}>{i + 1}</span>
                      <span className="line-clamp-1 font-bold">{passo.titulo}</span>
                    </li>
                  ))}
                </ol>
                {qrUrl ? <img src={qrUrl} alt="" className="mt-1.5 h-9 w-9 bg-white p-0.5" /> :
                  <div className="mt-1.5 flex h-9 w-9 items-center justify-center bg-white text-[7px] font-bold text-black">QR</div>}
                <img
                  src={m.id === 'escuro-elegante' || m.id === 'azul-simples' ? '/logo-fundo-preto.png' : '/logo-fundo-branco.png'}
                  alt=""
                  className="mt-auto h-3.5 object-contain"
                />
              </div>
              <span className="flex items-start gap-1 bg-zinc-900 px-2 py-1.5">
                {ativo && <Check size={12} className="mt-0.5 shrink-0 text-[#FF6600]" />}
                <span className="block text-[11px] font-bold leading-tight text-white">{m.nome}</span>
              </span>
            </button>
          );
        })}
      </div>
      {!compacto && <p className="mt-1.5 text-[11px] text-zinc-500">Ensina o convidado: apontar a câmera, colocar o nome, enviar fotos{interativo ? ', comentar e curtir' : ' e ver o álbum'} — sem baixar app.</p>}
    </div>
  );
}
