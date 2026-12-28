// Cliente Supabase SOMENTE do servidor (service role).
// Usado pelas rotas de teste/leads: a chave nunca vai para o navegador.
// Variáveis no servidor (Vercel): SUPABASE_SERVICE_ROLE_KEY (obrigatória
// para criar teste e listar leads) e ALLMOMENTS_ADMIN_PIN (senha do
// painel, conferida no servidor para listar os leads).
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export function supabaseAdmin(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const chave =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SERVICE_ROLE_KEY;
  if (!url || !chave) return null;
  return createClient(url, chave, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function pinAdminValido(pinRecebido: string | null): boolean {
  const esperado = process.env.ALLMOMENTS_ADMIN_PIN;
  if (!esperado || !pinRecebido) return false;
  // Comparação em tempo constante para não vazar a senha por timing.
  let diff = esperado.length ^ pinRecebido.length;
  const tamanho = Math.max(esperado.length, pinRecebido.length);
  for (let i = 0; i < tamanho; i++) {
    diff |= (esperado.charCodeAt(i) || 0) ^ (pinRecebido.charCodeAt(i) || 0);
  }
  return diff === 0;
}
