-- ALL MOMENTS — Desafios Surpresa + selo no álbum de recados
-- Como aplicar: Supabase > SQL Editor > colar este arquivo inteiro > Run.
-- Seguro rodar mais de uma vez (IF NOT EXISTS / CREATE OR REPLACE).
-- Não apaga nem altera dados existentes.

-- Foto de desafio cumprido (selo no feed e no álbum de recados em PDF)
alter table public.photos add column if not exists challenge_text text;
alter table public.photos add column if not exists challenge_done boolean not null default false;

-- Estado do desafio por evento
alter table public.events add column if not exists challenge_cycle int not null default 0;
alter table public.events add column if not exists challenge_pending text;
alter table public.events add column if not exists challenge_last text;
alter table public.events add column if not exists challenge_claimed_at timestamptz;

-- Reivindicar o desafio do ciclo atual de forma ATÔMICA.
-- A cada 20 fotos no evento arma-se um ciclo; só o primeiro convidado a
-- reivindicar recebe o desafio (lock na linha do evento). Se o escolhido
-- sumir sem cumprir, o pendente expira em 10 minutos e o próximo pode pegar.
-- Retorna o texto do desafio para o escolhido, ou null para os demais.
create or replace function public.claim_desafio(p_event_id uuid, p_candidates text[])
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_event public.events%rowtype;
  v_total int;
  v_cycle int;
  v_choice text;
begin
  if p_event_id is null or p_candidates is null or array_length(p_candidates, 1) is null then
    return null;
  end if;

  select * into v_event from public.events where id = p_event_id for update;
  if not found then
    return null;
  end if;

  select count(*) into v_total from public.photos where event_id = p_event_id;
  v_cycle := v_total / 20;
  if v_cycle < 1 then
    return null;
  end if;

  -- Já há um escolhido neste ciclo (e o pendente não expirou): ninguém mais pega.
  if v_event.challenge_pending is not null
     and v_event.challenge_claimed_at is not null
     and v_event.challenge_claimed_at > now() - interval '10 minutes' then
    return null;
  end if;

  -- Ciclo já reivindicado e sem pendente expirado para retomar.
  if v_cycle <= v_event.challenge_cycle
     and not (v_event.challenge_pending is not null
              and (v_event.challenge_claimed_at is null
                   or v_event.challenge_claimed_at <= now() - interval '10 minutes')) then
    return null;
  end if;

  -- Sorteia um desafio diferente do último.
  select c into v_choice
  from unnest(p_candidates) as c
  where c is distinct from v_event.challenge_last
  order by random()
  limit 1;
  if v_choice is null then
    v_choice := p_candidates[1];
  end if;

  update public.events
     set challenge_cycle = greatest(v_cycle, challenge_cycle),
         challenge_pending = v_choice,
         challenge_last = v_choice,
         challenge_claimed_at = now()
   where id = p_event_id;

  return v_choice;
end;
$$;

-- Concluir: marca a foto enviada com o selo e limpa o pendente, atomicamente.
-- Só conclui se o texto confere com o pendente do evento (primeira foto leva).
create or replace function public.complete_desafio(p_event_id uuid, p_photo_id uuid, p_text text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pending text;
begin
  select challenge_pending into v_pending
    from public.events where id = p_event_id for update;
  if v_pending is null or v_pending is distinct from p_text then
    return false;
  end if;

  update public.photos
     set challenge_done = true,
         challenge_text = p_text
   where id = p_photo_id and event_id = p_event_id;
  if not found then
    return false;
  end if;

  update public.events
     set challenge_pending = null,
         challenge_claimed_at = null
   where id = p_event_id;
  return true;
end;
$$;

-- Recusar ("Agora não"): libera o pendente para o próximo convidado do ciclo.
create or replace function public.release_desafio(p_event_id uuid, p_text text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.events
     set challenge_pending = null,
         challenge_claimed_at = null,
         challenge_cycle = greatest(challenge_cycle - 1, 0)
   where id = p_event_id
     and challenge_pending is not distinct from p_text;
  return found;
end;
$$;

-- O app usa a chave anon no navegador (mesmo modelo atual de events/photos).
-- As funções são security definer e só mexem nas colunas de desafio.
grant execute on function public.claim_desafio(uuid, text[]) to anon, authenticated;
grant execute on function public.complete_desafio(uuid, uuid, text) to anon, authenticated;
grant execute on function public.release_desafio(uuid, text) to anon, authenticated;
