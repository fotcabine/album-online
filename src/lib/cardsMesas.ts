// ALL MOMENTS — cards de mesa personalizados, gerados pelo sistema.
// Pedido de Felipe (28/12/2026): a cliente não precisa criar arte;
// ela informa nomes/título, data e foto de fundo, e o sistema monta
// os cards a partir deste modelo Fot Cabine preto e laranja.
// PDF A4 com 4 cards (2 x 2), tamanho nominal 10x15 e marcas de corte.
// No teste grátis, cada card sai com marca d'água discreta.

import QRCode from 'qrcode';
import { carregarImagemNavegador, type ImageLoader, type LoadedImage } from './albumRecados';

export interface CardsMesasOpts {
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
    'Aponte a câmera, poste suas fotos e entre na rede social da festa!';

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

  const marcaDagua = (x: number, y: number) => {
    if (!opts.marcaDagua) return;
    opacidade(0.16);
    if (logo) {
      const lw = 58;
      const lh = (logo.height / logo.width) * lw;
      pdf.addImage(logo.dataUrl, formatoImg(logo), x + (cardW - lw) / 2, y + 54, lw, lh);
    }
    pdf.setTextColor(...BRANCO);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    pdf.text('TESTE ALL MOMENTS', x + cardW / 2, y + 104, {
      align: 'center',
      angle: 24,
    });
    opacidade(1);
  };

  const desenharCard = (x: number, y: number) => {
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
    pdf.text('Sem baixar aplicativo • comente e curta as fotos', x + cardW / 2, y + 118, {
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
