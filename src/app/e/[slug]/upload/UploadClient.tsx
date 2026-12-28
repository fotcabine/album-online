'use client';

import React, { useState, useEffect, useRef } from 'react';
import Image from 'next/image';
import { supabase } from '@/lib/supabase';
import { UploadCloud, CheckCircle, Loader2, Image as ImageIcon, MessageSquareHeart, Send, ArrowRight } from 'lucide-react';
import TesteEncerrado from '@/components/TesteEncerrado';
import { ehEventoTeste, fotosRestantesTeste, limiteFotosTeste, testeExpirado } from '@/lib/teste';
import { posicaoCapaCss, posicaoCapaDe } from '@/lib/fotoCapa';

// embutido: dentro da aba "Enviar Fotos" da página do evento
// (Felipe, 28/12/2026 às 16:49) — sem cabeçalho/rodapé próprios e, ao
// concluir, avisa a página para abrir a galeria atualizada.
export default function UploadClient({ slug, embutido = false, aoConcluir }: {
  slug: string;
  embutido?: boolean;
  aoConcluir?: () => void;
}) {
  const currentSlug = slug;

  const [event, setEvent] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Controle de Primeiro Acesso com Trava Restaurada
  const [showWelcomeMessage, setShowWelcomeMessage] = useState(false);
  const [authorName, setAuthorName] = useState('');
  const [guestMessage, setGuestMessage] = useState('');
  const [generatingMessageCard, setGeneratingMessageCard] = useState(false);
  const [messageSentSuccess, setMessageSentSuccess] = useState(false);

  // Estados do Envio de Fotos (nome do convidado aparece no feed)
  const [guestName, setGuestName] = useState('');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadComplete, setUploadComplete] = useState(false);
  const [limitWarning, setLimitWarning] = useState<string | null>(null);
  const [desafio, setDesafio] = useState<string | null>(null);
  // Teste grátis: fotos reais já no álbum, para respeitar o limite.
  const [fotosNoTeste, setFotosNoTeste] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const voltarTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Ao terminar o envio, volta sozinho ao álbum atualizado, com a
  // última foto postada no topo (Felipe, 28/12/2026 às 16:34).
  useEffect(() => {
    if (!uploadComplete) return;
    voltarTimerRef.current = setTimeout(() => {
      if (aoConcluir) aoConcluir();
      else window.location.href = `/e/${currentSlug}?nova=1`;
    }, 1800);
    return () => { if (voltarTimerRef.current) clearTimeout(voltarTimerRef.current); };
  }, [uploadComplete, currentSlug, aoConcluir]);

  useEffect(() => {
    async function loadEvent() {
      if (!currentSlug) return;
      try {
        const { data, error } = await supabase
          .from('events')
          .select('*')
          .eq('slug', currentSlug)
          .maybeSingle();

        if (error) console.error('Erro ao buscar evento:', error);
        if (data) {
          setEvent(data);
          if (ehEventoTeste(data)) {
            const { data: existentes } = await supabase
              .from('photos')
              .select('image_url')
              .eq('event_id', data.id);
            setFotosNoTeste(
              (existentes || []).filter((p: any) => !String(p.image_url || '').includes('/mensagem-')).length,
            );
          }
          const params = new URLSearchParams(window.location.search);
          const d = params.get('desafio') || sessionStorage.getItem(`desafio_pendente_${data.id}`);
          if (d) { setDesafio(d); setShowWelcomeMessage(false); }
          // QR Code: direto para enviar fotos, sem tela de recado antes.
          const veioDoQr = embutido || params.get('origem') === 'qr' || params.get('enviar') === '1';
          
          const hasLeftMessage = localStorage.getItem(`msg_sent_${data.id}`);
          const savedGuestName = localStorage.getItem('allmoments_guest_name') || localStorage.getItem(`guest_name_${data.id}`);

          if (savedGuestName) {
            setGuestName(savedGuestName);
            setAuthorName(savedGuestName);
          }

          setShowWelcomeMessage(!hasLeftMessage && !d && !veioDoQr);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    loadEvent();
  }, [currentSlug]);

  const generateCardBlob = (): Promise<Blob | null> => {
    return new Promise((resolve) => {
      const canvas = canvasRef.current;
      if (!canvas) return resolve(null);

      const ctx = canvas.getContext('2d');
      if (!ctx) return resolve(null);

      const bgImg = new window.Image();
      bgImg.crossOrigin = 'anonymous';
      bgImg.src = '/balao-recado.svg';

      bgImg.onload = () => {
        canvas.width = 1080;
        canvas.height = 1080;

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, 1080, 1080);

        ctx.drawImage(bgImg, 0, 0, 1080, 1080);

        // Texto sempre DENTRO do balão: quebra por largura medida,
        // palavra longa é partida e a fonte diminui até caber na
        // área interna do balão (mensagem de até 250 caracteres).
        let formattedMessage = guestMessage.trim();
        if (!formattedMessage.startsWith('“') && !formattedMessage.startsWith('"')) {
          formattedMessage = `“${formattedMessage}”`;
        }
        const centroX = 465;
        const maxWidth = 560;
        const alturaMaxima = 330;
        const quebrar = (texto: string): string[] => {
          const linhas: string[] = [];
          let linha = '';
          for (const palavraBruta of texto.split(/\s+/)) {
            let palavra = palavraBruta;
            while (ctx.measureText(palavra).width > maxWidth) {
              let corte = palavra.length;
              while (corte > 1 && ctx.measureText(palavra.slice(0, corte)).width > maxWidth) corte--;
              if (linha) { linhas.push(linha); linha = ''; }
              linhas.push(palavra.slice(0, corte));
              palavra = palavra.slice(corte);
            }
            const teste = linha ? `${linha} ${palavra}` : palavra;
            if (ctx.measureText(teste).width > maxWidth && linha) {
              linhas.push(linha);
              linha = palavra;
            } else {
              linha = teste;
            }
          }
          if (linha) linhas.push(linha);
          return linhas;
        };
        let tamanhoFonte = 38;
        let lines: string[] = [];
        let lineHeight = 54;
        for (; tamanhoFonte >= 22; tamanhoFonte -= 2) {
          ctx.font = `italic ${tamanhoFonte}px "Georgia", serif`;
          lineHeight = Math.round(tamanhoFonte * 1.42);
          lines = quebrar(formattedMessage);
          if (lines.length * lineHeight <= alturaMaxima) break;
        }
        ctx.fillStyle = '#18181b';
        ctx.textAlign = 'center';
        const totalTextHeight = lines.length * lineHeight;
        let startY = 420 - totalTextHeight / 2 + tamanhoFonte * 0.35;
        for (const l of lines) {
          ctx.fillText(l, centroX, startY, maxWidth);
          startY += lineHeight;
        }
        const authorY = Math.min(startY + 28, 690);
        ctx.fillStyle = '#27272a';
        ctx.font = 'bold 26px sans-serif';
        const autor = `— ${authorName.trim().toUpperCase()}`;
        ctx.fillText(autor, centroX, authorY, maxWidth);

        canvas.toBlob((blob) => resolve(blob), 'image/jpeg', 0.95);
      };

      bgImg.onerror = () => {
        canvas.width = 1080;
        canvas.height = 1080;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, 1080, 1080);

        ctx.strokeStyle = '#27272a';
        ctx.lineWidth = 14;
        ctx.strokeRect(90, 90, 900, 700);

        ctx.fillStyle = '#18181b';
        ctx.font = 'italic 34px "Georgia", serif';
        ctx.textAlign = 'center';
        const palavras = guestMessage.trim().split(/\s+/);
        const linhasFb: string[] = [];
        let linhaFb = '';
        for (const palavra of palavras) {
          const teste = linhaFb ? `${linhaFb} ${palavra}` : palavra;
          if (ctx.measureText(teste).width > 760 && linhaFb) {
            linhasFb.push(linhaFb);
            linhaFb = palavra;
          } else linhaFb = teste;
        }
        if (linhaFb) linhasFb.push(linhaFb);
        linhasFb.slice(0, 10).forEach((l, i) => ctx.fillText(l, 540, 360 + i * 48, 760));

        ctx.fillStyle = '#27272a';
        ctx.font = 'bold 26px sans-serif';
        ctx.fillText(`— ${authorName.trim().toUpperCase()}`, 540, 520);

        canvas.toBlob((blob) => resolve(blob), 'image/jpeg', 0.95);
      };
    });
  };

  const handleSendMessageCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guestMessage.trim() || !authorName.trim() || !event) return;

    setGeneratingMessageCard(true);

    try {
      const blob = await generateCardBlob();
      if (!blob) throw new Error('Falha ao processar imagem da mensagem');

      const fileName = `${event.id}/mensagem-${Date.now()}-${Math.random().toString(36).substring(7)}.jpg`;

      const { error: uploadError } = await supabase.storage
        .from('photos')
        .upload(fileName, blob, { contentType: 'image/jpeg' });

      if (uploadError) throw uploadError;

      const { data: publicUrlData } = supabase.storage
        .from('photos')
        .getPublicUrl(fileName);

      const { error: insertError } = await supabase.from('photos').insert({
        event_id: event.id,
        image_url: publicUrlData.publicUrl,
        guest_name: authorName.trim(),
      });
      if (insertError) {
        await supabase.storage.from('photos').remove([fileName]).catch(() => {});
        throw new Error(
          /TESTE_ENCERRADO/.test(insertError.message || '')
            ? 'O teste grátis encerrou (24 horas). Chame a Fot Cabine para contratar o ALL MOMENTS para o seu evento!'
            : insertError.message,
        );
      }

      localStorage.setItem(`msg_sent_${event.id}`, 'true');
      localStorage.setItem(`guest_name_${event.id}`, authorName.trim());
      localStorage.setItem('allmoments_guest_name', authorName.trim());

      setGuestName(authorName.trim());
      setMessageSentSuccess(true);

      setTimeout(() => {
        setMessageSentSuccess(false);
        setGuestMessage('');
        setShowWelcomeMessage(false);
      }, 1200);
    } catch (err: any) {
      console.error(err);
      alert('Erro ao enviar mensagem: ' + err.message);
    } finally {
      setGeneratingMessageCard(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setLimitWarning(null);
    if (e.target.files) {
      const files = Array.from(e.target.files);
      // No teste grátis, o teto é o limite do demo (15 fotos no total).
      const restantes = ehEventoTeste(event)
        ? fotosRestantesTeste(event, fotosNoTeste)
        : 3;
      const maximo = Math.min(3, restantes);
      if (maximo <= 0) {
        setLimitWarning(
          `Limite do teste atingido: ${limiteFotosTeste(event)} fotos. No evento de verdade, fotos ilimitadas — chame a Fot Cabine!`,
        );
        setSelectedFiles([]);
      } else if (files.length > maximo) {
        setLimitWarning(
          ehEventoTeste(event) && restantes < 3
            ? `No teste restam ${restantes} foto(s) de ${limiteFotosTeste(event)}.`
            : 'Limite máximo de 3 fotos por envio.',
        );
        setSelectedFiles(files.slice(0, maximo));
      } else {
        setSelectedFiles(files);
      }
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedFiles.length === 0 || !event || !guestName.trim()) return;
    try {
      localStorage.setItem('allmoments_guest_name', guestName.trim());
      localStorage.setItem(`guest_name_${event.id}`, guestName.trim());
    } catch { /* nome vale neste envio */ }

    setUploading(true);
    setUploadProgress(0);

    const restantes = ehEventoTeste(event)
      ? fotosRestantesTeste(event, fotosNoTeste)
      : 3;
    const filesToUpload = selectedFiles.slice(0, Math.min(3, restantes));
    if (filesToUpload.length === 0) {
      setUploading(false);
      setLimitWarning(
        `Limite do teste atingido: ${limiteFotosTeste(event)} fotos. No evento de verdade, fotos ilimitadas — chame a Fot Cabine!`,
      );
      return;
    }
    let completed = 0;
    let bloqueado: string | null = null;

    for (const file of filesToUpload) {
      try {
        const fileExt = file.name.split('.').pop() || 'jpg';
        const fileName = `${event.id}/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;

        const { error: uploadError } = await supabase.storage
          .from('photos')
          .upload(fileName, file);

        if (uploadError) throw uploadError;

        const { data: publicUrlData } = supabase.storage
          .from('photos')
          .getPublicUrl(fileName);

        const { data: inserted, error: insertError } = await supabase.from('photos').insert({
          event_id: event.id,
          image_url: publicUrlData.publicUrl,
          guest_name: guestName.trim(),
        }).select('id').maybeSingle();
        if (insertError) {
          // Trava do banco (limite/expiração do teste): remove o arquivo
          // órfão do storage e avisa com mensagem clara.
          await supabase.storage.from('photos').remove([fileName]).catch(() => {});
          bloqueado = /TESTE_LIMITE_FOTOS/.test(insertError.message || '')
            ? `Limite do teste atingido: ${limiteFotosTeste(event)} fotos. No evento de verdade, fotos ilimitadas — chame a Fot Cabine!`
            : /TESTE_ENCERRADO/.test(insertError.message || '')
              ? 'O teste grátis encerrou (24 horas). Chame a Fot Cabine para contratar o ALL MOMENTS para o seu evento!'
              : 'Não foi possível enviar esta foto. Tente de novo.';
          break;
        }
        if (desafio && inserted?.id) {
          // Marca a foto como desafio cumprido e limpa o pendente, de forma
          // atômica no banco. Só a primeira foto enviada leva o selo.
          // Sem a migration, falha em silêncio e a foto entra normal.
          try {
            const { data: concluido } = await supabase.rpc('complete_desafio', {
              p_event_id: event.id,
              p_photo_id: inserted.id,
              p_text: desafio,
            });
            if (concluido) {
              setDesafio(null);
              try { sessionStorage.removeItem(`desafio_pendente_${event.id}`); } catch { /* ok */ }
            }
          } catch { /* foto já entrou; selo é detalhe */ }
        }

        completed++;
        if (ehEventoTeste(event)) setFotosNoTeste((n) => n + 1);
        setUploadProgress(Math.round((completed / filesToUpload.length) * 100));
      } catch (err) {
        console.error('Erro ao enviar foto:', err);
      }
    }

    setUploading(false);
    if (bloqueado) setLimitWarning(bloqueado);
    if (completed > 0) {
      // Primeira vez concluída: próximos QRs abrem o feed direto.
      try { localStorage.setItem(`allmoments_qr_envio_${event.id}`, 'true'); } catch { /* ok */ }
      setUploadComplete(true);
    }
    else if (!bloqueado) setLimitWarning('Não foi possível enviar as fotos. Tente de novo.');
  };

  if (loading) {
    return (
      <div className={`${embutido ? 'py-16' : 'min-h-screen'} bg-zinc-950 text-white flex items-center justify-center`}>
        <Loader2 className="animate-spin text-[#FF6600]" size={36} />
      </div>
    );
  }

  if (!event) {
    return (
      <div className={`${embutido ? 'py-16' : 'min-h-screen'} bg-zinc-950 text-white flex flex-col items-center justify-center p-6 text-center`}>
        <Image
          src="/logo-fundo-preto.png"
          alt="FotCabine"
          width={160}
          height={50}
          className="h-10 w-auto object-contain mb-4"
        />
        <h2 className="text-xl font-bold mb-2">Evento não encontrado</h2>
        <p className="text-zinc-500 text-xs font-mono">Por favor, leia o QR Code novamente.</p>
      </div>
    );
  }

  if (testeExpirado(event)) return <TesteEncerrado />;

  return (
    <div className={`${embutido ? '' : 'min-h-screen'} bg-zinc-950 text-white relative flex flex-col justify-between selection:bg-[#FF6600]`}>
      {!embutido && event.bg_image_url && (
        <div
          className="fixed inset-0 bg-cover bg-no-repeat pointer-events-none opacity-20 filter saturate-50 contrast-125 z-0"
          style={{ backgroundImage: `url('${event.bg_image_url}')`, backgroundPosition: posicaoCapaCss(posicaoCapaDe(event)) }}
        />
      )}
      {!embutido && <div className="fixed inset-0 bg-gradient-to-b from-black/85 via-black/60 to-black/90 pointer-events-none z-0" />}

      <canvas ref={canvasRef} style={{ display: 'none' }} />

      {!embutido && (
      <header className="relative z-10 bg-black/90 border-b-4 border-[#FF6600] px-6 py-4 shadow-md backdrop-blur-md">
        <div className="max-w-xl mx-auto flex items-center justify-between">
          <Image
            src="/logo-fundo-preto.png"
            alt="FotCabine"
            width={130}
            height={40}
            className="h-8 w-auto object-contain"
            priority
          />
          <span className="text-[11px] text-[#FF6600] font-mono uppercase tracking-wider">
            {showWelcomeMessage ? 'Livro de Recados' : 'Envio de Fotos'}
          </span>
        </div>
      </header>
      )}

      {showWelcomeMessage ? (
        <main className={`relative z-10 max-w-lg mx-auto w-full ${embutido ? 'px-3 py-5' : 'p-6'} flex-1 flex flex-col justify-center`}>
          <div className="text-center mb-6">
            <h1 className="text-2xl md:text-3xl font-bold font-serif text-white">{event.title}</h1>
            <p className="text-xs text-zinc-300 mt-1">
              Deixe uma mensagem especial para eternizar no álbum do anfitrião!
            </p>
          </div>

          <form
            onSubmit={handleSendMessageCard}
            className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center gap-2 text-[#FF6600] border-b border-zinc-800 pb-2">
              <MessageSquareHeart size={20} />
              <span className="text-xs font-bold uppercase tracking-wider">Recado para os anfitriões</span>
            </div>

            <div>
              <label className="block text-xs uppercase font-medium text-zinc-400 mb-1">Seu Nome</label>
              <input
                type="text"
                required
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                placeholder="Ex: Larissa Oliveira"
                className="w-full bg-black border border-zinc-700 focus:border-[#FF6600] rounded-xl px-4 py-2.5 text-white placeholder-zinc-500 outline-none text-sm transition"
              />
            </div>

            <div>
              <label className="block text-xs uppercase font-medium text-zinc-400 mb-1">Sua Mensagem</label>
              <textarea
                required
                rows={4}
                maxLength={250}
                value={guestMessage}
                onChange={(e) => setGuestMessage(e.target.value)}
                placeholder="Escreva seus votos, carinho e felicitações..."
                className="w-full bg-black border border-zinc-700 focus:border-[#FF6600] rounded-xl p-3 text-white placeholder-zinc-500 outline-none text-sm resize-none transition"
              />
              <span className="text-[10px] text-zinc-500 block text-right mt-0.5">
                {guestMessage.length}/250 caracteres
              </span>
            </div>

            {messageSentSuccess ? (
              <div className="space-y-2">
                <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs py-3 rounded-xl text-center font-medium flex items-center justify-center gap-1.5">
                  <CheckCircle size={16} /> Mensagem gravada no álbum com sucesso!
                </div>
                <button
                  type="button"
                  onClick={() => { if (aoConcluir) aoConcluir(); else window.location.href = `/e/${currentSlug}`; }}
                  className="flex w-full items-center justify-center gap-2 bg-[#FF6600] hover:bg-[#E65C00] text-white py-3 rounded-xl transition text-sm font-bold cursor-pointer"
                >
                  Ver o álbum <ArrowRight size={16} />
                </button>
              </div>
            ) : (
              <div className="space-y-2 pt-2">
                <button
                  type="submit"
                  disabled={generatingMessageCard}
                  className="w-full bg-[#FF6600] hover:bg-[#E65C00] text-white font-semibold py-3.5 rounded-xl transition cursor-pointer flex items-center justify-center gap-2 shadow-lg shadow-[#FF6600]/25 text-sm disabled:opacity-50"
                >
                  {generatingMessageCard ? (
                    <>
                      <Loader2 className="animate-spin" size={18} />
                      Gerando card no álbum...
                    </>
                  ) : (
                    <>
                      <Send size={16} />
                      Enviar Mensagem e Ir para as Fotos
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setShowWelcomeMessage(false)}
                  className="w-full text-zinc-400 hover:text-white py-2 text-xs transition flex items-center justify-center gap-1 cursor-pointer"
                >
                  Pular recado e enviar fotos <ArrowRight size={13} />
                </button>
              </div>
            )}
          </form>
        </main>
      ) : (
        <main className={`relative z-10 max-w-lg mx-auto w-full ${embutido ? 'px-3 py-5' : 'p-6'} flex-1 flex flex-col justify-center`}>
          {!embutido && (
            <a href={`/e/${currentSlug}`} className="mb-4 inline-flex items-center gap-1 text-xs font-semibold text-zinc-300 hover:text-[#FF6600] transition">
              ← Voltar ao álbum
            </a>
          )}
          <div className="text-center mb-6">
            {!embutido && <h1 className="text-2xl md:text-3xl font-bold font-serif text-white">{event.title}</h1>}
            <p className="text-xs text-zinc-400 mt-1">Envie até 3 fotos tiradas na festa para o álbum</p>
            {ehEventoTeste(event) && (
              <p className="mt-3 inline-block bg-[#FF6600]/15 border border-[#FF6600]/50 text-[#FF6600] text-xs font-bold px-4 py-2 rounded-full">
                🧪 Teste grátis • {fotosNoTeste}/{limiteFotosTeste(event)} fotos
              </p>
            )}
            {desafio && (
              <div className="mt-4 bg-[#FF6600]/15 border border-[#FF6600] rounded-2xl px-4 py-3 text-left">
                <p className="text-xs font-black uppercase tracking-widest text-[#FF6600]">🎯 Seu Desafio Surpresa</p>
                <p className="mt-1 text-sm text-white font-semibold">“{desafio}”</p>
                <p className="text-xs text-zinc-400">Envie a foto e ela entra no feed com o selo Desafio cumprido 🏆</p>
              </div>
            )}
          </div>

          {uploadComplete ? (
            <div className="bg-zinc-900 border border-emerald-500/30 rounded-2xl p-8 text-center shadow-2xl space-y-4">
              <CheckCircle className="mx-auto text-emerald-400" size={48} />
              <div>
                <h2 className="text-xl font-bold text-white">Fotos Recebidas!</h2>
                <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">
                  Suas fotos já estão no álbum. Voltando ao álbum atualizado, com sua foto no topo...
                </p>
              </div>
              <button
                type="button"
                onClick={() => { if (voltarTimerRef.current) clearTimeout(voltarTimerRef.current); if (aoConcluir) aoConcluir(); else window.location.href = `/e/${currentSlug}?nova=1`; }}
                className="flex w-full items-center justify-center gap-2 bg-[#FF6600] hover:bg-[#E65C00] text-white py-3.5 rounded-xl transition text-sm font-bold shadow-lg shadow-[#FF6600]/25 cursor-pointer"
              >
                Ver o álbum atualizado <ArrowRight size={16} />
              </button>
              <button
                onClick={() => {
                  if (voltarTimerRef.current) clearTimeout(voltarTimerRef.current);
                  setUploadComplete(false);
                  setSelectedFiles([]);
                  setUploadProgress(0);
                  setLimitWarning(null);
                }}
                className="w-full border border-zinc-700 hover:border-[#FF6600] text-zinc-200 hover:text-white py-3 rounded-xl transition text-xs font-semibold cursor-pointer"
              >
                Enviar outras fotos
              </button>
            </div>
          ) : (
            <form onSubmit={handleUpload} className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 shadow-2xl space-y-5">
              <div>
                <label className="block text-xs uppercase font-medium text-zinc-300 mb-2">Seu nome (aparece no feed)</label>
                <input
                  type="text"
                  required
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="Ex: Larissa Oliveira"
                  maxLength={60}
                  className="w-full bg-black border border-zinc-700 focus:border-[#FF6600] rounded-xl px-4 py-2.5 text-white placeholder-zinc-500 outline-none text-sm transition"
                />
              </div>
              <div>
                <div className="flex justify-between items-center mb-2">
                  <label className="block text-xs uppercase font-medium text-zinc-300">
                    Selecione suas fotos
                  </label>
                  <span className="text-[11px] text-[#FF6600] font-mono">Máx: 3 por envio</span>
                </div>
                
                <label className="border-2 border-dashed border-zinc-700 hover:border-[#FF6600] rounded-xl p-8 flex flex-col items-center justify-center cursor-pointer transition bg-black/40">
                  <UploadCloud className="text-[#FF6600] mb-2" size={42} />
                  <span className="text-sm font-semibold text-zinc-200 text-center">Toque para selecionar da galeria</span>
                  <span className="text-xs text-zinc-500 mt-1">Até 3 fotos em JPEG ou PNG</span>
                  <input
                    type="file"
                    multiple
                    accept="image/*"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
              </div>

              {limitWarning && (
                <p className="text-xs text-amber-400 bg-amber-500/10 border border-amber-500/20 p-2.5 rounded-lg text-center">
                  {limitWarning}
                </p>
              )}

              {selectedFiles.length > 0 && (
                <div className="bg-zinc-800/60 border border-zinc-700 rounded-xl p-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ImageIcon className="text-[#FF6600]" size={18} />
                    <span className="text-xs text-zinc-200">
                      {selectedFiles.length} foto(s) selecionada(s)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedFiles([])}
                    className="text-[11px] text-zinc-400 hover:text-white cursor-pointer"
                  >
                    Limpar
                  </button>
                </div>
              )}

              {uploading && (
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-zinc-400">
                    <span>Enviando fotos...</span>
                    <span className="text-[#FF6600] font-semibold">{uploadProgress}%</span>
                  </div>
                  <div className="w-full bg-black rounded-full h-2.5 overflow-hidden border border-zinc-800">
                    <div
                      className="bg-[#FF6600] h-full transition-all duration-300"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={uploading || selectedFiles.length === 0 || !guestName.trim()}
                className="w-full bg-[#FF6600] hover:bg-[#E65C00] text-white font-semibold py-3.5 rounded-xl transition disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer flex items-center justify-center gap-2 shadow-lg shadow-[#FF6600]/25 text-sm"
              >
                {uploading ? (
                  <>
                    <Loader2 className="animate-spin" size={18} />
                    Enviando fotos...
                  </>
                ) : (
                  `Enviar ${selectedFiles.length > 0 ? `(${selectedFiles.length})` : ''} Fotos`
                )}
              </button>
            </form>
          )}
        </main>
      )}

      {!embutido && (
        <footer className="relative z-10 text-center py-5 text-xs text-zinc-600 border-t border-zinc-900 bg-black/60">
          FotCabine • Plataforma de Eventos
        </footer>
      )}
    </div>
  );
}
