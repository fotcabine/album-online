'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { saveAs } from 'file-saver';
import {
  CalendarDays,
  Check,
  Copy,
  Download,
  ImagePlus,
  Link2,
  Loader2,
  QrCode,
  Save,
  Sparkles,
} from 'lucide-react';
import { gerarCardsPassoAPassoPdf, gerarCardsMesasPdf, type ModeloCard, type TipoPassoCard } from '@/lib/cardsMesas';
import { temRecursosInterativos } from '@/lib/planos';
import SeletorModeloCards, { SeletorPassoCards, lerModeloCard, lerTipoPasso } from './SeletorModeloCards';
import { ehEventoTeste } from '@/lib/teste';
import MarcaTeste from './MarcaTeste';
import { LIMITE_MENSAGEM_ANFITRIA, MENSAGEM_ANFITRIA_PADRAO } from '@/lib/mensagemAnfitria';
import { posicaoCapaCss, posicaoCapaDe } from '@/lib/fotoCapa';

interface Props {
  event: any;
  slug: string;
  token: string;
  onUpdated: (event: any) => void;
}

export default function PersonalizarAlbum({ event, slug, token, onUpdated }: Props) {
  const [titulo, setTitulo] = useState(event?.title || '');
  const [dataEvento, setDataEvento] = useState(String(event?.event_date || '').slice(0, 10));
  const [mensagemAnfitria, setMensagemAnfitria] = useState(event?.host_message || '');
  const [foto, setFoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(event?.bg_image_url || null);
  // Ponto focal da capa (Felipe, 28/12/2026 às 18:53): arrastar a
  // foto ou usar os controles; vale para álbum, cards e capa do PDF.
  const [posCapa, setPosCapa] = useState(() => posicaoCapaDe(event));
  const arrastoRef = useRef<{ x: number; y: number; posX: number; posY: number; w: number; h: number } | null>(null);
  const [qr, setQr] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [gerandoCards, setGerandoCards] = useState(false);
  const [modeloCard, setModeloCard] = useState<ModeloCard>('claro-elegante');
  const [tipoPasso, setTipoPasso] = useState<TipoPassoCard>('floral-rose');
  const [frenteVerso, setFrenteVerso] = useState(false);
  const [gerandoPasso, setGerandoPasso] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [mensagem, setMensagem] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const albumUrl = useMemo(() => {
    if (typeof window === 'undefined') return `https://albumonline.fotcabine.com.br/e/${slug}`;
    return `${window.location.origin}/e/${slug}`;
  }, [slug]);

  useEffect(() => {
    setTitulo(event?.title || '');
    setDataEvento(String(event?.event_date || '').slice(0, 10));
    setMensagemAnfitria(event?.host_message || '');
    setPreview(event?.bg_image_url || null);
    setPosCapa(posicaoCapaDe(event));
  }, [event?.id, event?.title, event?.event_date, event?.bg_image_url, event?.host_message, event?.bg_position_x, event?.bg_position_y]);

  useEffect(() => { setModeloCard(lerModeloCard(slug)); setTipoPasso(lerTipoPasso(slug)); }, [slug]);

  // QR dos convidados abre o álbum já na tela de enviar fotos
  // (Felipe, 28/12/2026 às 16:34); o link copiável continua o do álbum.
  const albumUrlEnviar = `${albumUrl}?enviar=1`;
  const interativo = temRecursosInterativos(event);

  useEffect(() => {
    QRCode.toDataURL(albumUrlEnviar, {
      width: 640,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#000000', light: '#ffffff' },
    })
      .then(setQr)
      .catch(() => setQr(''));
  }, [albumUrlEnviar]);

  useEffect(() => {
    if (!foto) return;
    const url = URL.createObjectURL(foto);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [foto]);

  const salvar = async (e: React.FormEvent) => {
    e.preventDefault();
    setSalvando(true);
    setErro(null);
    setMensagem(null);
    try {
      const form = new FormData();
      form.set('slug', slug);
      form.set('token', token);
      form.set('titulo', titulo);
      form.set('dataEvento', dataEvento);
      form.set('mensagemAnfitria', mensagemAnfitria.trim());
      form.set('bgPositionX', String(posCapa.x));
      form.set('bgPositionY', String(posCapa.y));
      if (foto) form.set('fotoFundo', foto);

      const resposta = await fetch('/api/evento/personalizar', {
        method: 'POST',
        body: form,
      });
      const dados = await resposta.json().catch(() => ({}));
      if (!resposta.ok) throw new Error(dados.erro || 'Não foi possível salvar.');

      onUpdated({ ...event, ...dados.evento });
      setFoto(null);
      setMensagem(
        dados.mensagemSalva === false || dados.posicaoSalva === false
          ? 'Álbum personalizado! Mensagem/enquadramento entram assim que a atualização do banco for aplicada.'
          : 'Álbum personalizado! O enquadramento vale para o álbum, os cards e a capa do PDF.',
      );
    } catch (err: any) {
      setErro(err?.message || 'Não foi possível salvar a personalização.');
    } finally {
      setSalvando(false);
    }
  };

  const copiarLink = async () => {
    await navigator.clipboard.writeText(albumUrl);
    setCopiado(true);
    window.setTimeout(() => setCopiado(false), 2000);
  };

  const baixarQr = () => {
    if (!qr) return;
    const a = document.createElement('a');
    a.href = qr;
    a.download = `all-moments-${slug}-qrcode.png`;
    a.click();
  };

  const baixarCards = async () => {
    setGerandoCards(true);
    setErro(null);
    try {
      const blob = await gerarCardsMesasPdf({
        titulo: titulo || event?.title || 'Nosso evento',
        dataEvento,
        albumUrl: albumUrlEnviar,
        fotoFundoUrl: preview,
        fotoPosicao: posCapa,
        marcaDagua: ehEventoTeste(event),
        modelo: modeloCard,
        interativo,
      });
      saveAs(blob, `all-moments-${slug}-cards-das-mesas.pdf`);
      setMensagem(
        ehEventoTeste(event)
          ? 'Cards gerados com marca d’água do teste. No plano contratado, eles saem limpos.'
          : 'Cards das mesas gerados: 4 por folha A4, prontos para imprimir e cortar.',
      );
    } catch {
      setErro('Não foi possível gerar os cards agora. Tente novamente.');
    } finally {
      setGerandoCards(false);
    }
  };

  const baixarPassoAPasso = async () => {
    setGerandoPasso(true); setErro(null);
    try {
      const blob = await gerarCardsPassoAPassoPdf({
        titulo: titulo || event?.title || 'Nosso evento', dataEvento, albumUrl: albumUrlEnviar,
        fotoFundoUrl: preview, fotoPosicao: posCapa,
        marcaDagua: ehEventoTeste(event), modelo: modeloCard, tipoPasso, interativo,
        frenteVersoPassoAPasso: frenteVerso,
      });
      saveAs(blob, `all-moments-${slug}-cards-passo-a-passo.pdf`);
      setMensagem(frenteVerso
        ? 'PDF frente e verso gerado: página 1 card QR, página 2 passo a passo. Imprima duplex virando na borda longa.'
        : 'Cards passo a passo gerados: 4 por folha A4, prontos para imprimir e cortar.');
    } catch { setErro('Não foi possível gerar os cards passo a passo agora.'); }
    finally { setGerandoPasso(false); }
  };

  return (
    <section className="mt-8 overflow-hidden rounded-3xl border border-[#FF6600]/40 bg-zinc-900 text-left shadow-2xl">
      <div className="border-b border-zinc-800 bg-black/40 px-5 py-5 md:px-7">
        <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-[#FF6600]">
          <Sparkles size={15} /> Personalizar meu álbum
        </p>
        <h2 className="mt-2 text-xl font-bold text-white md:text-2xl">
          Deixe o álbum com a cara da sua festa
        </h2>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-zinc-400">
          A foto de fundo aparece no álbum dos convidados e também vira a capa do
          álbum de recados em PDF. Os cards das mesas são criados automaticamente
          pelo sistema a partir destas informações.
        </p>
      </div>

      <div className="grid gap-0 lg:grid-cols-[1.15fr_0.85fr]">
        <form onSubmit={salvar} className="space-y-5 px-5 py-6 md:px-7">
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-zinc-400">
              Título ou nomes do evento
            </label>
            <input
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              maxLength={80}
              required
              placeholder="Ex.: Ana & Pedro"
              className="w-full rounded-xl border border-zinc-700 bg-black px-4 py-3 text-sm text-white outline-none transition focus:border-[#FF6600]"
            />
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-zinc-400">
              <CalendarDays size={14} className="text-[#FF6600]" /> Data exibida no álbum
            </label>
            <input
              type="date"
              value={dataEvento}
              onChange={(e) => setDataEvento(e.target.value)}
              required
              className="w-full rounded-xl border border-zinc-700 bg-black px-4 py-3 text-sm text-white outline-none transition focus:border-[#FF6600] [color-scheme:dark]"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-zinc-400">
              Mensagem para os convidados
            </label>
            <textarea
              value={mensagemAnfitria}
              onChange={(e) => setMensagemAnfitria(e.target.value)}
              maxLength={LIMITE_MENSAGEM_ANFITRIA}
              rows={4}
              placeholder={MENSAGEM_ANFITRIA_PADRAO}
              className="w-full resize-none rounded-xl border border-zinc-700 bg-black px-4 py-3 text-sm leading-relaxed text-white outline-none transition focus:border-[#FF6600]"
            />
            <p className="mt-1.5 flex justify-between text-xs text-zinc-500">
              <span>Aparece na página do evento, acima das abas Enviar Fotos e Ver Galeria. Vazia, usamos um texto carinhoso padrão.</span>
              <span className="shrink-0 pl-3">{mensagemAnfitria.length}/{LIMITE_MENSAGEM_ANFITRIA}</span>
            </p>
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-zinc-400">
              <ImagePlus size={14} className="text-[#FF6600]" /> Foto de fundo e capa do PDF
            </label>
            <div className="relative overflow-hidden rounded-2xl border border-zinc-800 bg-black">
              {ehEventoTeste(event) && preview && <MarcaTeste />}
              {preview ? (
                <img
                  src={preview}
                  alt="Prévia da foto de fundo do álbum"
                  className="h-44 w-full object-cover"
                  style={{ objectPosition: posicaoCapaCss(posCapa) }}
                />
              ) : (
                <div className="flex h-36 items-center justify-center bg-gradient-to-br from-zinc-900 via-black to-[#FF6600]/30 px-6 text-center text-sm text-zinc-400">
                  Envie uma foto dos noivos, da debutante, do aniversariante ou da empresa.
                </div>
              )}
              <label className="flex cursor-pointer items-center justify-center gap-2 bg-zinc-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-zinc-800">
                <ImagePlus size={16} className="text-[#FF6600]" />
                {preview ? 'Trocar foto de fundo' : 'Enviar foto de fundo'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => setFoto(e.target.files?.[0] || null)}
                />
              </label>
            </div>
            <p className="mt-1.5 text-xs text-zinc-500">JPG, PNG ou WebP, até 8 MB.</p>
            {preview && (
              <div className="mt-4 rounded-2xl border border-zinc-800 bg-black/50 p-3">
                <p className="text-xs font-bold uppercase tracking-wide text-zinc-300">
                  Ajuste o enquadramento da capa
                </p>
                <p className="mt-1 text-xs leading-relaxed text-zinc-500">
                  Arraste a foto ou use os controles até os rostos ficarem bem
                  enquadrados. O mesmo ajuste vale para o álbum, os cards e a
                  capa do PDF — confira nas três prévias.
                </p>
                <div
                  className="relative mt-3 h-44 cursor-grab touch-none select-none overflow-hidden rounded-xl active:cursor-grabbing"
                  role="img"
                  aria-label="Arraste para ajustar o enquadramento da foto de capa"
                  onPointerDown={(e) => {
                    const r = (e.currentTarget as HTMLDivElement).getBoundingClientRect();
                    arrastoRef.current = { x: e.clientX, y: e.clientY, posX: posCapa.x, posY: posCapa.y, w: r.width, h: r.height };
                    (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
                  }}
                  onPointerMove={(e) => {
                    const a = arrastoRef.current;
                    if (!a) return;
                    // Arrastar a foto para a direita mostra mais da esquerda:
                    // o ponto focal anda no sentido contrário ao arrasto.
                    setPosCapa({
                      x: Math.min(100, Math.max(0, a.posX - ((e.clientX - a.x) / a.w) * 100)),
                      y: Math.min(100, Math.max(0, a.posY - ((e.clientY - a.y) / a.h) * 100)),
                    });
                  }}
                  onPointerUp={() => { arrastoRef.current = null; }}
                  onPointerCancel={() => { arrastoRef.current = null; }}
                >
                  <img
                    src={preview}
                    alt=""
                    draggable={false}
                    className="h-full w-full object-cover"
                    style={{ objectPosition: posicaoCapaCss(posCapa) }}
                  />
                  <span className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/70 px-3 py-1 text-[11px] font-semibold text-white">
                    ↔ Arraste para enquadrar
                  </span>
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <label className="text-xs text-zinc-400">
                    Horizontal: {Math.round(posCapa.x)}%
                    <input
                      type="range" min={0} max={100} step={1} value={posCapa.x}
                      onChange={(e) => setPosCapa((p) => ({ ...p, x: Number(e.target.value) }))}
                      className="mt-1 w-full accent-[#FF6600]"
                      aria-label="Enquadramento horizontal da capa"
                    />
                  </label>
                  <label className="text-xs text-zinc-400">
                    Vertical: {Math.round(posCapa.y)}%
                    <input
                      type="range" min={0} max={100} step={1} value={posCapa.y}
                      onChange={(e) => setPosCapa((p) => ({ ...p, y: Number(e.target.value) }))}
                      className="mt-1 w-full accent-[#FF6600]"
                      aria-label="Enquadramento vertical da capa"
                    />
                  </label>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  {[
                    { rotulo: 'Álbum', classe: 'aspect-[16/9]' },
                    { rotulo: 'Card', classe: 'aspect-[84/46]' },
                    { rotulo: 'Capa do PDF', classe: 'aspect-[210/297] max-h-28 mx-auto w-full' },
                  ].map((previa) => (
                    <figure key={previa.rotulo}>
                      <div className={`relative overflow-hidden rounded-lg border border-zinc-800 ${previa.classe}`}>{ehEventoTeste(event) && <MarcaTeste className="left-1 top-1 px-1.5 py-0.5 text-[8px]" />}
                        <img
                          src={preview}
                          alt=""
                          className="h-full w-full object-cover"
                          style={{ objectPosition: posicaoCapaCss(posCapa) }}
                        />
                      </div>
                      <figcaption className="mt-1 text-[11px] text-zinc-500">{previa.rotulo}</figcaption>
                    </figure>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setPosCapa({ x: 50, y: 30 })}
                  className="mt-3 text-xs font-semibold text-[#FF6600] hover:text-white"
                >
                  Voltar ao enquadramento padrão (centro-superior)
                </button>
              </div>
            )}
          </div>

          {erro && (
            <p className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-200">
              {erro}
            </p>
          )}
          {mensagem && (
            <p className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-200">
              {mensagem}
            </p>
          )}

          <button
            type="submit"
            disabled={salvando}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#FF6600] px-6 py-3.5 text-sm font-bold text-white transition hover:bg-[#E65C00] disabled:opacity-50 sm:w-auto"
          >
            {salvando ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
            {salvando ? 'Salvando...' : 'Salvar personalização'}
          </button>
        </form>

        <aside className="border-t border-zinc-800 bg-black/30 px-5 py-6 md:px-7 lg:border-l lg:border-t-0">
          <h3 className="inline-flex items-center gap-2 text-base font-bold text-white">
            <QrCode size={18} className="text-[#FF6600]" /> QR Code dos convidados
          </h3>
          <p className="mt-1 text-sm leading-relaxed text-zinc-400">
            Este QR Code abre o álbum já na tela de enviar fotos. Depois do primeiro envio, o convidado cai no álbum atualizado e usa o botão “Enviar novas fotos”.
          </p>

          {qr && (
            <img
              src={qr}
              alt="QR Code do álbum dos convidados"
              className="mx-auto mt-5 h-44 w-44 rounded-2xl bg-white p-2"
            />
          )}

          <div className="mt-4 flex items-center gap-2 rounded-xl border border-zinc-800 bg-black px-3 py-2.5">
            <Link2 size={15} className="shrink-0 text-[#FF6600]" />
            <span className="min-w-0 flex-1 truncate text-xs text-zinc-300">{albumUrl}</span>
            <button
              type="button"
              onClick={copiarLink}
              className="shrink-0 cursor-pointer text-zinc-300 transition hover:text-white"
              title="Copiar link do álbum"
            >
              {copiado ? <Check size={16} className="text-emerald-400" /> : <Copy size={16} />}
            </button>
          </div>

          <div className="mt-5">
            <SeletorModeloCards
              chaveEvento={slug}
              titulo={titulo || event?.title || 'Nosso evento'}
              dataEvento={dataEvento}
              fotoFundoUrl={preview}
              fotoPosicao={posCapa}
              qrUrl={qr}
              valor={modeloCard}
              onChange={setModeloCard}
            />
          </div>

          <div className="mt-5">
            <SeletorPassoCards chaveEvento={slug} titulo={titulo || event?.title || 'Nosso evento'} qrUrl={qr} valor={tipoPasso} onChange={setTipoPasso} interativo={interativo} />
            <label className="mt-3 flex cursor-pointer items-start gap-2 text-xs leading-relaxed text-zinc-300">
              <input type="checkbox" checked={frenteVerso} onChange={(e) => setFrenteVerso(e.target.checked)} className="mt-0.5 accent-[#FF6600]" />
              Frente QR / verso passo a passo no mesmo PDF (impressão duplex)
            </label>
          </div>

          <div className="mt-4 grid gap-2.5">
            <button
              type="button"
              onClick={baixarQr}
              disabled={!qr}
              className="inline-flex items-center justify-center gap-2 rounded-full border border-zinc-700 px-5 py-3 text-sm font-semibold text-white transition hover:border-[#FF6600] disabled:opacity-40"
            >
              <Download size={16} /> Baixar QR Code
            </button>
            <button
              type="button"
              onClick={baixarCards}
              disabled={gerandoCards}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-bold text-black transition hover:bg-zinc-200 disabled:opacity-50"
            >
              {gerandoCards ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <Download size={16} />
              )}
              {gerandoCards ? 'Criando cards...' : 'Baixar cards das mesas (PDF)'}
            </button>
            <button type="button" onClick={baixarPassoAPasso} disabled={gerandoPasso}
              className="inline-flex items-center justify-center gap-2 rounded-full border border-[#FF6600] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#FF6600]/10 disabled:opacity-50">
              {gerandoPasso ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
              {gerandoPasso ? 'Criando passo a passo...' : 'Baixar cards passo a passo (PDF)'}
            </button>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-zinc-500">
            PDF A4 com 4 cards 10x15 e marcas de corte. A arte usa sua foto, título,
            data e QR Code no modelo escolhido acima.
            {ehEventoTeste(event) ? ' No teste, os cards levam marca d’água discreta.' : ''}
          </p>
        </aside>
      </div>
    </section>
  );
}
