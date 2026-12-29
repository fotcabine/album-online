'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import { supabase } from '@/lib/supabase';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import { BookOpen, Download, Eye, EyeOff, Heart, Loader2, MessageCircle } from 'lucide-react';
import { gerarAlbumRecadosPdf } from '@/lib/albumRecados';
import { posicaoCapaDe } from '@/lib/fotoCapa';
import { temRecursosInterativos } from '@/lib/planos';
import TesteEncerrado from '@/components/TesteEncerrado';
import PersonalizarAlbum from '@/components/PersonalizarAlbum';
import { ehEventoTeste, testeExpirado } from '@/lib/teste';
import { urlExibicaoCapa, urlExibicaoFoto } from '@/lib/marcaTeste';
import MarcaTeste from '@/components/MarcaTeste';

const isMessageCard = (p: any) => typeof p.image_url === 'string' && p.image_url.includes('/mensagem-');

export default function HostClient({ slug, token }: { slug: string; token: string }) {
  const [event, setEvent] = useState<any>(null);
  const [photos, setPhotos] = useState<any[]>([]);
  const [comments, setComments] = useState<any[]>([]);
  const [likes, setLikes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [denied, setDenied] = useState(false);
  const [needsMigration, setNeedsMigration] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [filter, setFilter] = useState<'todas' | 'fotos' | 'mensagens'>('todas');

  useEffect(() => {
    async function load() {
      try {
        const { data: eventData } = await supabase.from('events').select('*').eq('slug', slug).maybeSingle();
        if (!eventData) { setDenied(true); return; }
        if (!('host_token' in eventData)) { setNeedsMigration(true); setEvent(eventData); return; }
        if (!eventData.host_token || eventData.host_token !== token) { setDenied(true); return; }
        setEvent(eventData);
        const interativo = temRecursosInterativos(eventData);
        const [photosRes, commentsRes, likesRes] = await Promise.all([
          supabase.from('photos').select('*').eq('event_id', eventData.id).order('created_at', { ascending: false }),
          interativo
            ? supabase.from('photo_comments').select('*').eq('event_id', eventData.id).order('created_at', { ascending: true })
            : Promise.resolve({ data: [], error: null }),
          interativo
            ? supabase.from('photo_likes').select('*').eq('event_id', eventData.id)
            : Promise.resolve({ data: [], error: null }),
        ]);
        setPhotos(photosRes.data || []);
        if (commentsRes.error || likesRes.error) setNeedsMigration(true);
        setComments(commentsRes.data || []);
        setLikes(likesRes.data || []);
      } finally { setLoading(false); }
    }
    load();
  }, [slug, token]);

  const togglePhotoHidden = async (photo: any) => {
    const { error } = await supabase.from('photos').update({ hidden: !photo.hidden }).eq('id', photo.id);
    if (error) { alert('Não foi possível ocultar. A migração do banco já foi aplicada?'); return; }
    setPhotos((prev) => prev.map((p) => p.id === photo.id ? { ...p, hidden: !p.hidden } : p));
  };

  const toggleCommentHidden = async (comment: any) => {
    const { error } = await supabase.from('photo_comments').update({ hidden: !comment.hidden }).eq('id', comment.id);
    if (error) { alert('Não foi possível ocultar o comentário.'); return; }
    setComments((prev) => prev.map((c) => c.id === comment.id ? { ...c, hidden: !c.hidden } : c));
  };

  const downloadAll = async () => {
    if (ehEventoTeste(event)) return; // teste: sem ZIP de fotos limpas
    if (!photos.length) return;
    setDownloading(true);
    try {
      const zip = new JSZip();
      await Promise.all(photos.map(async (photo, i) => {
        const blob = await (await fetch(photo.image_url)).blob();
        zip.file(`${isMessageCard(photo) ? 'mensagem' : 'foto'}-${i + 1}.jpg`, blob);
      }));
      // Comentários agrupados pela foto correspondente (mesma numeração
      // dos arquivos do ZIP), para a contratante saber de qual foto é cada um.
      if (comments.length) {
        const blocks: string[] = [];
        photos.forEach((photo, i) => {
          const own = comments.filter((c) => c.photo_id === photo.id);
          if (!own.length) return;
          const nome = `${isMessageCard(photo) ? 'mensagem' : 'foto'}-${i + 1}.jpg`;
          blocks.push(
            `${nome} (de ${photo.guest_name || 'Convidado'}):\n` +
            own.map((c) => `  ${c.guest_name}: ${c.comment}${c.hidden ? ' [oculto na galeria]' : ''}`).join('\n'),
          );
        });
        if (blocks.length) zip.file('comentarios.txt', blocks.join('\n\n'));
      }
      saveAs(await zip.generateAsync({ type: 'blob' }), `${event?.slug || 'all-moments'}-todas-as-fotos.zip`);
    } catch { alert('Erro ao baixar as fotos.'); }
    finally { setDownloading(false); }
  };

  // Álbum digital de recados: PDF com fotos + comentários como recados.
  // Fotos/comentários ocultos ficam fora (respeita a moderação dela).
  const downloadAlbumRecados = async () => {
    if (!photos.length) return;
    setDownloadingPdf(true);
    try {
      const blob = await gerarAlbumRecadosPdf({
        titulo: event?.title || 'Nosso evento',
        dataEvento: event?.event_date,
        photos: ehEventoTeste(event) ? photos.map((ph: any) => ({ ...ph, image_url: urlExibicaoFoto(event, slug, ph) })) : photos,
        comments,
        likes,
        logoUrl: '/logo-fundo-preto.png',
        capaUrl: urlExibicaoCapa(event, slug),
        capaPosicao: posicaoCapaDe(event),
        // No teste grátis, o álbum virtual sai com marca d'água Fot
        // Cabine em todas as páginas; evento pago sai limpo.
        marcaDagua: ehEventoTeste(event),
      });
      saveAs(blob, `${event?.slug || 'all-moments'}-album-de-recados.pdf`);
    } catch { alert('Erro ao gerar o álbum de recados.'); }
    finally { setDownloadingPdf(false); }
  };

  if (loading) return <div className="min-h-screen bg-zinc-950 text-white flex items-center justify-center"><Loader2 className="animate-spin text-[#FF6600]" size={36} /></div>;

  if (denied) return (
    <div className="min-h-screen bg-zinc-950 text-white flex flex-col items-center justify-center p-6 text-center">
      <h2 className="text-xl font-bold mb-2">Link da contratante inválido</h2>
      <p className="text-zinc-500 text-xs">Confira o link exclusivo enviado pela Fot Cabine.</p>
    </div>
  );

  if (testeExpirado(event)) return <TesteEncerrado />;

  const visible = photos.filter((p) => filter === 'todas' || (filter === 'mensagens' ? isMessageCard(p) : !isMessageCard(p)));
  const likeCount = (id: string) => likes.filter((l) => l.photo_id === id).length;

  return (
    <div className="min-h-screen bg-zinc-950 text-white">
      <header className="bg-black/90 border-b-4 border-[#FF6600] px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <Image src="/logo-fundo-preto.png" alt="FotCabine" width={140} height={45} className="h-9 w-auto object-contain" priority />
          <span className="text-xs text-[#FF6600] font-mono uppercase tracking-wider">Área da contratante</span>
        </div>
      </header>
      <main className="max-w-6xl mx-auto px-4 py-8">
        <h1 className="text-2xl md:text-4xl font-serif font-bold text-center">{event?.title}</h1>
        <p className="text-center text-sm text-zinc-400 mt-2">
          {photos.filter((p) => !isMessageCard(p)).length} fotos • {photos.filter(isMessageCard).length} mensagens{temRecursosInterativos(event) ? ` • ${comments.length} comentários • ${likes.length} curtidas` : ''}
        </p>
        {ehEventoTeste(event) && (
          <p className="mt-4 text-center text-xs font-bold text-[#FF6600] bg-[#FF6600]/10 border border-[#FF6600]/40 rounded-xl p-3">
            🧪 Teste grátis de 24 horas
            {event?.demo_expires_at
              ? ` • aberto até ${new Date(event.demo_expires_at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}`
              : ''}
            {' '}• álbum em PDF com marca d&apos;água Fot Cabine
          </p>
        )}
        {needsMigration && (
          <p className="mt-4 text-center text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-xl p-3">
            Curtidas, comentários e moderação aguardam a atualização do banco de dados pela Fot Cabine.
          </p>
        )}
        <PersonalizarAlbum
          event={event}
          slug={slug}
          token={token}
          onUpdated={(atualizado) => setEvent(atualizado)}
        />
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {/* No teste, nada de ZIP com fotos limpas: o download é o
              álbum virtual em PDF com marca d'água. */}
          {!ehEventoTeste(event) && (
          <button onClick={downloadAll} disabled={downloading || !photos.length} className="inline-flex items-center gap-2 bg-[#FF6600] hover:bg-[#E65C00] px-6 py-3 rounded-full font-semibold text-sm cursor-pointer disabled:opacity-40">
            <Download size={16} /> {downloading ? 'Baixando...' : `Baixar tudo (${photos.length})`}
          </button>
          )}
          {temRecursosInterativos(event) && (
          <button onClick={downloadAlbumRecados} disabled={downloadingPdf || !photos.length} className="inline-flex items-center gap-2 bg-white text-black hover:bg-zinc-200 px-6 py-3 rounded-full font-semibold text-sm cursor-pointer disabled:opacity-40">
            <BookOpen size={16} /> {downloadingPdf ? 'Gerando álbum...' : ehEventoTeste(event) ? 'Baixar álbum virtual (PDF com marca d\'água)' : 'Baixar álbum de recados (PDF)'}
          </button>
          )}
          {(['todas', 'fotos', 'mensagens'] as const).map((f) => (
            <button key={f} onClick={() => setFilter(f)} className={`px-5 py-3 rounded-full text-sm font-semibold cursor-pointer border ${filter === f ? 'bg-white text-black border-white' : 'bg-zinc-900 border-zinc-700'}`}>
              {f === 'todas' ? 'Tudo' : f === 'fotos' ? 'Fotos' : 'Mensagens'}
            </button>
          ))}
        </div>
        <section className="mt-8 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {visible.map((p) => (
            <article key={p.id} className={`bg-zinc-900 border rounded-2xl overflow-hidden ${p.hidden ? 'border-red-500/50 opacity-60' : 'border-zinc-800'}`}>
              <div className="relative">{ehEventoTeste(event) && <MarcaTeste />}<img src={urlExibicaoFoto(event, slug, p)} alt={isMessageCard(p) ? 'Mensagem de convidado' : 'Foto do evento'} className="aspect-square w-full object-cover" loading="lazy" draggable={!ehEventoTeste(event)} onContextMenu={ehEventoTeste(event) ? (e) => e.preventDefault() : undefined} /></div>
              <div className="p-3 space-y-2">
                <p className="text-xs text-zinc-400">{isMessageCard(p) ? '💬 Mensagem de ' : 'Foto de '}<strong className="text-white">{p.guest_name || 'Convidado'}</strong></p>
                {temRecursosInterativos(event) && (
                  <p className="text-xs text-zinc-400">
                    <span className="inline-flex items-center gap-1"><Heart size={12} className="text-[#FF6600]" /> {likeCount(p.id)} curtidas</span>
                    {likeCount(p.id) > 0 && (
                      <span className="block mt-0.5 text-zinc-500">
                        Curtido por {likes.filter((l) => l.photo_id === p.id).map((l) => (l.guest_name || '').trim() || 'Convidado').join(', ')}
                      </span>
                    )}
                  </p>
                )}
                {comments.filter((c) => c.photo_id === p.id).map((c) => (
                  <div key={c.id} className={`flex items-start justify-between gap-2 text-xs ${c.hidden ? 'opacity-50 line-through' : ''}`}>
                    <p><strong className="text-[#FF6600]">{c.guest_name}:</strong> {c.comment}</p>
                    <button onClick={() => toggleCommentHidden(c)} className="shrink-0 text-zinc-400 hover:text-white cursor-pointer" title={c.hidden ? 'Mostrar comentário' : 'Ocultar comentário'}>
                      {c.hidden ? <Eye size={14} /> : <EyeOff size={14} />}
                    </button>
                  </div>
                ))}
                <button onClick={() => togglePhotoHidden(p)} className="w-full inline-flex items-center justify-center gap-2 bg-zinc-800 hover:bg-zinc-700 rounded-xl py-2 text-xs font-semibold cursor-pointer">
                  {p.hidden ? <><Eye size={14} /> Mostrar na galeria</> : <><EyeOff size={14} /> Ocultar da galeria</>}
                </button>
              </div>
            </article>
          ))}
        </section>
        {visible.length === 0 && <p className="text-center text-zinc-500 mt-16 text-sm inline-flex items-center gap-2 w-full justify-center"><MessageCircle size={16} /> Nada por aqui ainda.</p>}
      </main>
      <footer className="py-5 text-xs text-zinc-500 border-t border-zinc-900 text-center">FotCabine • ALL MOMENTS — todos os momentos, reunidos para você</footer>
    </div>
  );
}
