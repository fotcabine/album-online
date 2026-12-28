// ALL MOMENTS — cards de mesa personalizados, gerados pelo sistema.
// Pedido de Felipe (28/12/2026): a cliente não precisa criar arte;
// ela informa nomes/título, data e foto de fundo, e o sistema monta
// os cards a partir deste modelo Fot Cabine preto e laranja.
// PDF A4 com 4 cards (2 x 2), tamanho nominal 10x15 e marcas de corte.
// No teste grátis, cada card sai com marca d'água discreta.

import QRCode from 'qrcode';
import { carregarImagemNavegador, type ImageLoader, type LoadedImage } from './albumRecados';

export type ModeloCard =
  | 'preto-laranja' | 'claro-elegante' | 'foto-cheia' | 'minimalista'
  | 'casamento-romantico' | 'quinze-anos-glam' | 'aniversario-divertido'
  | 'corporativo' | 'formatura';

// Biblioteca de modelos por tipo de evento (ideia pedida por Felipe em
// 28/12/2026; arte e frases próprias Fot Cabine). Cada modelo traz uma
// frase curta de convite; a linha "sem baixar app" entra em todos.
export const MODELOS_CARDS: { id: ModeloCard; nome: string; descricao: string; frase: string }[] = [
  { id: 'preto-laranja', nome: 'Preto e Laranja', descricao: 'Identidade Fot Cabine', frase: 'Aponte a câmera e entre na rede social da festa!' },
  { id: 'casamento-romantico', nome: 'Casamento Romântico', descricao: 'Floral e serifado suave', frase: 'O amor está no ar... e nas suas fotos!' },
  { id: 'quinze-anos-glam', nome: '15 Anos Glam', descricao: 'Brilho, dourado e rosa', frase: 'Entra no feed da debutante!' },
  { id: 'aniversario-divertido', nome: 'Aniversário Divertido', descricao: 'Confetes coloridos', frase: 'Você é o fotógrafo oficial da festa!' },
  { id: 'corporativo', nome: 'Corporativo', descricao: 'Limpo e profissional', frase: 'Registre os melhores momentos do nosso encontro' },
  { id: 'formatura', nome: 'Formatura', descricao: 'Preto e dourado acadêmico', frase: 'Essa conquista merece todos os olhares!' },
  { id: 'claro-elegante', nome: 'Claro Elegante', descricao: 'Ideal para casamento', frase: 'Compartilhe o seu olhar deste dia tão especial' },
  { id: 'foto-cheia', nome: 'Foto Cheia', descricao: 'Sua foto em destaque', frase: 'Aponte a câmera e entre na rede social da festa!' },
  { id: 'minimalista', nome: 'Minimalista', descricao: 'Branco e preto, direto', frase: 'Aponte a câmera e poste suas fotos' },
];

export interface CardsMesasOpts {
  modelo?: ModeloCard;
  titulo: string;
  dataEvento?: string | null;
  albumUrl: string;
  fotoFundoUrl?: string | null;
  logoUrl?: string;
  marcaDagua?: boolean;
  carregarImagem?: ImageLoader;
}

const PRETO: [number, number, number] = [10, 10, 10];
const LARANJA: [number, number, number] = [255, 102, 0];
const BRANCO: [number, number, number] = [255, 255, 255];
const CINZA: [number, number, number] = [212, 212, 216];

// jsPDF (Helvetica) é Latin-1: mantém acentos, remove emojis.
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
  if (!m) return textoPdf(String(eventDate));
  const data = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12);
  return data.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

function formatoImg(img: LoadedImage) {
  return img.dataUrl.startsWith('data:image/png') ? 'PNG' : 'JPEG';
}

export async function gerarCardsMesasPdf(opts: CardsMesasOpts): Promise<Blob> {
  const { default: jsPDF } = await import('jspdf');
  const carregar = opts.carregarImagem || carregarImagemNavegador;

  const [foto, logo, qrDataUrl] = await Promise.all([
    opts.fotoFundoUrl ? carregar(opts.fotoFundoUrl) : Promise.resolve(null),
    carregar(opts.logoUrl || '/logo-fotcabine-transparente.png'),
    QRCode.toDataURL(opts.albumUrl, {
      width: 900,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#000000', light: '#ffffff' },
    }),
  ]);

  const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
  const paginaW = 210;
  const paginaH = 297;

  // Quatro cards por A4. 100 x 148,5 mm é o maior 10x15 nominal que
  // cabe em 2 x 2 sem sangria; as marcas indicam o corte final.
  const cardW = 100;
  const cardH = 148.5;
  const origemX = (paginaW - cardW * 2) / 2;
  const origemY = 0;

  const titulo = textoPdf(opts.titulo || 'Nosso evento');
  const data = formatarData(opts.dataEvento);
  const instrucao =
    MODELOS_CARDS.find((m) => m.id === (opts.modelo || 'preto-laranja'))?.frase ||
    'Aponte a câmera e entre na rede social da festa!';

  const opacidade = (valor: number) => {
    const g = pdf as unknown as {
      GState: new (o: { opacity: number }) => unknown;
      setGState: (s: unknown) => void;
    };
    g.setGState(new g.GState({ opacity: valor }));
  };

  const imagemCobrir = (
    img: LoadedImage,
    x: number,
    y: number,
    w: number,
    h: number,
  ) => {
    const escala = Math.max(w / img.width, h / img.height);
    const iw = img.width * escala;
    const ih = img.height * escala;
    // Recorta na faixa do card: sem clipping, foto paisagem vazaria
    // para a área do QR Code.
    pdf.saveGraphicsState();
    pdf.rect(x, y, w, h, null);
    pdf.clip();
    pdf.discardPath();
    pdf.addImage(img.dataUrl, formatoImg(img), x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
    pdf.restoreGraphicsState();
  };

  const marcaDagua = (x: number, y: number, corTexto: [number,number,number] = BRANCO) => {
    if (!opts.marcaDagua) return;
    opacidade(0.16);
    if (logo) {
      const lw = 58;
      const lh = (logo.height / logo.width) * lw;
      pdf.addImage(logo.dataUrl, formatoImg(logo), x + (cardW - lw) / 2, y + 54, lw, lh);
    }
    pdf.setTextColor(...corTexto);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    pdf.text('TESTE ALL MOMENTS', x + cardW / 2, y + 104, {
      align: 'center',
      angle: 24,
    });
    opacidade(1);
  };

  const desenharPretoLaranja = (x: number, y: number) => {
    // Fundo preto e faixa superior com a foto escolhida pela cliente.
    pdf.setFillColor(...PRETO);
    pdf.rect(x, y, cardW, cardH, 'F');

    const fotoH = 43;
    if (foto) {
      imagemCobrir(foto, x, y, cardW, fotoH);
      opacidade(0.38);
      pdf.setFillColor(0, 0, 0);
      pdf.rect(x, y, cardW, fotoH, 'F');
      opacidade(1);
    } else {
      pdf.setFillColor(24, 24, 27);
      pdf.rect(x, y, cardW, fotoH, 'F');
      pdf.setFillColor(...LARANJA);
      pdf.circle(x + 14, y + 14, 18, 'F');
      pdf.circle(x + cardW - 10, y + 38, 14, 'F');
    }

    pdf.setFillColor(...LARANJA);
    pdf.rect(x, y + fotoH, cardW, 1.4, 'F');

    pdf.setTextColor(...LARANJA);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.2);
    pdf.text('A L L   M O M E N T S', x + cardW / 2, y + 10, { align: 'center' });

    pdf.setTextColor(...BRANCO);
    pdf.setFont('helvetica', 'bold');
    const tamanhoTitulo = titulo.length > 42 ? 13 : titulo.length > 28 ? 15 : 18;
    pdf.setFontSize(tamanhoTitulo);
    const linhasTitulo = pdf.splitTextToSize(titulo, cardW - 14).slice(0, 2);
    pdf.text(linhasTitulo, x + cardW / 2, y + 19, {
      align: 'center',
      lineHeightFactor: 1.05,
    });

    if (data) {
      pdf.setTextColor(255, 190, 140);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.5);
      pdf.text(data, x + cardW / 2, y + 38.5, { align: 'center' });
    }

    pdf.setTextColor(...BRANCO);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10.5);
    pdf.text(
      pdf.splitTextToSize(instrucao, cardW - 16),
      x + cardW / 2,
      y + 52,
      { align: 'center', lineHeightFactor: 1.12 },
    );

    // Marca d'água atrás do QR: visível no card, sem prejudicar a leitura.
    marcaDagua(x, y);

    // QR em placa branca para leitura rápida mesmo com pouca luz.
    const qr = 43;
    const qrX = x + (cardW - qr) / 2;
    const qrY = y + 68;
    pdf.setFillColor(...BRANCO);
    pdf.roundedRect(qrX - 2.2, qrY - 2.2, qr + 4.4, qr + 4.4, 2.5, 2.5, 'F');
    pdf.addImage(qrDataUrl, 'PNG', qrX, qrY, qr, qr);

    pdf.setTextColor(...CINZA);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.3);
    pdf.text('Sem baixar app • comente e curta as fotos', x + cardW / 2, y + 118, {
      align: 'center',
    });

    if (logo) {
      const lw = 24;
      const lh = (logo.height / logo.width) * lw;
      pdf.addImage(logo.dataUrl, formatoImg(logo), x + (cardW - lw) / 2, y + 121.5, lw, lh);
    }

    pdf.setTextColor(161, 161, 170);
    pdf.setFontSize(6.2);
    pdf.text('Fot Cabine • todos os momentos, reunidos para você', x + cardW / 2, y + cardH - 4.2, {
      align: 'center',
    });
  };

  const OURO: [number, number, number] = [176, 141, 87];
  const ESCURO: [number, number, number] = [35, 32, 28];

  const placaQr = (cx: number, qrY: number, qr: number, borda?: [number,number,number]) => {
    const qrX = cx - qr / 2;
    pdf.setFillColor(...BRANCO);
    pdf.roundedRect(qrX - 2.2, qrY - 2.2, qr + 4.4, qr + 4.4, 2.5, 2.5, 'F');
    if (borda) {
      pdf.setDrawColor(...borda);
      pdf.setLineWidth(0.35);
      pdf.roundedRect(qrX - 2.2, qrY - 2.2, qr + 4.4, qr + 4.4, 2.5, 2.5, 'S');
    }
    pdf.addImage(qrDataUrl, 'PNG', qrX, qrY, qr, qr);
  };

  // Logo completa original sempre sobre faixa preta nos modelos claros,
  // para não alterar a arte.
  const faixaLogo = (x: number, y: number) => {
    pdf.setFillColor(...PRETO);
    pdf.rect(x, y + cardH - 17, cardW, 17, 'F');
    if (logo) {
      const lw = 18;
      const lh = (logo.height / logo.width) * lw;
      pdf.addImage(logo.dataUrl, formatoImg(logo), x + (cardW - lw) / 2, y + cardH - 17 + (17 - lh) / 2, lw, lh);
    }
  };

  const tituloCentral = (x: number, yTitulo: number, cor: [number,number,number], fonte = 'helvetica') => {
    pdf.setTextColor(...cor);
    pdf.setFont(fonte, 'bold');
    const tam = titulo.length > 42 ? 13 : titulo.length > 28 ? 15 : 18;
    pdf.setFontSize(tam);
    pdf.text(pdf.splitTextToSize(titulo, cardW - 14).slice(0, 2), x + cardW / 2, yTitulo, {
      align: 'center', lineHeightFactor: 1.05,
    });
  };

  const desenharClaroElegante = (x: number, y: number) => {
    pdf.setFillColor(250, 247, 240);
    pdf.rect(x, y, cardW, cardH, 'F');
    pdf.setDrawColor(...OURO);
    pdf.setLineWidth(0.4);
    pdf.rect(x + 3, y + 3, cardW - 6, cardH - 20, 'S');
    if (foto) imagemCobrir(foto, x + 6, y + 6, cardW - 12, 34);
    pdf.setTextColor(...OURO);
    pdf.setFont('times', 'bold');
    pdf.setFontSize(7.5);
    pdf.text('A L L   M O M E N T S', x + cardW / 2, y + 46, { align: 'center' });
    tituloCentral(x, y + 54, ESCURO, 'times');
    if (data) {
      pdf.setTextColor(...OURO);
      pdf.setFont('times', 'italic');
      pdf.setFontSize(9);
      pdf.text(data, x + cardW / 2, y + 62, { align: 'center' });
    }
    pdf.setTextColor(90, 82, 70);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.6);
    pdf.text(pdf.splitTextToSize(instrucao, cardW - 18), x + cardW / 2, y + 69, {
      align: 'center', lineHeightFactor: 1.12,
    });
    marcaDagua(x, y, OURO);
    placaQr(x + cardW / 2, y + 80, 36, OURO);
    pdf.setTextColor(120, 110, 95);
    pdf.setFontSize(7);
    pdf.text('Sem baixar app • comente e curta as fotos', x + cardW / 2, y + 122, { align: 'center' });
    faixaLogo(x, y);
  };

  const desenharFotoCheia = (x: number, y: number) => {
    pdf.setFillColor(...PRETO);
    pdf.rect(x, y, cardW, cardH, 'F');
    if (foto) {
      imagemCobrir(foto, x, y, cardW, cardH);
    } else {
      pdf.setFillColor(24, 24, 27);
      pdf.rect(x, y, cardW, cardH, 'F');
      pdf.setFillColor(...LARANJA);
      pdf.circle(x + 16, y + 30, 24, 'F');
      pdf.circle(x + cardW - 8, y + 90, 18, 'F');
    }
    // Véu escuro para leitura do texto sobre a foto.
    opacidade(0.45);
    pdf.setFillColor(0, 0, 0);
    pdf.rect(x, y, cardW, 52, 'F');
    pdf.rect(x, y + cardH - 20, cardW, 20, 'F');
    opacidade(1);
    pdf.setTextColor(...LARANJA);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.2);
    pdf.text('A L L   M O M E N T S', x + cardW / 2, y + 10, { align: 'center' });
    tituloCentral(x, y + 19, BRANCO);
    if (data) {
      pdf.setTextColor(255, 214, 178);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.5);
      pdf.text(data, x + cardW / 2, y + 34, { align: 'center' });
    }
    marcaDagua(x, y);
    // QR em cartão branco no centro.
    const cartaoY = y + 58;
    pdf.setFillColor(...BRANCO);
    pdf.roundedRect(x + 14, cartaoY, cardW - 28, 66, 3, 3, 'F');
    placaQr(x + cardW / 2, cartaoY + 4, 38);
    pdf.setTextColor(40, 40, 46);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.8);
    pdf.text(pdf.splitTextToSize(instrucao, cardW - 36), x + cardW / 2, cartaoY + 48, {
      align: 'center', lineHeightFactor: 1.1,
    });
    if (logo) {
      const lw = 19;
      const lh = (logo.height / logo.width) * lw;
      pdf.addImage(logo.dataUrl, formatoImg(logo), x + (cardW - lw) / 2, y + cardH - 20 + (20 - lh) / 2, lw, lh);
    }
  };

  const desenharMinimalista = (x: number, y: number) => {
    pdf.setFillColor(...BRANCO);
    pdf.rect(x, y, cardW, cardH, 'F');
    pdf.setTextColor(120, 120, 128);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7);
    pdf.text('ALL MOMENTS', x + 9, y + 13);
    pdf.setFillColor(...LARANJA);
    pdf.rect(x + 9, y + 16, 14, 1.6, 'F');
    pdf.setTextColor(15, 15, 18);
    pdf.setFont('helvetica', 'bold');
    const tam = titulo.length > 36 ? 17 : titulo.length > 22 ? 20 : 24;
    pdf.setFontSize(tam);
    pdf.text(pdf.splitTextToSize(titulo, cardW - 18).slice(0, 3), x + 9, y + 28, {
      lineHeightFactor: 1.05,
    });
    if (data) {
      pdf.setTextColor(110, 110, 118);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9.5);
      pdf.text(data, x + 9, y + 52);
    }
    if (foto) imagemCobrir(foto, x + 9, y + 57, cardW - 18, 22);
    marcaDagua(x, y, [150, 150, 158]);
    placaQr(x + 9 + 19, y + 84, 38, [220, 220, 226]);
    pdf.setTextColor(40, 40, 46);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.4);
    pdf.text(pdf.splitTextToSize(instrucao, 38), x + 56, y + 92, { lineHeightFactor: 1.15 });
    pdf.setTextColor(130, 130, 138);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(6.8);
    pdf.text(pdf.splitTextToSize('Sem baixar app. Comente e curta as fotos.', 38), x + 56, y + 112, {
      lineHeightFactor: 1.15,
    });
    faixaLogo(x, y);
  };


  type Cor = [number, number, number];
  interface Tema {
    fundo: Cor; texto: Cor; destaque: Cor; suave: Cor;
    fonte: string; escuro?: boolean; decoracao: 'floral' | 'glam' | 'confetes' | 'corporativo' | 'formatura';
  }
  const TEMAS: Partial<Record<ModeloCard, Tema>> = {
    'casamento-romantico': { fundo: [253, 246, 244], texto: [92, 58, 64], destaque: [190, 120, 130], suave: [150, 116, 122], fonte: 'times', decoracao: 'floral' },
    'quinze-anos-glam': { fundo: [26, 12, 32], texto: [255, 240, 248], destaque: [236, 180, 92], suave: [244, 194, 215], fonte: 'helvetica', escuro: true, decoracao: 'glam' },
    'aniversario-divertido': { fundo: [255, 252, 245], texto: [35, 35, 60], destaque: [255, 102, 0], suave: [90, 90, 120], fonte: 'helvetica', decoracao: 'confetes' },
    'corporativo': { fundo: [248, 250, 252], texto: [15, 35, 64], destaque: [22, 82, 160], suave: [90, 105, 125], fonte: 'helvetica', decoracao: 'corporativo' },
    'formatura': { fundo: [14, 14, 18], texto: [250, 244, 226], destaque: [201, 162, 75], suave: [216, 199, 160], fonte: 'times', escuro: true, decoracao: 'formatura' },
  };

  const decorar = (t: Tema, x: number, y: number) => {
    const rnd = (i: number, max: number) => (((i * 53 + 29) % 97) / 97) * max;
    if (t.decoracao === 'floral') {
      // Pétalas suaves nos cantos superiores.
      const petalas: Cor[] = [[246, 205, 214], [240, 184, 196], [250, 225, 220]];
      for (let i = 0; i < 14; i++) {
        pdf.setFillColor(...petalas[i % 3]);
        const cx = i < 7 ? x + 4 + rnd(i, 26) : x + cardW - 4 - rnd(i, 26);
        pdf.circle(cx, y + 4 + rnd(i + 20, 20), 2.4 + (i % 3), 'F');
      }
      pdf.setDrawColor(...t.destaque); pdf.setLineWidth(0.3);
      pdf.rect(x + 3.5, y + 3.5, cardW - 7, cardH - 24, 'S');
    } else if (t.decoracao === 'glam') {
      // Brilhos: losangos dourados e pontos rosas.
      for (let i = 0; i < 26; i++) {
        const cx = x + 5 + rnd(i, cardW - 10), cy = y + 4 + rnd(i + 30, cardH - 30);
        if (i % 3 === 0) {
          pdf.setFillColor(236, 180, 92);
          pdf.triangle(cx, cy - 1.8, cx + 1.1, cy, cx, cy + 1.8, 'F');
          pdf.triangle(cx, cy - 1.8, cx - 1.1, cy, cx, cy + 1.8, 'F');
        } else {
          pdf.setFillColor(i % 3 === 1 ? 244 : 255, i % 3 === 1 ? 150 : 214, i % 3 === 1 ? 200 : 235);
          pdf.circle(cx, cy, 0.55, 'F');
        }
      }
    } else if (t.decoracao === 'confetes') {
      const cores: Cor[] = [[255, 102, 0], [236, 72, 153], [59, 130, 246], [34, 197, 94], [234, 179, 8], [168, 85, 247]];
      for (let i = 0; i < 30; i++) {
        pdf.setFillColor(...cores[i % cores.length]);
        const cx = x + 4 + rnd(i * 3 + 1, cardW - 8), cy = y + 3 + rnd(i * 7 + 40, cardH - 28);
        if (i % 2) pdf.circle(cx, cy, 1.1, 'F');
        else pdf.rect(cx, cy, 3.2, 1.3, 'F');
      }
    } else if (t.decoracao === 'corporativo') {
      pdf.setFillColor(...t.destaque);
      pdf.rect(x, y, cardW, 5, 'F');
      pdf.setFillColor(255, 102, 0);
      pdf.rect(x, y + 5, cardW, 1.2, 'F');
    } else {
      // Formatura: moldura dourada dupla e capelo estilizado no topo.
      pdf.setDrawColor(...t.destaque); pdf.setLineWidth(0.45);
      pdf.rect(x + 3.5, y + 3.5, cardW - 7, cardH - 24, 'S');
      pdf.setLineWidth(0.2);
      pdf.rect(x + 5.2, y + 5.2, cardW - 10.4, cardH - 27.4, 'S');
      pdf.setFillColor(...t.destaque);
      const cx = x + cardW / 2;
      pdf.triangle(cx - 9, y + 12, cx + 9, y + 12, cx, y + 8.2, 'F');
      pdf.rect(cx + 7.6, y + 12, 0.9, 4.5, 'F');
      pdf.circle(cx + 8, y + 17.4, 1.2, 'F');
    }
  };

  const desenharTematico = (modelo: ModeloCard) => (x: number, y: number) => {
    const t = TEMAS[modelo]!;
    pdf.setFillColor(...t.fundo);
    pdf.rect(x, y, cardW, cardH, 'F');
    decorar(t, x, y);
    const topo = t.decoracao === 'formatura' ? 21 : 11;
    pdf.setTextColor(...t.destaque);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.2);
    pdf.text('A L L   M O M E N T S', x + cardW / 2, y + topo, { align: 'center' });
    tituloCentral(x, y + topo + 9, t.texto, t.fonte);
    let cursor = y + topo + 17;
    if (data) {
      pdf.setTextColor(...t.suave);
      pdf.setFont(t.fonte, t.fonte === 'times' ? 'italic' : 'normal');
      pdf.setFontSize(8.8);
      pdf.text(data, x + cardW / 2, cursor, { align: 'center' });
      cursor += 5;
    }
    if (foto) {
      imagemCobrir(foto, x + 12, cursor, cardW - 24, 24);
      cursor += 27;
    }
    pdf.setTextColor(...t.texto);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    const linhas = pdf.splitTextToSize(instrucao, cardW - 20);
    pdf.text(linhas, x + cardW / 2, cursor + 4, { align: 'center', lineHeightFactor: 1.12 });
    marcaDagua(x, y, t.escuro ? BRANCO : t.destaque);
    pdf.setTextColor(...t.suave);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.6);
    pdf.text('Aponte a câmera para o QR Code', x + cardW / 2, y + 79, { align: 'center' });
    placaQr(x + cardW / 2, y + 82, 34, t.destaque);
    pdf.setTextColor(...t.suave);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.2);
    pdf.text('Sem baixar app • comente e curta as fotos', x + cardW / 2, y + 121, { align: 'center' });
    faixaLogo(x, y);
  };

  const desenharCard = (x: number, y: number) => {
    switch (opts.modelo || 'preto-laranja') {
      case 'claro-elegante': return desenharClaroElegante(x, y);
      case 'foto-cheia': return desenharFotoCheia(x, y);
      case 'minimalista': return desenharMinimalista(x, y);
      case 'casamento-romantico':
      case 'quinze-anos-glam':
      case 'aniversario-divertido':
      case 'corporativo':
      case 'formatura':
        return desenharTematico(opts.modelo!)(x, y);
      default: return desenharPretoLaranja(x, y);
    }
  };


  const marcasCorte = () => {
    pdf.setDrawColor(120, 120, 128);
    pdf.setLineWidth(0.18);
    const xs = [origemX, origemX + cardW, origemX + cardW * 2];
    const ys = [origemY, origemY + cardH, origemY + cardH * 2];
    // Marcas externas curtas nos quatro cantos e cruz central.
    for (const x of xs) {
      pdf.line(x, 0, x, 4);
      pdf.line(x, paginaH - 4, x, paginaH);
    }
    for (const y of ys) {
      pdf.line(0, y, 4, y);
      pdf.line(paginaW - 4, y, paginaW, y);
    }
    pdf.line(origemX + cardW - 4, origemY + cardH, origemX + cardW + 4, origemY + cardH);
    pdf.line(origemX + cardW, origemY + cardH - 4, origemX + cardW, origemY + cardH + 4);
  };

  pdf.setFillColor(...BRANCO);
  pdf.rect(0, 0, paginaW, paginaH, 'F');
  desenharCard(origemX, origemY);
  desenharCard(origemX + cardW, origemY);
  desenharCard(origemX, origemY + cardH);
  desenharCard(origemX + cardW, origemY + cardH);
  marcasCorte();

  return pdf.output('blob');
}
