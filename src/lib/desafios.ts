// ALL MOMENTS — Desafios Surpresa 🎯
// Mecânica aprovada por Felipe (28/12/2026): desafio não é lista fixa.
// A cada 20 uploads no evento, arma-se um desafio pendente e o próximo
// convidado que abrir a galeria é o escolhido. Quem cumpre entra no feed
// com o selo "Desafio cumprido 🏆".
//
// Produção: estado compartilhado no Supabase (colunas challenge_* em
// events/photos + RPCs atômicas da migration
// supabase/migrations/20261228_all_moments_desafios.sql). Sem a migration
// aplicada, as chamadas RPC falham em silêncio e o álbum segue sem desafios.

export const DESAFIO_A_CADA_UPLOADS = 20;

export type TipoEvento = 'casamento' | '15anos' | 'formatura' | 'generico';

export const DESAFIOS: Record<TipoEvento, string[]> = {
  casamento: [
    'Foto com os noivos',
    'O brinde mais bonito da sua mesa',
    'Selfie com alguém que você conheceu hoje',
    'A pose mais romântica da pista',
    'Foto com a pessoa mais elegante da festa',
    'Recrie a pose dos noivos',
    'Foto de todo mundo da mesa junto',
    'O momento mais emocionante que você viu até agora',
  ],
  '15anos': [
    'Foto com a debutante',
    'A pose mais diva da pista',
    'Selfie com sua melhor amiga ou amigo',
    'Foto com a família da debutante',
    'O look mais brilhante da festa',
    'Foto fazendo coração com as mãos',
    'Todo mundo da mesa fazendo careta',
    'O momento mais emocionante da valsa',
  ],
  formatura: [
    'Foto com o formando ou a formanda',
    'Pose de diploma na mão (vale improvisar)',
    'Selfie com quem estudou com você',
    'A turma toda junta numa foto',
    'Foto com um professor ou homenageado',
    'A pose mais orgulhosa da noite',
    'Brinde da mesa mais animada',
    'Foto pulando de alegria',
  ],
  generico: [
    'A selfie mais divertida da festa',
    'Foto com alguém de outra mesa',
    'O brinde mais animado',
    'Pose combinando com a decoração',
    'Foto com a pessoa mais sorridente que você encontrar',
    'Todo mundo da mesa junto',
    'Careta coletiva',
    'O melhor momento da festa até agora, pelo seu olhar',
  ],
};

// Sem campo de tipo no cadastro atual: detecta pelo título do evento.
export function tipoDoEvento(titulo: string): TipoEvento {
  const t = (titulo || '').toLowerCase();
  if (/15|debutante|xv/.test(t)) return '15anos';
  if (/formatura|formando|formanda|turma/.test(t)) return 'formatura';
  if (/casamento|noivos|noiva|noivo|wedding/.test(t)) return 'casamento';
  return 'generico';
}

export function sortearDesafio(titulo: string, ultimo?: string | null): string {
  const lista = DESAFIOS[tipoDoEvento(titulo)];
  const opcoes = lista.filter((d) => d !== ultimo);
  return opcoes[Math.floor(Math.random() * opcoes.length)] ?? lista[0];
}

// Ciclo atual: 0 antes de 20 uploads, 1 de 20–39, 2 de 40–59…
export function cicloDesafio(totalUploads: number): number {
  return Math.floor(totalUploads / DESAFIO_A_CADA_UPLOADS);
}

// Candidatos do tipo do evento; a RPC escolhe um diferente do último.
export function candidatosDesafio(titulo: string): string[] {
  return DESAFIOS[tipoDoEvento(titulo)];
}
