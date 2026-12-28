// ALL MOMENTS — Álbum digital de recados (PDF da contratante)
// Pedido de Felipe (28/12/2026): além do ZIP com as fotos soltas, a
// contratante baixa um álbum em PDF com as fotos e os comentários como
// recados — nome de quem comentou + texto, mensagens-balão como páginas de
// recado, selo discreto nas fotos de desafio e contagem de curtidas.
// Gera no navegador com jsPDF (já era dependência do projeto, usado no
// painel para o display 10x15) — nenhuma biblioteca nova.
// Fotos e comentários ocultos (moderação) ficam FORA do álbum.
// Foto sempre LIMPA no álbum (decisão de Felipe, 28/12/2026): nenhum
// balão/etiqueta de local sobre a imagem — não existe campo de local
// preenchido por ninguém. Sobre a foto, só o selo discreto de desafio.

import { deslocamentoCover, type PosicaoFotoCapa } from './fotoCapa';
import { LOGO_FUNDO_ESCURO } from './logos';

export interface AlbumPhoto {
  id: string;
  image_url: string;
  guest_name?: string | null;
  hidden?: boolean | null;
  challenge_done?: boolean | null;
  challenge_text?: string | null;
  created_at?: string | null;
}

export interface AlbumComment {
  id: string;
  photo_id: string;
  guest_name: string;
  comment: string;
  hidden?: boolean | null;
  created_at?: string | null;
}

export interface AlbumLike {
  photo_id: string;
}

export interface LoadedImage {
  dataUrl: string;
  width: number;
  height: number;
}

export type ImageLoader = (url: string) => Promise<LoadedImage | null>;

const isMessageCard = (p: AlbumPhoto) =>
  typeof p.image_url === 'string' && p.image_url.includes('/mensagem-');

// jsPDF (Helvetica) é Latin-1: mantém acentos do português, remove emojis
// e troca aspas curvas por retas para não quebrar o texto.
function textoPdf(s: string): string {
  return (s || '')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/…/g, '...')
    .replace(/[^\x00-\xFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatarData(eventDate?: string | null): string {
  if (!eventDate) return '';
  const m = String(eventDate).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[3]}/${m[2]}/${m[1]}`;
  return textoPdf(String(eventDate));
}

// Carrega a imagem no navegador e reduz para no máximo 1200px (JPEG),
// para o PDF não ficar gigante com dezenas de fotos.
export const carregarImagemNavegador: ImageLoader = (url) =>
  new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const max = 1200;
        const escala = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.max(1, Math.round(img.naturalWidth * escala));
        const h = Math.max(1, Math.round(img.naturalHeight * escala));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(null);
        ctx.drawImage(img, 0, 0, w, h);
        // PNG preserva a transparência (logo sem fundo); foto vai em JPEG.
        const isPng = /\.png(\?|$)/i.test(url);
        resolve({
          dataUrl: isPng ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.85),
          width: w,
          height: h,
        });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });

const PRETO: [number, number, number] = [10, 10, 10];
const LARANJA: [number, number, number] = [255, 102, 0];
const BRANCO: [number, number, number] = [255, 255, 255];
const CINZA: [number, number, number] = [161, 161, 170];
const OURO: [number, number, number] = [212, 160, 23];

export async function gerarAlbumRecadosPdf(opts: {
  titulo: string;
  dataEvento?: string | null;
  photos: AlbumPhoto[];
  comments: AlbumComment[];
  likes: AlbumLike[];
  logoUrl?: string;
  // Mesma foto de fundo da página do álbum (events.bg_image_url):
  // noivos, debutante, aniversariante ou logo do corporativo.
  capaUrl?: string | null;
  /** Ponto focal da foto de capa (0–100); padrão centro-superior 50/30. */
  capaPosicao?: Partial<PosicaoFotoCapa> | null;
  carregarImagem?: ImageLoader;
  // Teste grátis: marca d'água Fot Cabine em todas as páginas.
  // Evento pago sai sem marca d'água.
  marcaDagua?: boolean;
}): Promise<Blob> {
  const { default: jsPDF } = await import('jspdf');
  const carregar = opts.carregarImagem || carregarImagemNavegador;

  // Ocultos fora do álbum; ordem cronológica (como a festa aconteceu).
  const photos = opts.photos
    .filter((p) => !p.hidden)
    .slice()
    .sort((a, b) => String(a.created_at || '').localeCompare(String(b.created_at || '')));
  const comments = opts.comments.filter((c) => !c.hidden);
  const curtidas = (id: string) => opts.likes.filter((l) => l.photo_id === id).length;

  const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
  const W = 210;
  const H = 297;
  const M = 16; // margem

  const fundo = () => {
    pdf.setFillColor(...PRETO);
    pdf.rect(0, 0, W, H, 'F');
    pdf.setFillColor(...LARANJA);
    pdf.rect(0, 0, W, 4, 'F');
    pdf.rect(0, H - 4, W, 4, 'F');
  };

  // Sem número de páginas no álbum (pedido de Felipe, 28/12/2026).
  const rodape = () => {
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    pdf.setTextColor(...CINZA);
    pdf.text('ALL MOMENTS - todos os momentos, reunidos para você', M, H - 10);
  };

  const novaPagina = () => {
    pdf.addPage();
    fundo();
  };

  // Selo discreto de desafio cumprido: medalha dourada pequena no canto
  // superior direito da foto (mesmo espírito do feed: o selo é o detalhe).
  const formatoImg = (img: LoadedImage) =>
    img.dataUrl.startsWith('data:image/png') ? 'PNG' : 'JPEG';

  const seloDesafio = (x: number, y: number) => {
    const r = 7;
    pdf.setFillColor(...OURO);
    pdf.setDrawColor(138, 97, 8);
    pdf.circle(x, y, r, 'FD');
    pdf.setFillColor(243, 210, 122);
    pdf.circle(x, y, r - 1.6, 'F');
    pdf.setTextColor(92, 61, 2);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(4.2);
    pdf.text('DESAFIO', x, y - 0.6, { align: 'center' });
    pdf.text('CUMPRIDO', x, y + 2.2, { align: 'center' });
  };

  // ---------- Capa ----------
  // Foto de fundo do evento (a mesma da página do álbum) em tela cheia,
  // com véu escuro para o texto ler bem. Sem foto de capa, fundo preto.
  // Sem contadores de fotos/mensagens/recados (pedido de Felipe).
  const capa = opts.capaUrl ? await carregar(opts.capaUrl) : null;
  // Páginas do álbum são pretas: logo sem fundo de letras brancas.
  const logo = await carregar(opts.logoUrl || LOGO_FUNDO_ESCURO);
  if (capa) {
    pdf.setFillColor(...PRETO);
    pdf.rect(0, 0, W, H, 'F');
    const escala = Math.max(W / capa.width, H / capa.height);
    const iw = capa.width * escala;
    const ih = capa.height * escala;
    const { dx, dy } = deslocamentoCover(W, H, iw, ih, opts.capaPosicao);
    pdf.addImage(capa.dataUrl, formatoImg(capa), dx, dy, iw, ih);
    // Véu escuro sobre a foto inteira + reforço na faixa do texto.
    const g = pdf as unknown as {
      GState: new (o: { opacity: number }) => unknown;
      setGState: (s: unknown) => void;
    };
    g.setGState(new g.GState({ opacity: 0.45 }));
    pdf.setFillColor(0, 0, 0);
    pdf.rect(0, 0, W, H, 'F');
    // Degradê em faixas para a faixa do texto não ter corte seco.
    for (let i = 0; i < 28; i++) {
      g.setGState(new g.GState({ opacity: (i / 27) * 0.62 }));
      pdf.rect(0, H - 150 + i * (150 / 28), W, 150 / 28 + 0.2, 'F');
    }
    g.setGState(new g.GState({ opacity: 1 }));
    pdf.setFillColor(...LARANJA);
    pdf.rect(0, 0, W, 4, 'F');
    pdf.rect(0, H - 4, W, 4, 'F');
  } else {
    fundo();
  }
  if (logo) {
    const lw = capa ? 64 : 92;
    const lh = (logo.height / logo.width) * lw;
    pdf.addImage(logo.dataUrl, formatoImg(logo), (W - lw) / 2, capa ? 16 : 34, lw, lh);
  }
  let y = capa ? H - 92 : logo ? 34 + (logo.height / logo.width) * 92 + 16 : 90;
  pdf.setTextColor(...LARANJA);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(13);
  pdf.text('A L L   M O M E N T S', W / 2, y, { align: 'center' });
  y += 14;
  pdf.setTextColor(...BRANCO);
  pdf.setFontSize(26);
  const tituloLinhas = pdf.splitTextToSize(textoPdf(opts.titulo) || 'Nosso evento', W - M * 2);
  pdf.text(tituloLinhas, W / 2, y, { align: 'center' });
  y += tituloLinhas.length * 11 + 4;
  const data = formatarData(opts.dataEvento);
  if (data) {
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(13);
    pdf.setTextColor(228, 228, 231);
    pdf.text(data, W / 2, y, { align: 'center' });
    y += 12;
  }
  y += 4;
  pdf.setFont('helvetica', 'italic');
  pdf.setFontSize(12);
  pdf.setTextColor(...BRANCO);
  pdf.text('Diferentes olhares. Uma só história.', W / 2, y, { align: 'center' });
  rodape();

  // ---------- Páginas de fotos e recados ----------
  for (const photo of photos) {
    const recados = comments
      .filter((c) => c.photo_id === photo.id)
      .slice()
      .sort((a, b) => String(a.created_at || '').localeCompare(String(b.created_at || '')));
    const img = await carregar(photo.image_url);

    novaPagina();
    let cy = 18;

    if (isMessageCard(photo)) {
      pdf.setTextColor(...LARANJA);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(12);
      pdf.text(textoPdf(`Recado de ${photo.guest_name || 'Convidado'}`), W / 2, cy, {
        align: 'center',
      });
      cy += 8;
    }

    if (img) {
      const maxW = W - M * 2;
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(10.5);
      const linhasRecados = recados.reduce(
        (acc, c) => acc + pdf.splitTextToSize(textoPdf(c.comment), maxW - 14).length + 2,
        0,
      );
      const maxH = isMessageCard(photo) ? 205 : linhasRecados > 14 ? 118 : 158;
      const escala = Math.min(maxW / img.width, maxH / img.height);
      const iw = img.width * escala;
      const ih = img.height * escala;
      const ix = (W - iw) / 2;
      pdf.setDrawColor(...LARANJA);
      pdf.setLineWidth(0.6);
      pdf.rect(ix - 1.2, cy - 1.2, iw + 2.4, ih + 2.4, 'S');
      pdf.addImage(img.dataUrl, formatoImg(img), ix, cy, iw, ih);
      if (photo.challenge_done) seloDesafio(ix + iw - 4, cy + 4);
      cy += ih + 10;
    } else {
      pdf.setDrawColor(...CINZA);
      pdf.setLineWidth(0.4);
      pdf.rect(M, cy, W - M * 2, 90, 'S');
      pdf.setTextColor(...CINZA);
      pdf.setFont('helvetica', 'italic');
      pdf.setFontSize(11);
      pdf.text('Foto disponível no arquivo ZIP', W / 2, cy + 47, { align: 'center' });
      cy += 100;
    }

    if (!isMessageCard(photo)) {
      pdf.setTextColor(...BRANCO);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(12);
      pdf.text(textoPdf(`Foto de ${photo.guest_name || 'Convidado'}`), M, cy);
      const n = curtidas(photo.id);
      if (n > 0) {
        pdf.setTextColor(...LARANJA);
        pdf.setFontSize(11);
        pdf.text(`${n} ${n === 1 ? 'curtida' : 'curtidas'}`, W - M, cy, { align: 'right' });
      }
      cy += 7;
      if (photo.challenge_done) {
        pdf.setTextColor(...OURO);
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(10);
        pdf.text(
          textoPdf(
            photo.challenge_text
              ? `Desafio cumprido: ${photo.challenge_text}`
              : 'Desafio cumprido',
          ),
          M,
          cy,
        );
        cy += 8;
      }
    }

    // Comentários como recados: texto sempre DENTRO do cartão, com
    // margem interna; comentário longo continua em nova página.
    for (const c of recados) {
      const cardW = W - M * 2;
      const padX = 7; // margem interna (esquerda/direita)
      const nome = textoPdf(c.guest_name || 'Convidado');
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(10.5);
      const linhas: string[] = pdf.splitTextToSize(textoPdf(c.comment), cardW - padX * 2);
      const alturaLinha = 5.1;
      let restante = linhas.slice();
      let primeira = true;
      while (restante.length > 0) {
        const cabecalho = primeira ? 8.5 : 8.5;
        const disponivel = H - 18 - cy;
        const maxLinhas = Math.floor((disponivel - cabecalho - 4.5) / alturaLinha);
        if (maxLinhas < 1) {
          rodape();
          novaPagina();
          cy = 20;
          pdf.setTextColor(...CINZA);
          pdf.setFont('helvetica', 'italic');
          pdf.setFontSize(10);
          pdf.text('Recados (continuação)', M, cy);
          cy += 9;
          continue;
        }
        const bloco = restante.slice(0, maxLinhas);
        restante = restante.slice(maxLinhas);
        const altura = cabecalho + bloco.length * alturaLinha + 4.5;
        pdf.setFillColor(24, 24, 27);
        pdf.roundedRect(M, cy, cardW, altura, 3, 3, 'F');
        pdf.setFillColor(...LARANJA);
        pdf.rect(M, cy, 1.6, altura, 'F');
        pdf.setTextColor(...LARANJA);
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(10.5);
        const nomeLinhas: string[] = pdf.splitTextToSize(
          primeira ? nome : `${nome} (continuação)`,
          cardW - padX * 2,
        );
        pdf.text(nomeLinhas[0], M + padX, cy + 6.2);
        pdf.setTextColor(...BRANCO);
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(10.5);
        bloco.forEach((linha, i) => {
          pdf.text(linha, M + padX, cy + cabecalho + 3.6 + i * alturaLinha);
        });
        cy += altura + 5;
        primeira = false;
        if (restante.length > 0) {
          rodape();
          novaPagina();
          cy = 20;
          pdf.setTextColor(...CINZA);
          pdf.setFont('helvetica', 'italic');
          pdf.setFontSize(10);
          pdf.text('Recados (continuação)', M, cy);
          cy += 9;
        }
      }
    }

    rodape();
  }

  // ---------- Contracapa ----------
  novaPagina();
  const logo2 = logo;
  if (logo2) {
    const lw = 70;
    pdf.addImage(logo2.dataUrl, formatoImg(logo2), (W - lw) / 2, 92, lw, (logo2.height / logo2.width) * lw);
  }
  pdf.setTextColor(...BRANCO);
  pdf.setFont('helvetica', 'italic');
  pdf.setFontSize(14);
  pdf.text('Diferentes olhares. Uma só história.', W / 2, 196, { align: 'center' });
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10);
  pdf.setTextColor(...CINZA);
  pdf.text('allmoments.fotcabine.com.br', W / 2, 208, { align: 'center' });
  rodape();

  // Marca d'água do teste grátis: logo Fot Cabine diagonal e repetida,
  // translúcida, em TODAS as páginas (capa, fotos, recados e
  // contracapa), sem cobrir o conteúdo. Sem logo carregada, texto.
  if (opts.marcaDagua) {
    const g = pdf as unknown as {
      GState: new (o: { opacity: number }) => unknown;
      setGState: (s: unknown) => void;
    };
    const totalPaginas = pdf.getNumberOfPages();
    for (let pagina = 1; pagina <= totalPaginas; pagina++) {
      pdf.setPage(pagina);
      g.setGState(new g.GState({ opacity: 0.13 }));
      if (logo) {
        const lw = 86;
        const lh = (logo.height / logo.width) * lw;
        for (const cy of [52, 148, 244]) {
          pdf.addImage(
            logo.dataUrl,
            formatoImg(logo),
            (W - lw) / 2,
            cy - lh / 2,
            lw,
            lh,
            undefined,
            'FAST',
            -24,
          );
        }
      }
      pdf.setTextColor(...LARANJA);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(15);
      for (const cy of [100, 196]) {
        pdf.text('ALL MOMENTS • TESTE GRÁTIS • FOT CABINE', W / 2, cy, {
          align: 'center',
          angle: 24,
        });
      }
      g.setGState(new g.GState({ opacity: 1 }));
    }
  }

  return pdf.output('blob');
}
