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
import { deslocamentoCover, type PosicaoFotoCapa } from './fotoCapa';
import { LOGO_FUNDO_CLARO, LOGO_FUNDO_ESCURO } from './logos';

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
export type TipoPassoCard =
  | 'floral-rose' | 'floral-amarelo' | 'folhagem-camera'
  | 'escuro-elegante' | 'azul-simples' | 'claro-minimalista';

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

// Modelos delicados adaptados das referências enviadas por Felipe em
// 28/12/2026 às 16:49 (floral aquarela, folhagem com câmera em linha e
// QR na lente, cartões escuros/azuis simples com QR grande): mesma
// linha, arte e textos próprios Fot Cabine, sempre com passo a passo.
export const MODELOS_PASSO_A_PASSO: { id: TipoPassoCard; nome: string; titulo: string; subtitulo: string }[] = [
  { id:'floral-rose', nome:'Floral Rosé', titulo:'Como Participar', subtitulo:'Suas fotos fazem parte da nossa história' },
  { id:'floral-amarelo', nome:'Floral Amarelo', titulo:'Como Participar', subtitulo:'Seu olhar também guarda este dia' },
  { id:'folhagem-camera', nome:'Folhagem e Câmera', titulo:'Escaneie para Enviar', subtitulo:'Tire uma foto e compartilhe com a gente' },
  { id:'escuro-elegante', nome:'Escuro Elegante', titulo:'Como Participar', subtitulo:'Queremos ver a festa pelo seu olhar' },
  { id:'azul-simples', nome:'Azul Simples', titulo:'Tirou uma foto?', subtitulo:'Ela também faz parte da festa' },
  { id:'claro-minimalista', nome:'Claro Minimalista', titulo:'Como Participar', subtitulo:'Compartilhe seus momentos com a gente' },
];

// Temas antigos por tipo de evento viram o modelo delicado mais próximo.
export function normalizarTipoPasso(valor?: string | null): TipoPassoCard {
  const legado: Record<string, TipoPassoCard> = {
    casamento: 'floral-rose',
    'quinze-anos': 'floral-rose',
    aniversario: 'floral-amarelo',
    formatura: 'escuro-elegante',
    corporativo: 'azul-simples',
  };
  if (valor && MODELOS_PASSO_A_PASSO.some((m) => m.id === valor)) return valor as TipoPassoCard;
  return (valor && legado[valor]) || 'floral-rose';
}

export interface CardsMesasOpts {
  modelo?: ModeloCard;
  titulo: string;
  dataEvento?: string | null;
  albumUrl: string;
  fotoFundoUrl?: string | null;
  /** Ponto focal da foto de capa (0–100); padrão centro-superior 50/30. */
  fotoPosicao?: Partial<PosicaoFotoCapa> | null;
  /** @deprecated logos clara/escura sem fundo são carregadas pelo sistema. */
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

  // Logos PNG sem fundo enviadas por Felipe (28/12/2026 às 18:53):
  // letras pretas para cards claros, letras brancas para escuros —
  // sem caixa preta atrás nos modelos de convite.
  const [foto, logoClara, logoEscura, qrDataUrl] = await Promise.all([
    opts.fotoFundoUrl ? carregar(opts.fotoFundoUrl) : Promise.resolve(null),
    carregar(LOGO_FUNDO_CLARO),
    carregar(LOGO_FUNDO_ESCURO),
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
    const { dx, dy } = deslocamentoCover(w, h, iw, ih, opts.fotoPosicao);
    pdf.addImage(img.dataUrl, formatoImg(img), x + dx, y + dy, iw, ih);
    pdf.restoreGraphicsState();
  };

  const marcaDagua = (x: number, y: number, corTexto: [number,number,number] = BRANCO, escuro = false) => {
    if (!opts.marcaDagua) return;
    opacidade(0.30);
    const logo = escuro ? logoEscura : logoClara;
    if (logo) {
      const lw = 58;
      const lh = (logo.height / logo.width) * lw;
      pdf.addImage(logo.dataUrl, formatoImg(logo), x + (cardW - lw) / 2, y + 54, lw, lh);
    }
    pdf.setTextColor(...corTexto);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    for (const dy of [34, 74, 114]) {
      pdf.text('TESTE ALL MOMENTS', x + cardW / 2, y + dy, {
        align: 'center',
        angle: 24,
      });
    }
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
    marcaDagua(x, y, BRANCO, true);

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

    if (logoEscura) {
      const lw = 24;
      const lh = (logoEscura.height / logoEscura.width) * lw;
      pdf.addImage(logoEscura.dataUrl, formatoImg(logoEscura), x + (cardW - lw) / 2, y + 121.5, lw, lh);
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

  // Logo sem fundo para fundo claro (letras pretas), assinatura
  // discreta no rodapé dos modelos de convite — sem caixa atrás.
  const faixaLogo = (x: number, y: number) => {
    if (!logoClara) return;
    const lw = 17;
    const lh = (logoClara.height / logoClara.width) * lw;
    pdf.addImage(logoClara.dataUrl, formatoImg(logoClara), x + (cardW - lw) / 2, y + cardH - lh - 2.8, lw, lh);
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
    marcaDagua(x, y, t.escuro ? BRANCO : t.destaque, !!t.escuro);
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

  interface TemaPasso {
    fundo: Cor; texto: Cor; destaque: Cor; suave: Cor; escuro?: boolean;
    petalas?: Cor[]; folhas?: boolean; camera?: boolean;
  }
  const TEMAS_PASSO: Record<TipoPassoCard, TemaPasso> = {
    'floral-rose': { fundo:[253,248,243], texto:[92,58,64], destaque:[178,110,118], suave:[150,116,122], petalas:[[246,205,214],[238,170,188],[250,225,220]] },
    'floral-amarelo': { fundo:[253,250,240], texto:[96,74,42], destaque:[190,148,72], suave:[150,128,92], petalas:[[250,222,150],[246,204,110],[252,236,190]] },
    'folhagem-camera': { fundo:[252,251,246], texto:[52,62,50], destaque:[106,138,96], suave:[116,130,112], folhas:true, camera:true },
    'escuro-elegante': { fundo:[36,34,36], texto:[246,240,232], destaque:[196,164,110], suave:[196,188,176], escuro:true },
    'azul-simples': { fundo:[47,74,115], texto:[255,255,255], destaque:[168,196,232], suave:[205,220,240], escuro:true },
    'claro-minimalista': { fundo:[253,251,246], texto:[52,46,38], destaque:[176,141,87], suave:[138,126,106] },
  };
  // Flor aquarela própria: pétalas sobrepostas com transparência.
  const flor = (cx:number, cy:number, r:number, petalas:Cor[]) => {
    for (let i=0;i<6;i++) {
      const a=(i/6)*Math.PI*2;
      pdf.setFillColor(...petalas[i%3]); opacidade(0.55);
      pdf.circle(cx+Math.cos(a)*r*0.62, cy+Math.sin(a)*r*0.62, r*0.62, 'F');
      opacidade(1);
    }
    pdf.setFillColor(240,214,150); pdf.circle(cx,cy,r*0.3,'F');
  };
  const folhasCanto = (x:number, y:number, espelhar=false) => {
    const verdes: Cor[] = [[148,176,140],[116,150,112],[176,198,166]];
    pdf.setDrawColor(116,150,112); pdf.setLineWidth(0.35);
    const baseX = espelhar ? x+cardW-3 : x+3;
    pdf.line(baseX, y, espelhar ? x+cardW-14 : x+14, y+26);
    for (let i=0;i<7;i++) {
      const t=i/6, lx=baseX+(espelhar?-1:1)*(2+t*11), ly=y+3+t*22;
      pdf.setFillColor(...verdes[i%3]); opacidade(0.8);
      pdf.ellipse(lx+(espelhar?-3:3), ly, 4.6, 1.7, 'F');
      opacidade(1);
    }
  };
  const logoRodapePasso = (x:number, y:number, escuro?:boolean) => {
    if (!escuro) return faixaLogo(x,y);
    if (logoEscura) {
      const lw=17, lh=(logoEscura.height/logoEscura.width)*lw;
      pdf.addImage(logoEscura.dataUrl, formatoImg(logoEscura), x+(cardW-lw)/2, y+cardH-lh-3.4, lw, lh);
    }
  };
  const desenharPassoAPasso = (x:number, y:number) => {
    const modelo = MODELOS_PASSO_A_PASSO.find(m=>m.id===normalizarTipoPasso(opts.tipoPasso))!;
    const t = TEMAS_PASSO[modelo.id];
    pdf.setFillColor(...t.fundo); pdf.rect(x,y,cardW,cardH,'F');
    if (t.petalas) {
      flor(x+7,y+7,6.5,t.petalas); flor(x+cardW-8,y+6,5.5,t.petalas);
      flor(x+6,y+cardH-8,5,t.petalas); flor(x+cardW-7,y+cardH-7,7,t.petalas);
      pdf.setDrawColor(...t.destaque); pdf.setLineWidth(0.25);
      pdf.rect(x+3.2,y+3.2,cardW-6.4,cardH-6.4,'S');
    }
    if (t.folhas) { folhasCanto(x,y); folhasCanto(x,y,true); }
    if (modelo.id==='claro-minimalista' || modelo.id==='escuro-elegante') {
      pdf.setDrawColor(...t.destaque); pdf.setLineWidth(0.3);
      pdf.rect(x+3.2,y+3.2,cardW-6.4,cardH-6.4,'S');
      pdf.setLineWidth(0.15); pdf.rect(x+4.8,y+4.8,cardW-9.6,cardH-9.6,'S');
    }
    pdf.setTextColor(...t.destaque); pdf.setFont('times','bold'); pdf.setFontSize(6.8);
    pdf.text('P A S S O   A   P A S S O', x+cardW/2, y+11, {align:'center'});
    pdf.setTextColor(...t.texto); pdf.setFont('times','bold');
    const tamTitulo = titulo.length>34?13.5:titulo.length>22?15.5:17.5;
    pdf.setFontSize(tamTitulo);
    pdf.text(pdf.splitTextToSize(titulo, cardW-20).slice(0,2), x+cardW/2, y+19, {align:'center', lineHeightFactor:1.05});
    if (data) {
      pdf.setTextColor(...t.suave); pdf.setFont('times','italic'); pdf.setFontSize(8.4);
      pdf.text(data, x+cardW/2, y+27.5, {align:'center'});
    }
    pdf.setTextColor(...t.destaque); pdf.setFont('times','italic'); pdf.setFontSize(9.2);
    pdf.text(pdf.splitTextToSize(modelo.subtitulo, cardW-22), x+cardW/2, y+33.5, {align:'center', lineHeightFactor:1.12});

    marcaDagua(x,y,t.escuro?BRANCO:t.destaque, !!t.escuro);
    if (t.camera) {
      // Câmera desenhada em linha, QR dentro da lente (referência 16:49).
      pdf.setTextColor(...t.texto); pdf.setFont('times','bold'); pdf.setFontSize(10.5);
      pdf.text(modelo.titulo.toUpperCase(), x+cardW/2, y+41, {align:'center'});
      pdf.setDrawColor(...t.texto); pdf.setLineWidth(0.55);
      pdf.roundedRect(x+15, y+44, cardW-30, 42, 4, 4, 'S');
      pdf.roundedRect(x+24, y+40.5, 13, 4.5, 1.6, 1.6, 'S');
      pdf.circle(x+cardW-23, y+50, 2.6, 'S');
      pdf.circle(x+cardW/2, y+65, 19.5, 'S');
      placaQr(x+cardW/2, y+50.5, 29);
    } else {
      placaQr(x+cardW/2, y+40, 38, t.escuro?undefined:t.destaque);
    }

    // Passo a passo numerado em duas colunas, curto e legível na mesa.
    const passos = passosDoCard(interativo);
    const colX = [x+9, x+53];
    passos.forEach((passo,i)=>{
      const cx=colX[i%2], cy=y+92+Math.floor(i/2)*17;
      pdf.setFillColor(...t.destaque); pdf.circle(cx+3.4, cy-1.4, 3.4, 'F');
      pdf.setTextColor(...BRANCO); pdf.setFont('helvetica','bold'); pdf.setFontSize(8);
      pdf.text(String(i+1), cx+3.4, cy+0.5, {align:'center'});
      pdf.setTextColor(...t.texto); pdf.setFont('times','bold'); pdf.setFontSize(9.3);
      pdf.text(pdf.splitTextToSize(passo.titulo, 33), cx+9, cy, {lineHeightFactor:1.05});
      pdf.setTextColor(...t.suave); pdf.setFont('times','italic'); pdf.setFontSize(7.3);
      pdf.text(pdf.splitTextToSize(passo.texto, 33), cx+9, cy+6.4, {lineHeightFactor:1.1});
    });

    pdf.setTextColor(...t.suave); pdf.setFont('times','normal'); pdf.setFontSize(7.5);
    pdf.text((titulo.includes('&') ? monograma() + (data ? '  •  ' + data : '') : data), x+cardW/2, y+129.5, {align:'center'});
    logoRodapePasso(x,y,t.escuro);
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
