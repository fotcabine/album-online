'use client';

import React, { useEffect, useState, useRef } from 'react';
import Image from 'next/image';
import { supabase } from '@/lib/supabase';
import { candidatosDesafio } from '@/lib/desafios';
import { temRecursosInterativos } from '@/lib/planos';
import SeloDesafio from '@/components/SeloDesafio';
import TesteEncerrado from '@/components/TesteEncerrado';
import UploadClient from './upload/UploadClient';
import { MENSAGEM_ANFITRIA_PADRAO } from '@/lib/mensagemAnfitria';
import { posicaoCapaCss, posicaoCapaDe } from '@/lib/fotoCapa';
import { ehEventoTeste, fotosReais, limiteFotosTeste, testeExpirado } from '@/lib/teste';
import { urlExibicaoCapa, urlExibicaoFoto } from '@/lib/marcaTeste';
import MarcaTeste from '@/components/MarcaTeste';
import {
  Heart,
  MessageCircle,
  Send,
  Camera,
  Loader2,
  X,
  Play,
  Pause,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Pencil,
  Images
} from 'lucide-react';

export default function AlbumClient({ slug }: { slug: string }) {
  const currentSlug = slug;

  const [event, setEvent] = useState<any>(null);
  const [photos, setPhotos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activePhoto, setActivePhoto] = useState<any | null>(null);
  const [likes, setLikes] = useState<any[]>([]);
  const [comments, setComments] = useState<any[]>([]);
  const [socialAvailable, setSocialAvailable] = useState(true);
  const [guestName, setGuestName] = useState('');
  const [guestKey, setGuestKey] = useState('');
  const [commentTexts, setCommentTexts] = useState<Record<string, string>>({});
  const [sendingCommentId, setSendingCommentId] = useState<string | null>(null);
  const [expandedComments, setExpandedComments] = useState<Record<string, boolean>>({});
  // Identidade do convidado: nome pedido uma vez, guardado no aparelho e
  // usado para postar foto, comentar e curtir (quem fez o quê no feed).
  const [nameDraft, setNameDraft] = useState('');
  const [showNameModal, setShowNameModal] = useState(false);
  const pendingActionRef = useRef<((nome: string) => void) | null>(null);
  // Desafios Surpresa 🎯 (estado no Supabase via RPC atômica)
  const [desafio, setDesafio] = useState<string | null>(null);
  // Volta do envio: destaca a última foto postada no topo do feed.
  const [fotoNova, setFotoNova] = useState(false);
  // Página do evento (Felipe, 28/12/2026 às 16:49): foto, mensagem da
  // contratante e abas "Enviar Fotos" / "Ver Galeria".
  const [aba, setAba] = useState<'galeria' | 'enviar'>('galeria');
  const [mensagemExpandida, setMensagemExpandida] = useState(false);
  const [envioKey, setEnvioKey] = useState(0);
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
          // QR Code (?enviar=1): na primeira vez abre direto a tela de
          // enviar fotos; depois, o álbum abre no feed e o convidado
          // usa o botão "Enviar novas fotos" (Felipe, 28/12/2026 16:34).
          const params = new URLSearchParams(window.location.search);
          if (params.get('enviar') === '1') {
            // Primeira vez: abre na aba Enviar Fotos. Depois do primeiro
            // envio, o QR abre a galeria e o convidado usa a aba/botão.
            if (!localStorage.getItem(`allmoments_qr_envio_${eventData.id}`)) setAba('enviar');
            window.history.replaceState(null, '', `/e/${currentSlug}`);
          }
          if (params.get('nova') === '1') {
            setFotoNova(true);
            window.history.replaceState(null, '', `/e/${currentSlug}`);
            window.scrollTo({ top: 0 });
          }
          const savedName = localStorage.getItem('allmoments_guest_name') || localStorage.getItem(`guest_name_${eventData.id}`) || '';
          setGuestName(savedName);
          setNameDraft(savedName);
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
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'photo_likes', filter: `event_id=eq.${event.id}` }, (payload) => {
        const nova = payload.new as any;
        setLikes((prev) => prev.some((l) => l.id === nova.id) ? prev : [...prev, nova]);
      })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'photo_likes' }, (payload) => {
        const antiga = payload.old as any;
        setLikes((prev) => prev.filter((l) => l.id !== antiga.id));
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'photo_comments', filter: `event_id=eq.${event.id}` }, (payload) => {
        const novo = payload.new as any;
        if (!novo.hidden) setComments((prev) => prev.some((c) => c.id === novo.id) ? prev : [...prev, novo]);
      })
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
    try { sessionStorage.setItem(`desafio_pendente_${event.id}`, desafio); } catch { /* aba lê da sessão */ }
    setDesafio(null);
    setEnvioKey((k) => k + 1);
    setAba('enviar');
    window.scrollTo({ top: 0, behavior: 'smooth' });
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
  const commentsOf = (photoId: string) => comments.filter((c) => c.photo_id === photoId);
  const myLike = (photoId: string) => likes.find((l) => l.photo_id === photoId && l.guest_key === guestKey);
  const isMessageCard = (p: any) => typeof p.image_url === 'string' && p.image_url.includes('/mensagem-');
  const autorDe = (p: any) => (p.guest_name || '').trim() || 'Convidado';
  const inicial = (nome: string) => (nome.trim()[0] || '?').toUpperCase();
  const horaDe = (iso?: string) => {
    if (!iso) return '';
    const d = new Date(iso);
    return isNaN(d.getTime()) ? '' : d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  };
  const curtidoPor = (photoId: string) => {
    const nomes = likes.filter((l) => l.photo_id === photoId).map((l) => (l.guest_name || '').trim() || 'Convidado');
    if (!nomes.length) return '';
    const visiveis = nomes.slice(0, 2).join(', ');
    return nomes.length > 2 ? `Curtido por ${visiveis} e mais ${nomes.length - 2}` : `Curtido por ${visiveis}`;
  };

  const salvarNome = (nomeBruto: string) => {
    const nome = nomeBruto.trim().slice(0, 60);
    if (!nome) return '';
    setGuestName(nome);
    setNameDraft(nome);
    try {
      localStorage.setItem('allmoments_guest_name', nome);
      if (event?.id) localStorage.setItem(`guest_name_${event.id}`, nome);
    } catch { /* aparelho sem armazenamento: vale nesta visita */ }
    return nome;
  };

  // Sem nome, nada de curtir/comentar como "Convidado": pede o nome antes
  // e executa a ação pendente logo depois de salvar.
  const exigirNome = (acao: (nome: string) => void): boolean => {
    if (guestName.trim()) { acao(guestName.trim()); return true; }
    pendingActionRef.current = acao;
    setNameDraft('');
    setShowNameModal(true);
    return false;
  };

  const confirmarNome = (e: React.FormEvent) => {
    e.preventDefault();
    const nome = salvarNome(nameDraft);
    if (!nome) return;
    setShowNameModal(false);
    const acao = pendingActionRef.current;
    pendingActionRef.current = null;
    if (acao) acao(nome);
  };

  const toggleLike = async (photo: any) => {
    if (!socialAvailable || !event || !temRecursosInterativos(event)) return;
    exigirNome(async (nome) => {
      const existing = myLike(photo.id);
      if (existing) {
        setLikes((prev) => prev.filter((l) => l.id !== existing.id));
        const { error } = await supabase.from('photo_likes').delete().eq('id', existing.id);
        if (error) setLikes((prev) => [...prev, existing]);
      } else {
        const { data, error } = await supabase.from('photo_likes')
          .insert({ photo_id: photo.id, event_id: event.id, guest_name: nome, guest_key: guestKey })
          .select().single();
        if (!error && data) setLikes((prev) => prev.some((l) => l.id === data.id) ? prev : [...prev, data]);
      }
    });
  };

  const sendComment = async (photo: any) => {
    const texto = (commentTexts[photo.id] || '').trim();
    if (!texto || !event || !temRecursosInterativos(event)) return;
    exigirNome(async (nome) => {
      setSendingCommentId(photo.id);
      const { data, error } = await supabase.from('photo_comments')
        .insert({ photo_id: photo.id, event_id: event.id, guest_name: nome, comment: texto.slice(0, 300) })
        .select().single();
      if (!error && data) {
        setComments((prev) => prev.some((c) => c.id === data.id) ? prev : [...prev, data]);
        setCommentTexts((prev) => ({ ...prev, [photo.id]: '' }));
      } else alert('Não foi possível comentar agora. Tente de novo.');
      setSendingCommentId(null);
    });
  };

  const abrirEnviar = () => { setEnvioKey((k) => k + 1); setAba('enviar'); };
  const concluirEnvio = async () => {
    if (event?.id) {
      const { data } = await supabase.from('photos').select('*')
        .eq('event_id', event.id).order('created_at', { ascending: false });
      if (data) setPhotos(data.filter((ph: any) => !ph.hidden));
      const nomeSalvo = localStorage.getItem('allmoments_guest_name') || '';
      if (nomeSalvo) { setGuestName(nomeSalvo); setNameDraft(nomeSalvo); }
    }
    setFotoNova(true);
    setAba('galeria');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const mensagemAnfitria = (event?.host_message || '').trim() || MENSAGEM_ANFITRIA_PADRAO;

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

  // Teste grátis encerrado (24h): link fecha com chamada para contratar.
  if (testeExpirado(event)) return <TesteEncerrado />;

  return (
    <div className="min-h-screen bg-zinc-950 text-white relative overflow-x-hidden flex flex-col justify-between">
      {event.bg_image_url && (
        <div
          className="fixed inset-0 bg-cover bg-no-repeat pointer-events-none opacity-20 filter saturate-50 contrast-125 z-0"
          style={{ backgroundImage: `url('${urlExibicaoCapa(event, slug)}')`, backgroundPosition: posicaoCapaCss(posicaoCapaDe(event)) }}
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

        {/* Página do evento: foto, título, data e mensagem da contratante */}
        <section className="mx-auto w-full max-w-xl px-3 pt-4 sm:px-4">
          <div className="overflow-hidden rounded-3xl border border-zinc-800 bg-zinc-900/95 shadow-2xl">
            {event.bg_image_url ? (
              <div className="relative">
                <img src={urlExibicaoCapa(event, slug) || ''} alt={`Foto de ${event.title}`} draggable={!ehEventoTeste(event)} onContextMenu={ehEventoTeste(event) ? (e) => e.preventDefault() : undefined} className="h-64 w-full object-cover sm:h-80" style={{ objectPosition: posicaoCapaCss(posicaoCapaDe(event)) }} />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 px-5 pb-4 text-center">
                  <h1 className="font-serif text-3xl font-bold tracking-wide text-white drop-shadow md:text-4xl">{event.title}</h1>
                  <p className="mt-1 text-xs font-medium tracking-wide text-[#FFB27A] md:text-sm">
                    {new Date(event.event_date + 'T00:00:00').toLocaleDateString('pt-BR', { dateStyle: 'long' })}
                  </p>
                </div>
              </div>
            ) : (
              <div className="bg-gradient-to-br from-zinc-900 via-black to-[#FF6600]/25 px-5 py-10 text-center">
                <h1 className="font-serif text-3xl font-bold tracking-wide text-white md:text-4xl">{event.title}</h1>
                <p className="mt-1 text-xs font-medium tracking-wide text-[#FF6600] md:text-sm">
                  {new Date(event.event_date + 'T00:00:00').toLocaleDateString('pt-BR', { dateStyle: 'long' })}
                </p>
              </div>
            )}
            <div className="px-5 py-4 text-center">
              <p className={`whitespace-pre-line text-sm leading-relaxed text-zinc-200 ${mensagemExpandida ? '' : 'line-clamp-4'}`}>
                {mensagemAnfitria}
              </p>
              {mensagemAnfitria.length > 220 && (
                <button type="button" onClick={() => setMensagemExpandida((v) => !v)}
                  className="mt-1.5 cursor-pointer text-xs font-semibold text-[#FF6600] hover:text-white">
                  {mensagemExpandida ? 'Ver menos' : 'Ver mais'}
                </button>
              )}
              {ehEventoTeste(event) && (
                <p className="mt-3 inline-block rounded-full border border-[#FF6600]/50 bg-[#FF6600]/15 px-4 py-2 text-xs font-bold text-[#FF6600]">
                  🧪 Teste grátis • {fotosReais(photos)}/{limiteFotosTeste(event)} fotos
                  {event.demo_expires_at
                    ? ` • aberto até ${new Date(event.demo_expires_at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}`
                    : ''}
                </p>
              )}
            </div>
            {/* Abas Enviar Fotos / Ver Galeria */}
            <div className="grid grid-cols-2 border-t border-zinc-800" role="tablist" aria-label="Álbum do evento">
              <button type="button" role="tab" aria-selected={aba === 'enviar'} onClick={abrirEnviar}
                className={`flex cursor-pointer items-center justify-center gap-2 px-4 py-3.5 text-sm font-bold transition ${aba === 'enviar' ? 'bg-[#FF6600] text-white' : 'bg-black/40 text-zinc-300 hover:text-white'}`}>
                <Camera size={17} /> Enviar Fotos
              </button>
              <button type="button" role="tab" aria-selected={aba === 'galeria'} onClick={() => setAba('galeria')}
                className={`flex cursor-pointer items-center justify-center gap-2 px-4 py-3.5 text-sm font-bold transition ${aba === 'galeria' ? 'bg-[#FF6600] text-white' : 'bg-black/40 text-zinc-300 hover:text-white'}`}>
                <Images size={17} /> Ver Galeria
                <span className="rounded-full bg-black/35 px-2 py-0.5 text-[11px] font-semibold">{photos.length}</span>
              </button>
            </div>
          </div>
          {aba === 'galeria' && photos.length > 0 && (
            <div className="mt-3 flex justify-center">
              <button onClick={startSlideshow}
                className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#FF6600]/40 bg-zinc-900 px-5 py-2.5 text-xs font-semibold tracking-wide text-white shadow-lg transition hover:border-[#FF6600] hover:bg-zinc-800">
                <Maximize2 size={15} className="text-[#FF6600]" /> Apresentação no Telão
              </button>
            </div>
          )}
        </section>

        {aba === 'enviar' ? (
          <section className="mx-auto w-full max-w-xl flex-1">
            <UploadClient key={envioKey} slug={currentSlug} embutido aoConcluir={concluirEnvio} />
          </section>
        ) : (
        <section className="max-w-xl mx-auto w-full px-3 sm:px-4 py-4 flex-1">
          {/* Identidade: nome uma vez, usado em foto, comentário e curtida */}
          <div className="mb-5 bg-zinc-900/90 border border-zinc-800 rounded-2xl px-4 py-3 flex items-center gap-3">
            <span className="shrink-0 w-10 h-10 rounded-full bg-[#FF6600] text-white font-black flex items-center justify-center">
              {guestName.trim() ? inicial(guestName) : '?'}
            </span>
            {guestName.trim() ? (
              <>
                <p className="flex-1 text-sm text-zinc-300">Você está participando como <strong className="text-white">{guestName}</strong></p>
                <button
                  onClick={() => { setNameDraft(guestName); pendingActionRef.current = null; setShowNameModal(true); }}
                  className="shrink-0 inline-flex items-center gap-1 text-xs font-semibold text-[#FF6600] hover:text-white cursor-pointer"
                >
                  <Pencil size={13} /> Trocar nome
                </button>
              </>
            ) : (
              <form
                className="flex-1 flex gap-2"
                onSubmit={(e) => { e.preventDefault(); salvarNome(nameDraft); }}
              >
                <input
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  placeholder="Seu nome para aparecer no feed"
                  maxLength={60}
                  className="flex-1 min-w-0 bg-black border border-zinc-700 focus:border-[#FF6600] rounded-xl px-3 py-2 text-sm outline-none"
                />
                <button type="submit" disabled={!nameDraft.trim()} className="shrink-0 bg-[#FF6600] hover:bg-[#E65C00] text-white text-sm font-semibold px-4 rounded-xl cursor-pointer disabled:opacity-40">
                  Salvar
                </button>
              </form>
            )}
          </div>

          {photos.length === 0 ? (
            <p className="text-center text-zinc-400 mt-16 font-light text-sm">
              Nenhuma foto enviada até o momento. As novas fotos aparecerão aqui instantaneamente.
            </p>
          ) : (
            <div className="space-y-6">
              {photos.map((p, indice) => {
                const autor = autorDe(p);
                const comentarios = commentsOf(p.id);
                const mostrarTodos = expandedComments[p.id];
                const visiveis = mostrarTodos ? comentarios : comentarios.slice(-4);
                const interativo = socialAvailable && temRecursosInterativos(event);
                return (
                  <article key={p.id} className={`bg-zinc-900/95 border rounded-3xl overflow-hidden shadow-xl ${fotoNova && indice === 0 ? 'border-[#FF6600] ring-2 ring-[#FF6600]/60' : 'border-zinc-800'}`}>
                    <div className="flex items-center gap-3 px-4 py-3">
                      <span className="shrink-0 w-10 h-10 rounded-full bg-zinc-800 border border-[#FF6600]/50 text-[#FF6600] font-black flex items-center justify-center">
                        {inicial(autor)}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-white truncate">{autor}</p>
                        <p className="text-[11px] text-zinc-500">
                          {isMessageCard(p) ? '💬 deixou um recado' : 'postou uma foto'}{horaDe(p.created_at) ? ` • ${horaDe(p.created_at)}` : ''}
                        </p>
                      </div>
                      {fotoNova && indice === 0 && (
                        <span className="ml-auto shrink-0 rounded-full bg-[#FF6600] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white">
                          ✨ Sua foto entrou
                        </span>
                      )}
                      {temRecursosInterativos(event) && p.challenge_done && (
                        <span className="ml-auto shrink-0 inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-amber-300">
                          <SeloDesafio className="h-6 w-6 rotate-12" /> Desafio cumprido
                        </span>
                      )}
                    </div>

                    <button type="button" onClick={() => setActivePhoto(p)} className="relative block w-full cursor-zoom-in" title="Ampliar foto">
                      {ehEventoTeste(event) && <MarcaTeste />}
                      <img
                        src={urlExibicaoFoto(event, slug, p)}
                        draggable={!ehEventoTeste(event)}
                        onContextMenu={ehEventoTeste(event) ? (e) => e.preventDefault() : undefined}
                        alt={isMessageCard(p) ? `Recado de ${autor}` : `Foto enviada por ${autor}`}
                        className="w-full max-h-[75vh] object-cover bg-black"
                        loading="lazy"
                      />
                    </button>

                    {interativo ? (
                      <div className="px-4 py-3">
                        <div className="flex items-center gap-4">
                          <button
                            onClick={() => toggleLike(p)}
                            className="inline-flex items-center gap-1.5 text-sm font-semibold cursor-pointer"
                            title={myLike(p.id) ? 'Descurtir' : 'Curtir'}
                          >
                            <Heart size={22} className={myLike(p.id) ? 'text-[#FF6600] fill-[#FF6600]' : 'text-zinc-300'} />
                            {likeCount(p.id)} {likeCount(p.id) === 1 ? 'curtida' : 'curtidas'}
                          </button>
                          <span className="inline-flex items-center gap-1.5 text-sm text-zinc-400">
                            <MessageCircle size={20} /> {comentarios.length} {comentarios.length === 1 ? 'comentário' : 'comentários'}
                          </span>
                        </div>
                        {curtidoPor(p.id) && <p className="mt-1.5 text-xs text-zinc-500">{curtidoPor(p.id)}</p>}

                        <div className="mt-3 space-y-2">
                          {comentarios.length > 4 && !mostrarTodos && (
                            <button
                              onClick={() => setExpandedComments((prev) => ({ ...prev, [p.id]: true }))}
                              className="text-xs font-semibold text-zinc-400 hover:text-[#FF6600] cursor-pointer"
                            >
                              Ver todos os {comentarios.length} comentários
                            </button>
                          )}
                          {visiveis.map((c) => (
                            <p key={c.id} className="text-sm text-zinc-200 leading-snug">
                              <strong className="text-[#FF6600]">{(c.guest_name || '').trim() || 'Convidado'}</strong>{' '}
                              <span className="text-zinc-500 text-[11px]">{horaDe(c.created_at)}</span>
                              <br />{c.comment}
                            </p>
                          ))}
                          {comentarios.length === 0 && (
                            <p className="text-xs text-zinc-500">Nenhum comentário ainda. Seja o primeiro!</p>
                          )}
                        </div>

                        <form
                          className="mt-3 flex items-center gap-2"
                          onSubmit={(e) => { e.preventDefault(); sendComment(p); }}
                        >
                          <span className="shrink-0 w-8 h-8 rounded-full bg-[#FF6600] text-white text-xs font-black flex items-center justify-center">
                            {guestName.trim() ? inicial(guestName) : '?'}
                          </span>
                          <input
                            value={commentTexts[p.id] || ''}
                            onChange={(e) => setCommentTexts((prev) => ({ ...prev, [p.id]: e.target.value }))}
                            placeholder={guestName.trim() ? `Comentar como ${guestName}...` : 'Comentar... (pedimos seu nome)'}
                            maxLength={300}
                            className="flex-1 min-w-0 bg-black border border-zinc-700 focus:border-[#FF6600] rounded-full px-4 py-2.5 text-sm outline-none"
                          />
                          <button
                            type="submit"
                            disabled={sendingCommentId === p.id || !(commentTexts[p.id] || '').trim()}
                            className="shrink-0 bg-[#FF6600] hover:bg-[#E65C00] text-white p-2.5 rounded-full cursor-pointer disabled:opacity-40"
                            title="Enviar comentário"
                          >
                            {sendingCommentId === p.id ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                          </button>
                        </form>
                      </div>
                    ) : temRecursosInterativos(event) ? (
                      <p className="px-4 py-3 text-xs text-zinc-500">Curtidas e comentários em breve neste álbum.</p>
                    ) : null}
                  </article>
                );
              })}
            </div>
          )}
        </section>
        )}

        <footer className="py-5 pb-24 text-xs text-zinc-500 border-t border-zinc-900 bg-black/80 flex flex-col items-center justify-center gap-1.5">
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

      {!isSlideshow && aba === 'galeria' && (
        <button
          type="button"
          onClick={abrirEnviar}
          className="fixed bottom-4 left-1/2 z-40 inline-flex -translate-x-1/2 cursor-pointer items-center gap-2 whitespace-nowrap rounded-full bg-[#FF6600] px-6 py-3.5 text-sm font-bold text-white shadow-2xl shadow-[#FF6600]/40 transition hover:bg-[#E65C00]"
        >
          <Camera size={18} /> {photos.length > 0 ? 'Enviar novas fotos' : 'Enviar fotos'}
        </button>
      )}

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
            <img src={urlExibicaoFoto(event, slug, activePhoto)} alt="Visualização ampliada" draggable={!ehEventoTeste(event)} onContextMenu={ehEventoTeste(event) ? (e) => e.preventDefault() : undefined} className="max-h-[82vh] w-full object-contain rounded-xl shadow-2xl border border-zinc-800 bg-black" />
            <p className="text-center text-xs text-zinc-400 mt-2">
              {isMessageCard(activePhoto) ? 'Recado de ' : 'Enviada por '}
              <strong className="text-white">{autorDe(activePhoto)}</strong>
            </p>
          </div>
        </div>
      )}

      {showNameModal && (
        <div className="fixed inset-0 z-[70] bg-black/90 flex items-center justify-center p-4 backdrop-blur-md">
          <form onSubmit={confirmarNome} className="w-full max-w-sm bg-zinc-950 border-2 border-[#FF6600] rounded-3xl p-6 shadow-2xl shadow-[#FF6600]/30">
            <h2 className="text-xl font-black">Como você quer aparecer?</h2>
            <p className="mt-1 text-sm text-zinc-400">Seu nome aparece nas suas fotos, comentários e curtidas. Pedimos uma vez só — fica guardado neste aparelho.</p>
            <input
              autoFocus
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              placeholder="Seu nome"
              maxLength={60}
              required
              className="mt-4 w-full bg-black border border-zinc-700 focus:border-[#FF6600] rounded-xl px-4 py-3 text-sm outline-none"
            />
            <button type="submit" disabled={!nameDraft.trim()} className="mt-4 w-full bg-[#FF6600] hover:bg-[#E65C00] text-white font-bold py-3 rounded-xl cursor-pointer disabled:opacity-40">
              Salvar e continuar
            </button>
            <button
              type="button"
              onClick={() => { setShowNameModal(false); pendingActionRef.current = null; }}
              className="mt-2 w-full text-zinc-400 hover:text-white py-2 text-xs cursor-pointer"
            >
              Agora não
            </button>
          </form>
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
                src={photos[currentIndex] ? urlExibicaoFoto(event, slug, photos[currentIndex]) : ''}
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
