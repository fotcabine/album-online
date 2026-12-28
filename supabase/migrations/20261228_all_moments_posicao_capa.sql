-- ALL MOMENTS — ponto focal da foto de capa/fundo do evento.
-- Pedido de Felipe (28/12/2026 às 18:53): a foto de capa ficava
-- cortada em vários lugares; a contratante ajusta o enquadramento
-- na personalização e o mesmo ponto vale para álbum, fundo, cards
-- e capa do PDF. Sem ajuste, o app usa o padrão 50/30
-- (centro-superior, preserva rostos).
-- A escrita continua só pela rota de servidor
-- /api/evento/personalizar (valida o host_token); sem esta migration,
-- a rota salva o resto e avisa que a posição ainda não foi gravada.
-- Idempotente: pode rodar mais de uma vez.

alter table public.events
  add column if not exists bg_position_x numeric not null default 50,
  add column if not exists bg_position_y numeric not null default 30;

comment on column public.events.bg_position_x is
  'Ponto focal horizontal da foto de capa (0-100, object-position X). Padrão 50.';
comment on column public.events.bg_position_y is
  'Ponto focal vertical da foto de capa (0-100, object-position Y). Padrão 30 (centro-superior).';
