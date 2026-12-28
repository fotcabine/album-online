// ALL MOMENTS — Desafios Surpresa 🎯
// Regra de Felipe (28/12/2026): para o público é SURPRESA aleatória —
// nunca informar "a cada X fotos". Internamente o motor (RPC no Supabase,
// migration complementar 20261228_all_moments_desafios_aleatorios.sql) usa
// gatilhos variados: primeiro desafio numa janela aleatória a partir de
// 15 fotos, intervalos aleatórios de tempo/fotos, gatilhos de comportamento
// (primeira curtida, primeiro comentário, quem mais postou etc.) e teto de
// 10 desafios por evento. Regras completas (internas) em
// ~/workspace/fotcabine-all-moments/desafios/regras-desafios.md — não
// publicar os números nem os gatilhos na página de venda.

export type TipoEvento = 'casamento' | '15anos' | 'aniversario' | 'corporativo' | 'formatura' | 'generico';

export const DESAFIOS: Record<TipoEvento, string[]> = {
  casamento: [
    "Foto com os noivos",
    "O brinde mais bonito da sua mesa",
    "Selfie com alguém que você conheceu hoje",
    "A pose mais romântica da pista",
    "Foto com a pessoa mais elegante da festa",
    "Recrie a pose dos noivos",
    "Foto de todo mundo da mesa junto",
    "O momento mais emocionante que você viu até agora",
    "Foto mostrando as alianças dos noivos de pertinho",
    "Selfie com os padrinhos ou madrinhas",
    "A dança mais animada da pista",
    "Foto com quem pegou o buquê (ou com quem quase pegou)",
    "Um coração feito com as mãos emoldurando os noivos",
    "Foto da mesa inteira fazendo pose de capa de revista",
    "O detalhe da decoração que você mais amou",
  ],
  '15anos': [
    "Foto com a debutante",
    "A pose mais diva da pista",
    "Selfie com sua melhor amiga ou amigo",
    "Foto com a família da debutante",
    "O look mais brilhante da festa",
    "Foto fazendo coração com as mãos",
    "Todo mundo da mesa fazendo careta",
    "O momento mais emocionante da valsa",
    "Foto com as 15 velas ou com o bolo",
    "A pose de princesa mais caprichada",
    "Selfie com quem veio combinando com você",
    "Foto da pista cheia, de cima se der",
    "Um brinde (de suco ou refrigerante) com a debutante",
    "Foto com o sapato mais bonito da festa",
    "Todo mundo apontando para a debutante",
  ],
  aniversario: [
    "Foto com o aniversariante",
    "Todo mundo da mesa cantando parabéns",
    "A careta mais engraçada da festa",
    "Selfie com alguém de outra mesa",
    "Foto do bolo antes do primeiro pedaço",
    "O brinde mais animado da sua mesa",
    "Foto com a pessoa mais sorridente que você encontrar",
    "Pose combinando com a decoração",
    "Foto pulando de alegria com a turma",
    "Quem faz a melhor pose de estrela?",
    "Foto com um balão ou enfeite da festa",
    "Selfie com o amigo mais antigo do aniversariante",
    "A foto mais espontânea que você conseguir",
    "Todo mundo fazendo coração com as mãos",
    "O detalhe da festa que você mais gostou",
  ],
  corporativo: [
    "Foto com a equipe toda reunida",
    "Selfie com alguém de outro setor",
    "O brinde da mesa mais animada",
    "Foto com a logo da empresa ao fundo",
    "A pose mais profissional (e divertida) da noite",
    "Foto com quem você só conhecia por e-mail",
    "Todo mundo da mesa junto, sorrindo",
    "O momento de maior orgulho do ano, em foto",
    "Selfie com a liderança da equipe",
    "Foto recriando uma pose de foto de catálogo",
    "Quem tem o sorriso mais contagiante da festa?",
    "Foto com um colega que você admira",
    "A decoração ou o espaço pelo seu olhar",
    "Foto de mãos dadas ou punhos erguidos em equipe",
    "Um coração com as mãos para a empresa",
  ],
  formatura: [
    "Foto com o formando ou a formanda",
    "Pose de diploma na mão (vale improvisar)",
    "Selfie com quem estudou com você",
    "A turma toda junta numa foto",
    "Foto com um professor ou homenageado",
    "A pose mais orgulhosa da noite",
    "Brinde da mesa mais animada",
    "Foto pulando de alegria",
    "Foto jogando o capelo para o alto (ou fingindo)",
    "Selfie com a família do formando",
    "A foto mais emocionante da colação",
    "Todo mundo apontando para o formando",
    "Foto com o anel de formatura em destaque",
    "Pose de capa de revista com a turma",
    "O abraço mais apertado da noite",
  ],
  generico: [
    "A selfie mais divertida da festa",
    "Foto com alguém de outra mesa",
    "O brinde mais animado",
    "Pose combinando com a decoração",
    "Foto com a pessoa mais sorridente que você encontrar",
    "Todo mundo da mesa junto",
    "Careta coletiva",
    "O melhor momento da festa até agora, pelo seu olhar",
    "Foto fazendo coração com as mãos",
    "Selfie com quem você conheceu hoje",
    "A pose mais elegante da noite",
    "Foto pulando de alegria",
    "Um detalhe bonito da decoração",
    "Todo mundo apontando para a câmera",
    "A foto mais espontânea que você conseguir",
  ],
};

// Sem campo de tipo no cadastro atual: detecta pelo título do evento.
export function tipoDoEvento(titulo: string): TipoEvento {
  const t = (titulo || '').toLowerCase();
  if (/15\s*anos|debutante|\bxv\b/.test(t)) return '15anos';
  if (/formatura|formando|formanda|colação|colacao/.test(t)) return 'formatura';
  if (/casamento|noivos|noiva|noivo|wedding|bodas/.test(t)) return 'casamento';
  if (/corporativ|empresa|confraternização da|confraternizacao da|festa da firma|equipe/.test(t)) return 'corporativo';
  if (/anivers[aá]rio|niver|parab[eé]ns|\d+\s*anos/.test(t)) return 'aniversario';
  return 'generico';
}

export function sortearDesafio(titulo: string, ultimo?: string | null): string {
  const lista = DESAFIOS[tipoDoEvento(titulo)];
  const opcoes = lista.filter((d) => d !== ultimo);
  return opcoes[Math.floor(Math.random() * opcoes.length)] ?? lista[0];
}

// Candidatos do tipo do evento; a RPC escolhe um diferente do último.
export function candidatosDesafio(titulo: string): string[] {
  return DESAFIOS[tipoDoEvento(titulo)];
}
