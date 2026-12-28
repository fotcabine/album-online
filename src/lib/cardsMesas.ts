// ALL MOMENTS — cards de mesa personalizados, gerados pelo sistema.
// Pedido de Felipe (28/12/2026): a cliente não precisa criar arte;
// ela informa nomes/título, data e foto de fundo, e o sistema monta
// os cards a partir de modelos de papelaria de convite (direção de
// Felipe em 28/12/2026 às 16:21: cards delicados, sem seguir o padrão
// de cores da casa; só a logo completa, discreta, como assinatura).
// Linha observada no carrossel do concorrente (28/12/2026): papelaria
// clara sem foto, moldura fina, título serifado, ornamento floral nos
// cantos e iniciais+data no rodapé. Seguimos a linha com arte própria:
// maioria dos modelos SEM foto, QR grande e central como protagonista,
// monograma de iniciais e filetes finos. Só "Foto em Moldura" usa foto;
// um modelo mantém a identidade preto e laranja, para quem quiser.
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
  { id: 'claro-elegante', nome: 'Claro Elegante', descricao: 'Convite clássico em creme e dourado', frase: 'Compartilhe o seu olhar deste dia tão especial' },
  { id: 'casamento-romantico', nome: 'Casamento Romântico', descricao: 'Floral suave em aquarela', frase: 'O amor está no ar... e nas suas fotos!' },
  { id: 'foto-cheia', nome: 'Foto em Moldura', descricao: 'Sua foto como convite', frase: 'Guarde este dia também pelo seu olhar' },
  { id: 'minimalista', nome: 'Minimalista', descricao: 'Creme, filete fino e serifada', frase: 'Aponte a câmera e poste suas fotos' },
  { id: 'quinze-anos-glam', nome: '15 Anos', descricao: 'Blush, rosé e brilho discreto', frase: 'Entra no feed da debutante!' },
  { id: 'aniversario-divertido', nome: 'Aniversário', descricao: 'Confetes em tons pastel', frase: 'Você é o fotógrafo oficial da festa!' },
  { id: 'corporativo', nome: 'Corporativo', descricao: 'Marfim e azul-marinho, sóbrio', frase: 'Registre os melhores momentos do nosso encontro' },
  { id: 'formatura', nome: 'Formatura', descricao: 'Creme, marinho e dourado fino', frase: 'Essa conquista merece todos os olhares!' },
  { id: 'preto-laranja', nome: 'Preto e Laranja', descricao: 'Identidade Fot Cabine', frase: 'Aponte a câmera e entre na rede social da festa!' },
];

// Cards PASSO A PASSO imprimíveis (correção de Felipe em 28/12/2026
// às 16:34): card de mesa NÃO tem desafio — só ensina a acessar,
// postar, comentar e curtir. Desafios Surpresa vivem só dentro do app.
// Temas visuais delicados por tipo de evento permanecem.
export type TipoPassoCard = 'casamento' | 'quinze-anos' | 'aniversario' | 'formatura' | 'corporativo';

export interface PassoCard { titulo: string; texto: string }

// Passo 4 conforme o plano: Digital não promete comentar/curtir.
export function passosDoCard(interativo: boolean): PassoCard[] {
  return [
    { titulo: 'Aponte a câmera', texto: 'para o QR Code desta mesa' },
    { titulo: 'Coloque seu nome', texto: 'é rapidinho, uma vez só' },
    { titulo: 'Envie suas fotos', texto: 'direto do celular, sem baixar app' },
    interativo
      ? { titulo: 'Comente e curta', texto: 'as fotos dos outros convidados' }
      : { titulo: 'Veja o álbum', texto: 'acompanhe as fotos da festa' },
  ];
}

export const MODELOS_PASSO_A_PASSO: { id: TipoPassoCard; nome: string; titulo: string; subtitulo: string }[] = [
  { id:'casamento', nome:'Casamento', titulo:'Como Participar', subtitulo:'Suas fotos fazem parte da nossa história' },
  { id:'quinze-anos', nome:'15 Anos', titulo:'Como Participar', subtitulo:'Entre no álbum da debutante' },
  { id:'aniversario', nome:'Aniversário', titulo:'Como Participar', subtitulo:'Ajude a guardar cada momento da festa' },
  { id:'formatura', nome:'Formatura', titulo:'Como Participar', subtitulo:'Registre essa conquista com a gente' },
  { id:'corporativo', nome:'Corporativo', titulo:'Como Participar', subtitulo:'Compartilhe os registros do encontro' },
];

export interface CardsMesasOpts {
  modelo?: ModeloCard;
  titulo: string;
  dataEvento?: string | null;
  albumUrl: string;
  fotoFundoUrl?: string | null;
  logoUrl?: string;
  marcaDagua?: boolean;
  tipoPasso?: TipoPassoCard;
  /** Plano Interativo/Combo: passo 4 é comentar e curtir. Digital: ver o álbum. */
  interativo?: boolean;
  /** PDF só com cards passo a passo (sem a frente QR). */
  somentePassoAPasso?: boolean;
  /** Frente = card QR escolhido; verso = card passo a passo (duplex). */
  frenteVersoPassoAPasso?: boolean;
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
    MODELOS_CARDS.find((m) => m.id === (opts.modelo || 'claro-elegante'))?.frase ||
    'Aponte a câmera e entre na rede social da festa!';
  const interativo = opts.interativo !== false;
  const linhaSocial = interativo
    ? 'Sem baixar app • comente e curta as fotos'
    : 'Sem baixar app • envie e veja as fotos';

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
    {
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
    const qr = 44;
    const qrX = x + (cardW - qr) / 2;
    const qrY = y + 68;
    pdf.setFillColor(...BRANCO);
    pdf.roundedRect(qrX - 2.2, qrY - 2.2, qr + 4.4, qr + 4.4, 2.5, 2.5, 'F');
    pdf.addImage(qrDataUrl, 'PNG', qrX, qrY, qr, qr);

    pdf.setTextColor(...CINZA);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.3);
    pdf.text(linhaSocial, x + cardW / 2, y + 118, {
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

  // Logo completa original como assinatura discreta no rodapé dos
  // modelos de convite: selo preto mínimo, arte sem alteração.
  const faixaLogo = (x: number, y: number) => {
    const seloW = 21;
    const seloH = 12.5;
    const seloX = x + (cardW - seloW) / 2;
    const seloY = y + cardH - seloH - 2.6;
    pdf.setFillColor(...PRETO);
    pdf.roundedRect(seloX, seloY, seloW, seloH, 1.6, 1.6, 'F');
    if (logo) {
      const lw = 13.5;
      const lh = (logo.height / logo.width) * lw;
      pdf.addImage(logo.dataUrl, formatoImg(logo), x + (cardW - lw) / 2, seloY + (seloH - lh) / 2, lw, lh);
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

  const monograma = () => {
    const partes = titulo.split(/\s*(?:&|e|\+)\s*/i).filter(Boolean);
    const ini = partes.slice(0, 2).map((w) => w.trim().charAt(0).toUpperCase()).join(' & ');
    return ini || titulo.charAt(0).toUpperCase();
  };
  const divisor = (cx: number, yDiv: number, cor: [number,number,number]) => {
    pdf.setDrawColor(...cor); pdf.setLineWidth(0.25);
    pdf.line(cx - 16, yDiv, cx - 3, yDiv); pdf.line(cx + 3, yDiv, cx + 16, yDiv);
    pdf.setFillColor(...cor);
    pdf.triangle(cx, yDiv - 1.6, cx + 1.6, yDiv, cx, yDiv + 1.6, 'F');
    pdf.triangle(cx, yDiv - 1.6, cx - 1.6, yDiv, cx, yDiv + 1.6, 'F');
  };
  const rodapeIniciais = (x: number, y: number, cor: [number,number,number]) => {
    pdf.setTextColor(...cor); pdf.setFont('times', 'normal'); pdf.setFontSize(7.5);
    pdf.text(monograma() + (data ? '  •  ' + data : ''), x + cardW / 2, y + cardH - 17.5, { align: 'center' });
  };

  const desenharClaroElegante = (x: number, y: number) => {
    pdf.setFillColor(250, 247, 240);
    pdf.rect(x, y, cardW, cardH, 'F');
    pdf.setDrawColor(...OURO);
    pdf.setLineWidth(0.35);
    pdf.rect(x + 3.2, y + 3.2, cardW - 6.4, cardH - 6.4, 'S');
    pdf.setLineWidth(0.16);
    pdf.rect(x + 4.8, y + 4.8, cardW - 9.6, cardH - 9.6, 'S');
    pdf.setTextColor(...OURO);
    pdf.setFont('times', 'italic');
    pdf.setFontSize(11);
    pdf.text(monograma(), x + cardW / 2, y + 16, { align: 'center' });
    divisor(x + cardW / 2, y + 20.5, OURO);
    pdf.setFont('times', 'bold');
    pdf.setFontSize(7.5);
    pdf.text('A L L   M O M E N T S', x + cardW / 2, y + 27, { align: 'center' });
    tituloCentral(x, y + 37, ESCURO, 'times');
    if (data) {
      pdf.setTextColor(...OURO);
      pdf.setFont('times', 'italic');
      pdf.setFontSize(9);
      pdf.text(data, x + cardW / 2, y + 45, { align: 'center' });
    }
    pdf.setTextColor(90, 82, 70);
    pdf.setFont('times', 'italic');
    pdf.setFontSize(9.4);
    pdf.text(pdf.splitTextToSize(instrucao, cardW - 18), x + cardW / 2, y + 53, {
      align: 'center', lineHeightFactor: 1.12,
    });
    marcaDagua(x, y, OURO);
    placaQr(x + cardW / 2, y + 62, 44, OURO);
    pdf.setTextColor(120, 110, 95);
    pdf.setFontSize(7);
    pdf.text('Aponte a câmera para o QR Code', x + cardW / 2, y + 112, { align: 'center' });
    pdf.text(linhaSocial, x + cardW / 2, y + 117.5, { align: 'center' });
    rodapeIniciais(x, y, OURO);
    faixaLogo(x, y);
  };

  const desenharFotoCheia = (x: number, y: number) => {
    // Foto em moldura de convite: papel creme, filete dourado fino e a
    // foto da cliente emoldurada; QR em cartão claro abaixo.
    pdf.setFillColor(252, 249, 243);
    pdf.rect(x, y, cardW, cardH, 'F');
    pdf.setDrawColor(...OURO);
    pdf.setLineWidth(0.3);
    pdf.rect(x + 3.2, y + 3.2, cardW - 6.4, cardH - 6.4, 'S');
    pdf.setLineWidth(0.15);
    pdf.rect(x + 4.8, y + 4.8, cardW - 9.6, cardH - 9.6, 'S');
    if (foto) {
      imagemCobrir(foto, x + 8, y + 8, cardW - 16, 46);
      pdf.setDrawColor(...OURO);
      pdf.setLineWidth(0.25);
      pdf.rect(x + 8, y + 8, cardW - 16, 46, 'S');
    } else {
      pdf.setFillColor(243, 236, 224);
      pdf.rect(x + 8, y + 8, cardW - 16, 46, 'F');
      pdf.setDrawColor(...OURO);
      pdf.rect(x + 8, y + 8, cardW - 16, 46, 'S');
    }
    pdf.setTextColor(...OURO);
    pdf.setFont('times', 'bold');
    pdf.setFontSize(7.2);
    pdf.text('A L L   M O M E N T S', x + cardW / 2, y + 61, { align: 'center' });
    tituloCentral(x, y + 69, ESCURO, 'times');
    if (data) {
      pdf.setTextColor(138, 116, 82);
      pdf.setFont('times', 'italic');
      pdf.setFontSize(8.8);
      pdf.text(data, x + cardW / 2, y + 76.5, { align: 'center' });
    }
    marcaDagua(x, y, OURO);
    placaQr(x + cardW / 2, y + 81, 31, OURO);
    pdf.setTextColor(96, 86, 72);
    pdf.setFont('times', 'italic');
    pdf.setFontSize(8.4);
    pdf.text(pdf.splitTextToSize(instrucao, cardW - 22), x + cardW / 2, y + 118, {
      align: 'center', lineHeightFactor: 1.12,
    });
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(6.9);
    pdf.setTextColor(130, 118, 100);
    pdf.text(linhaSocial, x + cardW / 2, y + 126, { align: 'center' });
    faixaLogo(x, y);
  };

  const desenharMinimalista = (x: number, y: number) => {
    // Papelaria minimalista: marfim, serifada e um filete dourado fino.
    pdf.setFillColor(253, 251, 246);
    pdf.rect(x, y, cardW, cardH, 'F');
    pdf.setTextColor(150, 128, 92);
    pdf.setFont('times', 'bold');
    pdf.setFontSize(7);
    pdf.text('A L L   M O M E N T S', x + 10, y + 14);
    pdf.setDrawColor(...OURO);
    pdf.setLineWidth(0.3);
    pdf.line(x + 10, y + 17.5, x + 24, y + 17.5);
    pdf.setTextColor(52, 46, 38);
    pdf.setFont('times', 'bold');
    const tam = titulo.length > 36 ? 16 : titulo.length > 22 ? 19 : 22;
    pdf.setFontSize(tam);
    pdf.text(pdf.splitTextToSize(titulo, cardW - 20).slice(0, 3), x + 10, y + 28, {
      lineHeightFactor: 1.08,
    });
    if (data) {
      pdf.setTextColor(138, 120, 94);
      pdf.setFont('times', 'italic');
      pdf.setFontSize(9.5);
      pdf.text(data, x + 10, y + 51);
    }
    pdf.setTextColor(150, 128, 92);
    pdf.setFont('times', 'italic');
    pdf.setFontSize(11);
    pdf.text(monograma(), x + 10, y + 62);
    marcaDagua(x, y, OURO);
    placaQr(x + cardW / 2, y + 68, 42, [216, 201, 172]);
    pdf.setTextColor(72, 63, 50);
    pdf.setFont('times', 'italic');
    pdf.setFontSize(9.2);
    pdf.text(pdf.splitTextToSize(instrucao, cardW - 20), x + cardW / 2, y + 118, { align: 'center', lineHeightFactor: 1.18 });
    pdf.setTextColor(138, 126, 106);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(6.8);
    pdf.text(linhaSocial, x + cardW / 2, y + 126, { align: 'center' });
    faixaLogo(x, y);
  };


  type Cor = [number, number, number];
  interface Tema {
    fundo: Cor; texto: Cor; destaque: Cor; suave: Cor;
    fonte: string; escuro?: boolean; decoracao: 'floral' | 'glam' | 'confetes' | 'corporativo' | 'formatura';
  }
  const TEMAS: Partial<Record<ModeloCard, Tema>> = {
    'casamento-romantico': { fundo: [253, 246, 244], texto: [92, 58, 64], destaque: [190, 120, 130], suave: [150, 116, 122], fonte: 'times', decoracao: 'floral' },
    'quinze-anos-glam': { fundo: [253, 244, 243], texto: [110, 66, 78], destaque: [190, 132, 110], suave: [164, 116, 126], fonte: 'times', decoracao: 'glam' },
    'aniversario-divertido': { fundo: [253, 250, 242], texto: [84, 70, 52], destaque: [196, 138, 92], suave: [140, 122, 98], fonte: 'times', decoracao: 'confetes' },
    'corporativo': { fundo: [251, 250, 246], texto: [34, 48, 72], destaque: [122, 108, 78], suave: [104, 112, 126], fonte: 'times', decoracao: 'corporativo' },
    'formatura': { fundo: [252, 249, 241], texto: [34, 44, 68], destaque: [176, 141, 87], suave: [128, 116, 92], fonte: 'times', decoracao: 'formatura' },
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
      pdf.rect(x + 3.2, y + 3.2, cardW - 6.4, cardH - 6.4, 'S');
      pdf.setLineWidth(0.15);
      pdf.rect(x + 4.8, y + 4.8, cardW - 9.6, cardH - 9.6, 'S');
    } else if (t.decoracao === 'glam') {
      // Brilhos: losangos dourados e pontos rosas.
      for (let i = 0; i < 26; i++) {
        const cx = x + 5 + rnd(i, cardW - 10), cy = y + 4 + rnd(i + 30, cardH - 30);
        if (i % 3 === 0) {
          pdf.setFillColor(205, 160, 116);
          pdf.triangle(cx, cy - 1.8, cx + 1.1, cy, cx, cy + 1.8, 'F');
          pdf.triangle(cx, cy - 1.8, cx - 1.1, cy, cx, cy + 1.8, 'F');
        } else {
          pdf.setFillColor(i % 3 === 1 ? 232 : 244, i % 3 === 1 ? 178 : 205, i % 3 === 1 ? 190 : 198);
          pdf.circle(cx, cy, 0.55, 'F');
        }
      }
    } else if (t.decoracao === 'confetes') {
      const cores: Cor[] = [[238, 183, 158], [232, 178, 194], [178, 198, 220], [184, 210, 188], [240, 216, 164], [206, 190, 224]];
      for (let i = 0; i < 30; i++) {
        pdf.setFillColor(...cores[i % cores.length]);
        const cx = x + 4 + rnd(i * 3 + 1, cardW - 8), cy = y + 3 + rnd(i * 7 + 40, cardH - 28);
        if (i % 2) pdf.circle(cx, cy, 0.85, 'F');
        else pdf.rect(cx, cy, 2.4, 1.0, 'F');
      }
    } else if (t.decoracao === 'corporativo') {
      pdf.setDrawColor(...t.destaque);
      pdf.setLineWidth(0.3);
      pdf.rect(x + 3.2, y + 3.2, cardW - 6.4, cardH - 6.4, 'S');
      pdf.setDrawColor(34, 48, 72);
      pdf.setLineWidth(0.18);
      pdf.line(x + 10, y + 7, x + cardW - 10, y + 7);
    } else {
      // Formatura: moldura dourada dupla e capelo estilizado no topo.
      pdf.setDrawColor(...t.destaque); pdf.setLineWidth(0.45);
      pdf.rect(x + 3.2, y + 3.2, cardW - 6.4, cardH - 6.4, 'S');
      pdf.setLineWidth(0.16);
      pdf.rect(x + 4.8, y + 4.8, cardW - 9.6, cardH - 9.6, 'S');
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
    pdf.setFont('times', 'bold');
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
    pdf.setTextColor(...t.destaque);
    pdf.setFont('times', 'italic');
    pdf.setFontSize(10.5);
    pdf.text(monograma(), x + cardW / 2, cursor + 3, { align: 'center' });
    divisor(x + cardW / 2, cursor + 7, t.destaque);
    cursor += 11;
    pdf.setTextColor(...t.texto);
    pdf.setFont('times', 'italic');
    pdf.setFontSize(10.5);
    const linhas = pdf.splitTextToSize(instrucao, cardW - 20);
    pdf.text(linhas, x + cardW / 2, cursor + 4, { align: 'center', lineHeightFactor: 1.12 });
    marcaDagua(x, y, t.escuro ? BRANCO : t.destaque);
    pdf.setTextColor(...t.suave);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.6);
    pdf.text('Aponte a câmera para o QR Code', x + cardW / 2, y + 70, { align: 'center' });
    placaQr(x + cardW / 2, y + 74, 42, t.destaque);
    pdf.setTextColor(...t.suave);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.2);
    pdf.text(linhaSocial, x + cardW / 2, y + 122.5, { align: 'center' });
    rodapeIniciais(x, y, t.suave);
    faixaLogo(x, y);
  };

  const desenharCard = (x: number, y: number) => {
    switch (opts.modelo || 'claro-elegante') {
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

  const TEMAS_PASSO: Record<TipoPassoCard, { fundo: Cor; texto: Cor; destaque: Cor; suave: Cor; petalas: Cor[] }> = {
    casamento: { fundo:[253,248,243], texto:[92,58,64], destaque:[178,110,118], suave:[150,116,122], petalas:[[246,205,214],[240,184,196],[250,225,220]] },
    'quinze-anos': { fundo:[253,245,245], texto:[110,66,78], destaque:[190,132,140], suave:[164,116,126], petalas:[[248,205,218],[242,184,205],[252,228,232]] },
    aniversario: { fundo:[253,250,242], texto:[84,70,52], destaque:[196,138,92], suave:[140,122,98], petalas:[[248,216,180],[240,196,205],[220,232,205]] },
    formatura: { fundo:[252,249,241], texto:[34,44,68], destaque:[176,141,87], suave:[128,116,92], petalas:[[238,222,190],[226,210,170],[248,240,220]] },
    corporativo: { fundo:[251,250,246], texto:[34,48,72], destaque:[122,108,78], suave:[104,112,126], petalas:[[214,222,232],[200,212,226],[232,236,240]] },
  };
  const floresCanto = (x:number, y:number, petalas:Cor[], espelhar=false) => {
    const rnd=(i:number,max:number)=>(((i*53+29)%97)/97)*max;
    for(let i=0;i<16;i++){
      pdf.setFillColor(...petalas[i%3]);
      const dx=2+rnd(i,20), dy=2+rnd(i+20,16);
      opacidade(0.5); pdf.circle(espelhar? x+cardW-dx : x+dx, y+dy, 1.1+(i%3)*0.55, 'F'); opacidade(1);
      if(i%3===0){ pdf.setFillColor(196,214,188); pdf.circle(espelhar? x+cardW-dx-3 : x+dx+3, y+dy+3, 1.6, 'F'); }
    }
  };
  const desenharPassoAPasso = (x:number, y:number) => {
    const modelo = MODELOS_PASSO_A_PASSO.find(m=>m.id===(opts.tipoPasso||'casamento'))!;
    const t = TEMAS_PASSO[modelo.id];
    pdf.setFillColor(...t.fundo); pdf.rect(x,y,cardW,cardH,'F');
    floresCanto(x,y,t.petalas); floresCanto(x,y,t.petalas,true);
    pdf.setDrawColor(...t.destaque); pdf.setLineWidth(0.3);
    pdf.rect(x+3.2,y+3.2,cardW-6.4,cardH-6.4,'S');
    pdf.setLineWidth(0.15); pdf.rect(x+4.8,y+4.8,cardW-9.6,cardH-9.6,'S');
    pdf.setTextColor(...t.destaque); pdf.setFont('times','bold'); pdf.setFontSize(7);
    pdf.text('P A S S O   A   P A S S O', x+cardW/2, y+13, {align:'center'});
    pdf.setTextColor(...t.texto); pdf.setFont('times','bold'); pdf.setFontSize(17);
    pdf.text(modelo.titulo, x+cardW/2, y+22, {align:'center'});
    divisor(x+cardW/2, y+26, t.destaque);
    pdf.setFont('times','italic'); pdf.setFontSize(8.6); pdf.setTextColor(...t.suave);
    pdf.text(pdf.splitTextToSize(modelo.subtitulo, cardW-24), x+cardW/2, y+31, {align:'center', lineHeightFactor:1.15});
    pdf.setTextColor(...t.texto); pdf.setFont('times','bold'); pdf.setFontSize(10);
    pdf.text(pdf.splitTextToSize(titulo, cardW-18).slice(0,1), x+cardW/2, y+40, {align:'center'});

    // Passos numerados: acessar, nome, postar e (se Interativo) comentar/curtir.
    let cy = y + 50;
    for (const [i, passo] of passosDoCard(interativo).entries()) {
      pdf.setFillColor(...t.destaque);
      pdf.circle(x + 16, cy - 1.6, 4.6, 'F');
      pdf.setTextColor(...BRANCO); pdf.setFont('helvetica','bold'); pdf.setFontSize(10);
      pdf.text(String(i + 1), x + 16, cy + 0.6, { align: 'center' });
      pdf.setTextColor(...t.texto); pdf.setFont('times','bold'); pdf.setFontSize(11.5);
      pdf.text(passo.titulo, x + 25, cy);
      pdf.setTextColor(...t.suave); pdf.setFont('times','italic'); pdf.setFontSize(9);
      pdf.text(passo.texto, x + 25, cy + 5);
      cy += 13.5;
    }

    marcaDagua(x,y,t.destaque);
    pdf.setTextColor(...t.suave); pdf.setFont('helvetica','normal'); pdf.setFontSize(7.2);
    pdf.text('Comece por aqui — aponte a câmera:', x+cardW/2, y+104, {align:'center'});
    placaQr(x+cardW/2, y+108, 17, t.destaque);
    pdf.setTextColor(...t.suave); pdf.setFont('times','normal'); pdf.setFontSize(7.5);
    pdf.text((titulo.includes('&') ? monograma() + (data ? '  •  ' + data : '') : data), x+cardW/2, y+130.5, {align:'center'});
    faixaLogo(x,y);
  };

  const pagina = (desenhar:(x:number,y:number)=>void, espelhar=false) => {
    pdf.setFillColor(...BRANCO); pdf.rect(0,0,paginaW,paginaH,'F');
    const xs = espelhar ? [origemX+cardW, origemX] : [origemX, origemX+cardW];
    desenhar(xs[0], origemY); desenhar(xs[1], origemY);
    desenhar(xs[0], origemY+cardH); desenhar(xs[1], origemY+cardH);
    marcasCorte();
  };
  if (opts.somentePassoAPasso) {
    pagina(desenharPassoAPasso);
  } else {
    pagina(desenharCard);
    if (opts.frenteVersoPassoAPasso) {
      pdf.addPage();
      // Verso espelhado na horizontal: duplex virando na borda longa.
      pagina(desenharPassoAPasso, true);
    }
  }

  return pdf.output('blob');
}

export async function gerarCardsPassoAPassoPdf(opts: CardsMesasOpts): Promise<Blob> {
  return gerarCardsMesasPdf({ ...opts, somentePassoAPasso: !opts.frenteVersoPassoAPasso });
}
