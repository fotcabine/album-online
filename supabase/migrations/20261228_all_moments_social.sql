-- ALL MOMENTS: curtidas, comentários, moderação e link da contratante
-- Como aplicar: Supabase > SQL Editor > colar este arquivo inteiro > Run.
-- É seguro rodar mais de uma vez (usa IF NOT EXISTS).

-- Ocultar foto/comentário sem apagar (moderação da contratante)
alter table public.photos add column if not exists hidden boolean not null default false;

-- Token do link exclusivo da contratante (/e/[slug]/anfitriao?token=...)
alter table public.events add column if not exists host_token text;
create unique index if not exists events_host_token_unique
  on public.events (host_token) where host_token is not null;

create table if not exists public.photo_likes (
  id uuid primary key default gen_random_uuid(),
  photo_id uuid not null references public.photos(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  guest_name text not null default 'Convidado',
  guest_key text not null,
  created_at timestamptz not null default now(),
  unique (photo_id, guest_key)
);

create table if not exists public.photo_comments (
  id uuid primary key default gen_random_uuid(),
  photo_id uuid not null references public.photos(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  guest_name text not null,
  comment text not null check (char_length(comment) between 1 and 300),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists photo_likes_event_idx on public.photo_likes (event_id);
create index if not exists photo_comments_event_idx on public.photo_comments (event_id);

-- RLS: o app usa a chave anon no navegador (mesmo modelo atual de events/photos).
-- Estas políticas liberam leitura/inserção para convidados e atualização para moderação.
alter table public.photo_likes enable row level security;
alter table public.photo_comments enable row level security;

drop policy if exists "likes leitura publica" on public.photo_likes;
create policy "likes leitura publica" on public.photo_likes for select using (true);
drop policy if exists "likes inserir" on public.photo_likes;
create policy "likes inserir" on public.photo_likes for insert with check (true);
drop policy if exists "likes remover" on public.photo_likes;
create policy "likes remover" on public.photo_likes for delete using (true);

drop policy if exists "comentarios leitura publica" on public.photo_comments;
create policy "comentarios leitura publica" on public.photo_comments for select using (true);
drop policy if exists "comentarios inserir" on public.photo_comments;
create policy "comentarios inserir" on public.photo_comments for insert with check (true);
drop policy if exists "comentarios moderar" on public.photo_comments;
create policy "comentarios moderar" on public.photo_comments for update using (true) with check (true);
