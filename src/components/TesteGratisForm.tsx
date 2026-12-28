'use client';

// Teste grátis de 24 horas do ALL MOMENTS (pedido de Felipe, 28/12/2026):
// a cliente informa nome, WhatsApp e data do evento, e o teste abre na
// hora — até 15 fotos, 3 Desafios Surpresa e álbum de recados com
// marca d'água. O contato fica salvo para a Fot Cabine chamar depois.
import React, { useState } from 'react';
import QRCode from 'qrcode';

interface TesteCriado {
  slug: string;
  caminhoConvidados: string;
  caminhoContratante: string;
  expiraEm: string;
}

function urlAbsoluta(caminho: string): string {
  if (typeof window === 'undefined') return caminho;
  // Na vitrine oficial, os links do álbum vivem no domínio da ADM;
  // em preview/local, ficam no mesmo endereço para conferência.
  if (window.location.hostname === 'allmoments.fotcabine.com.br') {
    return `https://albumonline.fotcabine.com.br${caminho}`;
  }
  return `${window.location.origin}${caminho}`;
}

export default function TesteGratisForm() {
  const [nome, setNome] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [dataEvento, setDataEvento] = useState('');
  const [isca, setIsca] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [teste, setTeste] = useState<TesteCriado | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [copiado, setCopiado] = useState<string | null>(null);

  const hoje = new Date().toISOString().slice(0, 10);

  const abrirTeste = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnviando(true);
    setErro(null);
    try {
      const resposta = await fetch('/api/teste', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nome, whatsapp, dataEvento, site: isca }),
      });
      const dados = await resposta.json().catch(() => ({}));
      if (!resposta.ok) {
        setErro(dados.erro || 'Não foi possível abrir o teste agora. Tente de novo.');
        return;
      }
      setTeste(dados);
      try {
        setQr(await QRCode.toDataURL(urlAbsoluta(`${dados.caminhoConvidados}?enviar=1`), { width: 480, margin: 1 }));
      } catch { /* QR é bônus; os links já estão na tela */ }
    } catch {
      setErro('Não foi possível abrir o teste agora. Confira a conexão e tente de novo.');
    } finally {
      setEnviando(false);
    }
  };

  const copiar = async (texto: string, rotulo: string) => {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(rotulo);
      setTimeout(() => setCopiado(null), 2000);
    } catch { /* link continua visível para copiar na mão */ }
  };

  if (teste) {
    const linkConvidados = urlAbsoluta(teste.caminhoConvidados);
    const linkContratante = urlAbsoluta(teste.caminhoContratante);
    const expira = new Date(teste.expiraEm).toLocaleString('pt-BR', {
      day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
    });
    return (
      <div className="bg-zinc-950 border-2 border-emerald-500/60 rounded-3xl p-7 shadow-2xl">
        <p className="text-4xl">🎉</p>
        <h3 className="mt-2 text-2xl font-black">Seu teste está aberto!</h3>
        <p className="mt-2 text-sm text-zinc-400 leading-relaxed">
          Vale por <strong className="text-white">24 horas</strong> (até {expira}), com até{' '}
          <strong className="text-white">15 fotos</strong> e <strong className="text-white">3 Desafios Surpresa</strong>.
          Guarde os dois links abaixo — a Fot Cabine também vai te chamar no WhatsApp.
        </p>

        <div className="mt-6 space-y-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#FF6600]">1. Link dos convidados (o do QR Code)</p>
            <p className="mt-1 text-xs text-zinc-500">É esse que seus convidados abrem para postar, curtir e comentar.</p>
            <div className="mt-2 flex gap-2">
              <input readOnly value={linkConvidados} className="flex-1 min-w-0 bg-black border border-zinc-700 rounded-xl px-3 py-2.5 text-xs text-zinc-200" />
              <button type="button" onClick={() => copiar(linkConvidados, 'convidados')} className="shrink-0 bg-[#FF6600] hover:bg-[#ff7a26] text-black text-sm font-bold px-4 rounded-xl cursor-pointer">
                {copiado === 'convidados' ? 'Copiado!' : 'Copiar'}
              </button>
            </div>
            {qr && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={qr} alt="QR Code do seu teste ALL MOMENTS" className="mt-3 w-40 h-40 rounded-2xl bg-white p-2" />
            )}
            <a href={linkConvidados} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block bg-[#FF6600] hover:bg-[#ff7a26] text-black font-bold px-6 py-3 rounded-full text-sm">
              Abrir meu teste agora
            </a>
          </div>

          <div className="border-t border-zinc-800 pt-4">
            <p className="text-xs font-bold uppercase tracking-wider text-[#FF6600]">2. Seu link exclusivo (não compartilhe)</p>
            <p className="mt-1 text-xs text-zinc-500">
              Só você vê tudo, modera e baixa o álbum de recados em PDF (no teste, com marca d&apos;água Fot Cabine).
            </p>
            <div className="mt-2 flex gap-2">
              <input readOnly value={linkContratante} className="flex-1 min-w-0 bg-black border border-zinc-700 rounded-xl px-3 py-2.5 text-xs text-zinc-200" />
              <button type="button" onClick={() => copiar(linkContratante, 'contratante')} className="shrink-0 border border-[#FF6600] text-[#FF6600] hover:bg-[#FF6600] hover:text-black text-sm font-bold px-4 rounded-xl cursor-pointer">
                {copiado === 'contratante' ? 'Copiado!' : 'Copiar'}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={abrirTeste} className="bg-zinc-950 border-2 border-[#FF6600] rounded-3xl p-7 shadow-2xl shadow-[#FF6600]/20">
      <h3 className="text-2xl font-black">Abra seu teste agora</h3>
      <p className="mt-1 text-sm text-zinc-400">Sem pagar nada. A gente só pede seus dados para te acompanhar no teste.</p>
      <div className="mt-5 space-y-4">
        <div>
          <label htmlFor="teste-nome" className="block text-xs uppercase font-medium text-zinc-400 mb-1.5">Seu nome</label>
          <input
            id="teste-nome"
            required
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Ex: Mariana Silva"
            maxLength={80}
            autoComplete="name"
            className="w-full bg-black border border-zinc-700 focus:border-[#FF6600] rounded-xl px-4 py-3 text-sm text-white outline-none"
          />
        </div>
        <div>
          <label htmlFor="teste-whatsapp" className="block text-xs uppercase font-medium text-zinc-400 mb-1.5">Seu WhatsApp</label>
          <input
            id="teste-whatsapp"
            required
            value={whatsapp}
            onChange={(e) => setWhatsapp(e.target.value)}
            placeholder="(21) 99999-9999"
            inputMode="tel"
            autoComplete="tel"
            className="w-full bg-black border border-zinc-700 focus:border-[#FF6600] rounded-xl px-4 py-3 text-sm text-white outline-none"
          />
        </div>
        <div>
          <label htmlFor="teste-data" className="block text-xs uppercase font-medium text-zinc-400 mb-1.5">Data do seu evento</label>
          <input
            id="teste-data"
            required
            type="date"
            min={hoje}
            value={dataEvento}
            onChange={(e) => setDataEvento(e.target.value)}
            className="w-full bg-black border border-zinc-700 focus:border-[#FF6600] rounded-xl px-4 py-3 text-sm text-white outline-none [color-scheme:dark]"
          />
        </div>
        {/* Isca anti-robô: invisível para pessoas. */}
        <input
          type="text"
          value={isca}
          onChange={(e) => setIsca(e.target.value)}
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          className="hidden"
        />
        {erro && (
          <p className="text-sm text-red-300 bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3">{erro}</p>
        )}
        <button
          type="submit"
          disabled={enviando}
          className="w-full bg-[#FF6600] hover:bg-[#ff7a26] text-black font-black px-6 py-3.5 rounded-full cursor-pointer disabled:opacity-50"
        >
          {enviando ? 'Abrindo seu teste...' : 'Quero testar grátis por 24 horas'}
        </button>
        <p className="text-[11px] text-zinc-500 text-center">
          Um teste ativo por WhatsApp. Seus dados ficam só com a Fot Cabine, para a gente te chamar sobre o seu evento.
        </p>
      </div>
    </form>
  );
}
