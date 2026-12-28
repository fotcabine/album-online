-- ALL MOMENTS — Desafios Surpresa aleatórios (complementar)
-- Como aplicar: Supabase > SQL Editor > colar este arquivo inteiro > Run.
-- Pré-requisito: 20261228_all_moments_desafios.sql já aplicada.
-- Seguro rodar mais de uma vez. Não apaga dados.
--
-- Regra de Felipe (28/12/2026): para o público é surpresa aleatória.
-- Internamente: primeiro desafio numa janela aleatória a partir de 15
-- fotos; depois intervalos aleatórios de tempo/fotos e gatilhos de
-- comportamento; teto de 10 desafios por evento; um escolhido por vez.

alter table public.events add column if not exists challenge_count int not null default 0;
alter table public.events add column if not exists challenge_next_at timestamptz;
alter table public.events add column if not exists challenge_next_photos int;
alter table public.events add column if not exists challenge_last_trigger text;
alter table public.events add column if not exists challenge_last_at timestamptz;
alter table public.events add column if not exists challenge_last_photos int not null default 0;
alter table public.events add column if not exists challenge_pending_trigger text;
alter table public.events add column if not exists challenge_pending_guest text;
alter table public.events add column if not exists challenge_triggers_used text[] not null default '{}';

-- A assinatura antiga (2 argumentos) sai para não gerar ambiguidade.
drop function if exists public.claim_desafio(uuid, text[]);

create or replace function public.claim_desafio(
  p_event_id uuid,
  p_candidates text[],
  p_guest_name text default null,
  p_guest_key text default null
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_event public.events%rowtype;
  v_total int;
  v_name text := nullif(lower(trim(coalesce(p_guest_name, ''))), '');
  v_eligible text[] := '{}';
  v_trigger text;
  v_choice text;
  v_count int;
begin
  if p_event_id is null or p_candidates is null or array_length(p_candidates, 1) is null then
    return null;
  end if;

  select * into v_event from public.events where id = p_event_id for update;
  if not found then return null; end if;

  -- Fotos de verdade (sem cartões de mensagem, sem ocultas).
  select count(*) into v_total from public.photos
   where event_id = p_event_id
     and coalesce(hidden, false) = false
     and image_url not like '%/mensagem-%';

  -- Janela aleatória do primeiro desafio: 15 a 25 fotos.
  if v_event.challenge_next_photos is null then
    v_event.challenge_next_photos := 15 + floor(random() * 11)::int;
    update public.events set challenge_next_photos = v_event.challenge_next_photos
     where id = p_event_id;
  end if;

  v_count := coalesce(v_event.challenge_count, 0);

  -- Pendente ativo: ninguém mais pega. Expirado (10 min): desfaz a emissão
  -- para o desafio poder ir para outro convidado, sem furar o teto.
  if v_event.challenge_pending is not null then
    if v_event.challenge_claimed_at is not null
       and v_event.challenge_claimed_at > now() - interval '10 minutes' then
      return null;
    end if;
    v_count := greatest(v_count - 1, 0);
    v_event.challenge_triggers_used :=
      array_remove(coalesce(v_event.challenge_triggers_used, '{}'), v_event.challenge_pending_trigger);
    update public.events
       set challenge_pending = null, challenge_pending_trigger = null,
           challenge_pending_guest = null, challenge_claimed_at = null,
           challenge_count = v_count,
           challenge_triggers_used = v_event.challenge_triggers_used
     where id = p_event_id;
    v_event.challenge_pending := null;
  end if;

  -- Teto de 10 desafios por evento e piso de 15 fotos para qualquer um.
  if v_count >= 10 or v_total < 15 then return null; end if;

  -- Respiro mínimo entre desafios: 4 minutos E 4 fotos novas (vale para
  -- todos os gatilhos, para não virar metralhadora em festa animada).
  if v_count > 0 and v_event.challenge_last_at is not null
     and v_event.challenge_last_at > now() - interval '4 minutes'
     and v_total - coalesce(v_event.challenge_last_photos, 0) < 4 then
    return null;
  end if;

  -- Gatilhos genéricos: janela de fotos ou tempo, o que chegar primeiro.
  if v_total >= v_event.challenge_next_photos then
    v_eligible := v_eligible || array['janela_fotos', 'janela_fotos'];
  end if;
  if v_count > 0 and v_event.challenge_next_at is not null
     and now() >= v_event.challenge_next_at then
    v_eligible := v_eligible || array['tempo', 'tempo'];
  end if;

  -- Gatilhos de comportamento (uma vez por evento, para o próprio
  -- convidado que fez a ação; peso maior no sorteio).
  if v_name is not null or p_guest_key is not null then
    if not ('primeira_curtida' = any(coalesce(v_event.challenge_triggers_used, '{}')))
       and exists (
         select 1 from public.photo_likes l
          where l.event_id = p_event_id
            and ((p_guest_key is not null and l.guest_key = p_guest_key)
                 or (v_name is not null and lower(trim(l.guest_name)) = v_name))
            and l.id = (select id from public.photo_likes
                         where event_id = p_event_id
                         order by created_at, id limit 1)) then
      v_eligible := v_eligible || array['primeira_curtida','primeira_curtida','primeira_curtida'];
    end if;

    if v_name is not null
       and not ('primeiro_comentario' = any(coalesce(v_event.challenge_triggers_used, '{}')))
       and exists (
         select 1 from public.photo_comments c
          where c.event_id = p_event_id and coalesce(c.hidden, false) = false
            and lower(trim(c.guest_name)) = v_name
            and c.id = (select id from public.photo_comments
                         where event_id = p_event_id and coalesce(hidden, false) = false
                         order by created_at, id limit 1)) then
      v_eligible := v_eligible || array['primeiro_comentario','primeiro_comentario','primeiro_comentario'];
    end if;

    -- Quem mais postou (mínimo 5 fotos, liderança isolada).
    if v_name is not null
       and not ('mais_fotos' = any(coalesce(v_event.challenge_triggers_used, '{}')))
       and exists (
         select 1 from (
           select lower(trim(guest_name)) as nome, count(*) as n
             from public.photos
            where event_id = p_event_id and coalesce(hidden, false) = false
              and image_url not like '%/mensagem-%'
              and nullif(trim(coalesce(guest_name, '')), '') is not null
            group by 1
         ) r
         where r.nome = v_name and r.n >= 5
           and r.n > coalesce((select max(n) from (
             select count(*) as n from public.photos
              where event_id = p_event_id and coalesce(hidden, false) = false
                and image_url not like '%/mensagem-%'
                and lower(trim(coalesce(guest_name, ''))) <> v_name
                and nullif(trim(coalesce(guest_name, '')), '') is not null
              group by lower(trim(guest_name))) o), 0)) then
      v_eligible := v_eligible || array['mais_fotos','mais_fotos','mais_fotos'];
    end if;

    -- Quem mais comentou (mínimo 3, liderança isolada).
    if v_name is not null
       and not ('mais_comentarios' = any(coalesce(v_event.challenge_triggers_used, '{}')))
       and exists (
         select 1 from (
           select lower(trim(guest_name)) as nome, count(*) as n
             from public.photo_comments
            where event_id = p_event_id and coalesce(hidden, false) = false
            group by 1
         ) r
         where r.nome = v_name and r.n >= 3
           and r.n > coalesce((select max(n) from (
             select count(*) as n from public.photo_comments
              where event_id = p_event_id and coalesce(hidden, false) = false
                and lower(trim(guest_name)) <> v_name
              group by lower(trim(guest_name))) o), 0)) then
      v_eligible := v_eligible || array['mais_comentarios','mais_comentarios','mais_comentarios'];
    end if;

    -- Quem mais curtiu (mínimo 5, por guest_key, liderança isolada).
    if p_guest_key is not null
       and not ('mais_curtidas' = any(coalesce(v_event.challenge_triggers_used, '{}')))
       and exists (
         select 1 from (
           select guest_key, count(*) as n from public.photo_likes
            where event_id = p_event_id group by 1
         ) r
         where r.guest_key = p_guest_key and r.n >= 5
           and r.n > coalesce((select max(n) from (
             select count(*) as n from public.photo_likes
              where event_id = p_event_id and guest_key <> p_guest_key
              group by guest_key) o), 0)) then
      v_eligible := v_eligible || array['mais_curtidas','mais_curtidas','mais_curtidas'];
    end if;

    -- Autor da foto mais curtida (mínimo 3 curtidas, liderança isolada).
    if v_name is not null
       and not ('foto_mais_curtida' = any(coalesce(v_event.challenge_triggers_used, '{}')))
       and exists (
         select 1 from (
           select p.id, lower(trim(coalesce(p.guest_name, ''))) as nome,
                  count(l.id) as n
             from public.photos p
             join public.photo_likes l on l.photo_id = p.id
            where p.event_id = p_event_id and coalesce(p.hidden, false) = false
              and p.image_url not like '%/mensagem-%'
            group by p.id, p.guest_name
         ) r
         where r.nome = v_name and r.n >= 3
           and r.n > coalesce((select max(n) from (
             select count(l2.id) as n
               from public.photos p2
               join public.photo_likes l2 on l2.photo_id = p2.id
              where p2.event_id = p_event_id and coalesce(p2.hidden, false) = false
                and p2.image_url not like '%/mensagem-%'
                and lower(trim(coalesce(p2.guest_name, ''))) <> v_name
              group by p2.id) o), 0)) then
      v_eligible := v_eligible || array['foto_mais_curtida','foto_mais_curtida','foto_mais_curtida'];
    end if;
  end if;

  if array_length(v_eligible, 1) is null then return null; end if;

  -- Sorteia o gatilho, evitando repetir o anterior quando há alternativa.
  select e into v_trigger from unnest(v_eligible) as e
   where e is distinct from v_event.challenge_last_trigger
   order by random() limit 1;
  if v_trigger is null then
    select e into v_trigger from unnest(v_eligible) as e order by random() limit 1;
  end if;

  -- Sorteia o desafio, diferente do último.
  select c into v_choice from unnest(p_candidates) as c
   where c is distinct from v_event.challenge_last
   order by random() limit 1;
  if v_choice is null then v_choice := p_candidates[1]; end if;

  update public.events
     set challenge_count = v_count + 1,
         challenge_pending = v_choice,
         challenge_pending_trigger = v_trigger,
         challenge_pending_guest = coalesce(p_guest_key, v_name),
         challenge_last = v_choice,
         challenge_last_trigger = v_trigger,
         challenge_last_at = now(),
         challenge_last_photos = v_total,
         challenge_claimed_at = now(),
         challenge_triggers_used =
           case when v_trigger in ('janela_fotos', 'tempo')
                then coalesce(challenge_triggers_used, '{}')
                else coalesce(challenge_triggers_used, '{}') || v_trigger end,
         -- Próxima janela aleatória: +8 a 20 fotos ou +10 a 30 minutos.
         challenge_next_photos = v_total + 8 + floor(random() * 13)::int,
         challenge_next_at = now() + make_interval(mins => 10 + floor(random() * 21)::int)
   where id = p_event_id;

  return v_choice;
end;
$$;

-- Concluir: idem à versão anterior + limpa os campos do pendente novo.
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
  if not found then return false; end if;

  update public.events
     set challenge_pending = null,
         challenge_pending_trigger = null,
         challenge_pending_guest = null,
         challenge_claimed_at = null
   where id = p_event_id;
  return true;
end;
$$;

-- Recusar ("Agora não"): libera para outro convidado, sem gastar o teto
-- nem queimar o gatilho de comportamento; pequeno respiro antes do próximo.
create or replace function public.release_desafio(p_event_id uuid, p_text text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_event public.events%rowtype;
  v_total int;
begin
  select * into v_event from public.events where id = p_event_id for update;
  if not found or v_event.challenge_pending is distinct from p_text then
    return false;
  end if;

  select count(*) into v_total from public.photos
   where event_id = p_event_id and coalesce(hidden, false) = false
     and image_url not like '%/mensagem-%';

  update public.events
     set challenge_pending = null,
         challenge_pending_trigger = null,
         challenge_pending_guest = null,
         challenge_claimed_at = null,
         challenge_count = greatest(coalesce(challenge_count, 0) - 1, 0),
         challenge_triggers_used =
           array_remove(coalesce(challenge_triggers_used, '{}'), v_event.challenge_pending_trigger),
         challenge_next_at = least(coalesce(challenge_next_at, now() + interval '2 minutes'),
                                   now() + interval '2 minutes'),
         challenge_next_photos = least(coalesce(challenge_next_photos, v_total + 2), v_total + 2)
   where id = p_event_id;
  return true;
end;
$$;

grant execute on function public.claim_desafio(uuid, text[], text, text) to anon, authenticated;
grant execute on function public.complete_desafio(uuid, uuid, text) to anon, authenticated;
grant execute on function public.release_desafio(uuid, text) to anon, authenticated;
