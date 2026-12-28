-- ALL MOMENTS — mensagem da contratante na página do evento.
-- Pedido de Felipe (28/12/2026 às 16:49): a página do álbum mostra
-- foto do evento, título, data, mensagem da contratante para os
-- convidados e as abas "Enviar Fotos" / "Ver Galeria".
-- A escrita continua só pela rota de servidor /api/evento/personalizar
-- (valida o host_token); nenhuma escrita pública nova é aberta.
-- Idempotente: pode rodar mais de uma vez.

alter table public.events add column if not exists host_message text;

comment on column public.events.host_message is
  'Mensagem da contratante exibida aos convidados na página do evento (até 500 caracteres; vazia usa texto padrão do app).';
