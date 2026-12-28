'use client';

import React, { useEffect, useState, useRef } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { candidatosDesafio } from '@/lib/desafios';
import { temRecursosInterativos } from '@/lib/planos';
import SeloDesafio from '@/components/SeloDesafio';
import {
  Heart,
  MessageCircle,
  Send,
  Camera,
  Loader2,
  X,
  ZoomIn,
  Play,
  Pause,
  ChevronLeft,
  ChevronRight,
  Maximize2
} from 'lucide-react';

export default function AlbumClient({ slug }: { slug: string }) {
  const currentSlug = slug;
  const router = useRouter();

  const [event, setEvent] = useState<any>(null);
  const [photos, setPhotos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activePhoto, setActivePhoto] = useState<any | null>(null);
  const [likes, setLikes] = useState<any[]>([]);
  const [comments, setComments] = useState<any[]>([]);
  const [socialAvailable, setSocialAvailable] = useState(true);
  const [guestName, setGuestName] = useState('');
  const [guestKey, setGuestKey] = useState('');
  const [commentText, setCommentText] = useState('');
  const [sendingComment, setSendingComment] = useState(false);
  // Desafios Surpresa 🎯 (estado no Supabase via RPC atômica)
  const [desafio, setDesafio] = useState<string | null>(null);
  const desafioTentadoRef = useRef(false);

  // Estados da Apresentação de Slides (Modo Telão)
  const [isSlideshow, setIsSlideshow] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const slideshowTimerRef = useRef<NodeJS.Timeout | null>(null);

  // 1. Carregamento inicial do evento e fotos
  useEffect(() => {
    async function loadData() {
      if (!currentSlug) return;
      try {
        const { data: eventData, error: eventErr } = await supabase
          .from('events')
          .select('*')
          .eq('slug', currentSlug)
          .maybeSingle();

        if (eventErr) console.error('Erro ao buscar evento:', eventErr);

        if (eventData) {
          setEvent(eventData);
          const { data: photosData } = await supabase
            .from('photos')
            .select('*')
            .eq('event_id', eventData.id)
            .order('created_at', { ascending: false });

          setPhotos((photosData || []).filter((ph: any) => !ph.hidden));
          const savedName = localStorage.getItem(`guest_name_${eventData.id}`) || '';
          setGuestName(savedName);
          let key = localStorage.getItem('allmoments_guest_key') || '';
          if (!key) { key = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('allmoments_guest_key', key); }
          setGuestKey(key);
          if (!temRecursosInterativos(eventData)) {
            // Plano Digital: sem comentários/curtidas (nem busca).
            setSocialAvailable(false);
          } else {
            const [likesRes, commentsRes] = await Promise.all([
              supabase.from('photo_likes').select('*').eq('event_id', eventData.id),
              supabase.from('photo_comments').select('*').eq('event_id', eventData.id).eq('hidden', false).order('created_at', { ascending: true }),
            ]);
            if (likesRes.error || commentsRes.error) { setSocialAvailable(false); }
            else { setLikes(likesRes.data || []); setComments(commentsRes.data || []); }
          }
        }
      } catch (err) {
        console.error('Erro na requisição inicial:', err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [currentSlug]);

  // 2. Escuta em Tempo Real nativa via WebSocket
  useEffect(() => {
    if (!event?.id) return;

    const channel = supabase
      .channel(`realtime-photos-${event.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'photos',
          filter: `event_id=eq.${event.id}`,
        },
        (payload) => {
          const newPhoto = payload.new as any;
          if (!newPhoto.hidden) setPhotos((prev) => [newPhoto, ...prev]);
        }
      )
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'photos', filter: `event_id=eq.${event.id}` }, (payload) => {
        const updated = payload.new as any;
        setPhotos((prev) => updated.hidden ? prev.filter((p) => p.id !== updated.id) : prev.map((p) => p.id === updated.id ? updated : p));
      })
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'photos',
        },
        (payload) => {
          const deletedPhoto = payload.old as any;
          setPhotos((prev) => prev.filter((p) => p.id !== deletedPhoto.id));
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [event?.id]);

  // Desafios Surpresa: surpresa aleatória (gatilhos internos no banco,
  // nunca exibidos). A reivindicação é atômica (RPC claim_desafio com lock
  // na linha do evento): vários aparelhos ao mesmo tempo, só um escolhido.
  // Tenta ao abrir, quando o feed muda e a cada 45s, porque gatilhos de
  // tempo/comportamento podem armar com a galeria aberta. Sem a migration
  // complementar aplicada, a RPC nova não existe e nada acontece (sem erro
  // para o convidado).
  useEffect(() => {
    if (!event?.id || loading || desafio || !temRecursosInterativos(event)) return;
    let cancelado = false;
    const tentar = async () => {
      if (desafioTentadoRef.current) return;
      desafioTentadoRef.current = true;
      try {
        const { data, error } = await supabase.rpc('claim_desafio', {
          p_event_id: event.id,
          p_candidates: candidatosDesafio(event.title || ''),
          p_guest_name: guestName.trim() || null,
          p_guest_key: guestKey || null,
        });
        if (!cancelado && !error && typeof data === 'string' && data) setDesafio(data);
      } catch { /* sem desafios neste álbum: feed segue normal */ }
      finally { desafioTentadoRef.current = false; }
    };
    tentar();
    const timer = setInterval(tentar, 45000);
    return () => { cancelado = true; clearInterval(timer); };
  }, [event?.id, event?.title, loading, desafio, guestName, guestKey, photos.length, likes.length, comments.length]);

  const aceitarDesafio = () => {
    if (!event || !desafio) return;
    try { sessionStorage.setItem(`desafio_pendente_${event.id}`, desafio); } catch { /* URL já carrega */ }
    router.push(`/e/${currentSlug}/upload?desafio=${encodeURIComponent(desafio)}`);
  };

  const recusarDesafio = async () => {
    const atual = desafio;
    setDesafio(null);
    if (!event || !atual) return;
    try {
      await supabase.rpc('release_desafio', { p_event_id: event.id, p_text: atual });
    } catch { /* pendente expira sozinho no banco */ }
  };

  // 3. Controle do Slideshow
  useEffect(() => {
    if (!isSlideshow || !isPlaying || photos.length === 0) {
      if (slideshowTimerRef.current) clearInterval(slideshowTimerRef.current);
      return;
    }

    slideshowTimerRef.current = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % photos.length);
    }, 4500);

    return () => {
      if (slideshowTimerRef.current) clearInterval(slideshowTimerRef.current);
    };
  }, [isSlideshow, isPlaying, photos.length]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isSlideshow) return;
      if (e.key === 'Escape') setIsSlideshow(false);
      if (e.key === 'ArrowRight') nextSlide();
      if (e.key === 'ArrowLeft') prevSlide();
      if (e.key === ' ') {
        e.preventDefault();
        setIsPlaying((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSlideshow, photos.length]);

  const nextSlide = () => {
    setCurrentIndex((prev) => (prev + 1) % photos.length);
  };

  const prevSlide = () => {
    setCurrentIndex((prev) => (prev - 1 + photos.length) % photos.length);
  };

  const startSlideshow = () => {
    if (photos.length === 0) return;
    setCurrentIndex(0);
    setIsPlaying(true);
    setIsSlideshow(true);
  };

  const likeCount = (photoId: string) => likes.filter((l) => l.photo_id === photoId).length;
  const commentCount = (photoId: string) => comments.filter((c) => c.photo_id === photoId).length;
  const myLike = (photoId: string) => likes.find((l) => l.photo_id === photoId && l.guest_key === guestKey);

  const toggleLike = async (photo: any) => {
    if (!socialAvailable || !event || !temRecursosInterativos(event)) return;
    const existing = myLike(photo.id);
    if (existing) {
      setLikes((prev) => prev.filter((l) => l.id !== existing.id));
      const { error } = await supabase.from('photo_likes').delete().eq('id', existing.id);
      if (error) setLikes((prev) => [...prev, existing]);
    } else {
      const { data, error } = await supabase.from('photo_likes')
        .insert({ photo_id: photo.id, event_id: event.id, guest_name: guestName.trim() || 'Convidado', guest_key: guestKey })
        .select().single();
      if (!error && data) setLikes((prev) => [...prev, data]);
    }
  };

  const sendComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePhoto || !commentText.trim() || !guestName.trim() || !event || !temRecursosInterativos(event)) return;
    setSendingComment(true);
    localStorage.setItem(`guest_name_${event.id}`, guestName.trim());
    const { data, error } = await supabase.from('photo_comments')
      .insert({ photo_id: activePhoto.id, event_id: event.id, guest_name: guestName.trim(), comment: commentText.trim().slice(0, 300) })
      .select().single();
    if (!error && data) { setComments((prev) => [...prev, data]); setCommentText(''); }
    else alert('Não foi possível comentar agora. Tente de novo.');
    setSendingComment(false);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 text-white flex items-center justify-center">
        <Loader2 className="animate-spin text-[#FF6600]" size={36} />
      </div>
    );
  }

  if (!event) {
    return (
      <div className="min-h-screen bg-zinc-950 text-white flex flex-col items-center justify-center p-6 text-center">
        <Image
          src="/logo-fundo-preto.png"
          alt="FotCabine"
          width={160}
          height={50}
          className="h-10 w-auto object-contain mb-4"
        />
        <h2 className="text-xl font-bold text-white mb-2">Álbum não encontrado</h2>
        <p className="text-zinc-500 text-xs">Verifique o link enviado pelo anfitrião.</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-white relative overflow-x-hidden flex flex-col justify-between">
      {event.bg_image_url && (
        <div
          className="fixed inset-0 bg-cover bg-center bg-no-repeat pointer-events-none opacity-20 filter saturate-50 contrast-125 z-0"
          style={{ backgroundImage: `url('${event.bg_image_url}')` }}
        />
      )}

      <div className="fixed inset-0 bg-gradient-to-b from-black/85 via-black/65 to-black/95 pointer-events-none z-0" />

      <div className="relative z-10 flex flex-col min-h-screen justify-between">
        <header className="bg-black/90 border-b-4 border-[#FF6600] px-6 py-4 backdrop-blur-md">
          <div className="max-w-6xl mx-auto flex items-center justify-between">
            <Image
              src="/logo-fundo-preto.png"
              alt="FotCabine"
              width={140}
              height={45}
              className="h-9 w-auto object-contain"
              priority
            />
            <div className="flex items-center gap-2">
              <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-xs text-zinc-400 font-mono">Ao Vivo</span>
            </div>
          </div>
        </header>

        <section className="text-center py-8 px-4 flex flex-col items-center">
          <h1 className="text-2xl md:text-4xl font-serif font-bold tracking-wide drop-shadow text-white">
            {event.title}
          </h1>
          <p className="mt-1 text-xs md:text-sm text-[#FF6600] font-medium tracking-wide">
            {new Date(event.event_date + 'T00:00:00').toLocaleDateString('pt-BR', { dateStyle: 'long' })}
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={startSlideshow}
              disabled={photos.length === 0}
              className="inline-flex items-center gap-2 bg-zinc-900 hover:bg-zinc-800 text-white border border-[#FF6600]/40 px-6 py-3 rounded-full transition disabled:opacity-40 shadow-lg font-semibold text-xs md:text-sm tracking-wide cursor-pointer hover:border-[#FF6600]"
            >
              <Maximize2 size={16} className="text-[#FF6600]" />
              Apresentação no Telão
            </button>

            <a
              href={`/e/${currentSlug}/upload`}
              className="inline-flex items-center gap-2 bg-[#FF6600] hover:bg-[#E65C00] text-white px-6 py-3 rounded-full transition shadow-lg shadow-[#FF6600]/25 font-semibold text-xs md:text-sm tracking-wide"
            >
              <Camera size={16} />
              Enviar fotos
            </a>
          </div>
        </section>

        <section className="max-w-5xl mx-auto w-full px-4 py-4 flex-1">
          {photos.length === 0 ? (
            <p className="text-center text-zinc-400 mt-16 font-light text-sm">
              Nenhuma foto enviada até o momento. As novas fotos aparecerão aqui instantaneamente.
            </p>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2.5 sm:gap-3.5">
              {photos.map((p) => (
                <div
                  key={p.id}
                  onClick={() => setActivePhoto(p)}
                  className="group relative aspect-square overflow-hidden rounded-lg bg-zinc-900 border border-zinc-800 shadow cursor-pointer hover:border-[#FF6600] transition"
                >
                  <img
                    src={p.image_url}
                    alt="Foto do evento"
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center">
                    <ZoomIn size={18} className="text-white" />
                  </div>
                  {temRecursosInterativos(event) && p.challenge_done && (
                    <SeloDesafio className="absolute top-1 right-1 h-5 w-5 rotate-12 sm:h-[22px] sm:w-[22px]" />
                  )}
                  {socialAvailable && (likeCount(p.id) > 0 || commentCount(p.id) > 0) && (
                    <div className="absolute bottom-1.5 left-1.5 flex items-center gap-2 bg-black/70 rounded-full px-2 py-0.5 text-[10px] text-white">
                      <span className="inline-flex items-center gap-0.5"><Heart size={11} className="text-[#FF6600]" />{likeCount(p.id)}</span>
                      <span className="inline-flex items-center gap-0.5"><MessageCircle size={11} />{commentCount(p.id)}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        <footer className="py-5 text-xs text-zinc-500 border-t border-zinc-900 bg-black/80 flex flex-col items-center justify-center gap-1.5">
          <Image
            src="/logo-fundo-preto.png"
            alt="FotCabine"
            width={80}
            height={25}
            className="h-4 w-auto object-contain opacity-60"
          />
          <span>FotCabine • Álbum Digital do Evento</span>
        </footer>
      </div>

      {desafio && (
        <div className="fixed inset-0 z-[60] bg-black/90 flex items-center justify-center p-4 backdrop-blur-md">
          <div className="w-full max-w-sm bg-zinc-950 border-2 border-[#FF6600] rounded-3xl p-7 text-center shadow-2xl shadow-[#FF6600]/30">
            <p className="text-5xl">🎯</p>
            <h2 className="mt-3 text-2xl font-black">Você foi escolhido!</h2>
            <p className="mt-1 text-xs uppercase tracking-widest text-[#FF6600] font-bold">Desafio Surpresa</p>
            <p className="mt-4 text-lg text-zinc-100 leading-snug">“{desafio}”</p>
            <p className="mt-3 text-sm text-zinc-400">Poste a foto do desafio e ela entra no feed com o selo <strong className="text-white">Desafio cumprido 🏆</strong></p>
            <button onClick={aceitarDesafio} className="mt-6 w-full bg-[#FF6600] hover:bg-[#E65C00] text-white font-bold py-3.5 rounded-xl cursor-pointer shadow-lg shadow-[#FF6600]/25">Cumprir desafio 📸</button>
            <button onClick={recusarDesafio} className="mt-2 w-full text-zinc-400 hover:text-white py-2 text-xs cursor-pointer">Agora não, só quero ver as fotos</button>
          </div>
        </div>
      )}

      {activePhoto && (
        <div className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-3 sm:p-6 backdrop-blur-md" onClick={() => setActivePhoto(null)}>
          <button onClick={() => setActivePhoto(null)} className="absolute top-4 right-4 z-50 bg-zinc-800/80 hover:bg-[#FF6600] text-white p-2.5 rounded-full border border-white/20 transition shadow-lg cursor-pointer" title="Fechar Visualização">
            <X size={22} />
          </button>
          <div className="relative w-full max-w-3xl max-h-full overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <img src={activePhoto.image_url} alt="Visualização ampliada" className="max-h-[62vh] w-full object-contain rounded-xl shadow-2xl border border-zinc-800 bg-black" />
            {activePhoto.guest_name && <p className="text-center text-xs text-zinc-400 mt-2">Enviada por <strong className="text-white">{activePhoto.guest_name}</strong></p>}
            {socialAvailable ? (
              <div className="mt-3 bg-zinc-900 border border-zinc-800 rounded-2xl p-4">
                <button onClick={() => toggleLike(activePhoto)} className="inline-flex items-center gap-2 text-sm font-semibold cursor-pointer">
                  <Heart size={20} className={myLike(activePhoto.id) ? 'text-[#FF6600] fill-[#FF6600]' : 'text-zinc-300'} />
                  {likeCount(activePhoto.id)} {likeCount(activePhoto.id) === 1 ? 'curtida' : 'curtidas'}
                </button>
                <div className="mt-3 space-y-2 max-h-40 overflow-y-auto">
                  {comments.filter((c) => c.photo_id === activePhoto.id).map((c) => (
                    <p key={c.id} className="text-sm text-zinc-200"><strong className="text-[#FF6600]">{c.guest_name}:</strong> {c.comment}</p>
                  ))}
                  {commentCount(activePhoto.id) === 0 && <p className="text-xs text-zinc-500">Nenhum comentário ainda. Seja o primeiro!</p>}
                </div>
                <form onSubmit={sendComment} className="mt-3 space-y-2">
                  {!guestName && (
                    <input value={guestName} onChange={(e) => setGuestName(e.target.value)} placeholder="Seu nome" required className="w-full bg-black border border-zinc-700 focus:border-[#FF6600] rounded-xl px-3 py-2 text-sm outline-none" />
                  )}
                  <div className="flex gap-2">
                    <input value={commentText} onChange={(e) => setCommentText(e.target.value)} placeholder="Comentar nesta foto..." maxLength={300} required className="flex-1 bg-black border border-zinc-700 focus:border-[#FF6600] rounded-xl px-3 py-2 text-sm outline-none" />
                    <button type="submit" disabled={sendingComment} className="bg-[#FF6600] hover:bg-[#E65C00] text-white px-4 rounded-xl cursor-pointer disabled:opacity-50" title="Enviar comentário">
                      {sendingComment ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                    </button>
                  </div>
                </form>
              </div>
            ) : temRecursosInterativos(event) ? (
              <p className="text-center text-xs text-zinc-500 mt-3">Curtidas e comentários em breve neste álbum.</p>
            ) : null}
          </div>
        </div>
      )}

      {isSlideshow && photos.length > 0 && (
        <div className="fixed inset-0 z-50 bg-black flex flex-col justify-between p-4 sm:p-8 select-none">
          <div className="flex items-center justify-between z-10">
            <div className="flex items-center gap-3 bg-black/60 backdrop-blur-md px-4 py-2 rounded-xl border border-zinc-800">
              <Image
                src="/logo-fundo-preto.png"
                alt="FotCabine"
                width={110}
                height={35}
                className="h-7 w-auto object-contain"
              />
              <div className="border-l border-zinc-700 pl-3">
                <p className="text-xs font-semibold text-white truncate max-w-[200px] sm:max-w-md">{event.title}</p>
                <p className="text-[10px] text-[#FF6600]">
                  Foto {currentIndex + 1} de {photos.length}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsPlaying((prev) => !prev)}
                className="bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-700 p-2.5 rounded-full text-white transition cursor-pointer"
                title={isPlaying ? 'Pausar' : 'Reproduzir'}
              >
                {isPlaying ? <Pause size={18} /> : <Play size={18} className="text-[#FF6600]" />}
              </button>
              <button
                onClick={() => setIsSlideshow(false)}
                className="bg-zinc-900/80 hover:bg-red-600 border border-zinc-700 p-2.5 rounded-full text-white transition cursor-pointer"
                title="Sair da Apresentação"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          <div className="flex-1 flex items-center justify-center relative my-2 overflow-hidden">
            <button
              onClick={prevSlide}
              className="absolute left-2 sm:left-6 z-20 bg-black/50 hover:bg-[#FF6600] text-white p-3 rounded-full border border-white/10 transition cursor-pointer"
            >
              <ChevronLeft size={28} />
            </button>

            <div className="relative w-full h-full flex items-center justify-center">
              <img
                key={photos[currentIndex]?.id}
                src={photos[currentIndex]?.image_url}
                alt="Foto do Telão"
                className="max-h-[82vh] max-w-[92vw] object-contain rounded-2xl shadow-2xl transition-opacity duration-700"
              />
            </div>

            <button
              onClick={nextSlide}
              className="absolute right-2 sm:right-6 z-20 bg-black/50 hover:bg-[#FF6600] text-white p-3 rounded-full border border-white/10 transition cursor-pointer"
            >
              <ChevronRight size={28} />
            </button>
          </div>

          <div className="text-center z-10">
            {photos[currentIndex]?.guest_name && (
              <span className="inline-block bg-black/60 backdrop-blur-md px-4 py-1.5 rounded-full border border-zinc-800 text-xs text-zinc-300">
                Enviada por: <strong className="text-white">{photos[currentIndex].guest_name}</strong>
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
