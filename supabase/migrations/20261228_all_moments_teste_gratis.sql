-- ALL MOMENTS — teste gratis de 24 horas (ambiente demo + leads)
-- Como aplicar: Supabase > SQL Editor > colar este arquivo inteiro > Run.
-- Pre-requisitos: migrations social, desafios, desafios aleatorios e
-- planos ja aplicadas. Seguro rodar mais de uma vez. Nao apaga dados.
--
-- Pedido de Felipe (28/12/2026): teste para clientes com no maximo
-- 15 fotos, 3 Desafios Surpresa, album de recados com marca d'agua e
-- acesso por 24 horas apos a criacao. Para abrir, a cliente informa
-- nome, WhatsApp e data do evento (lead para contato da Fot Cabine).

-- Evento demo: Interativo com limites proprios e expiracao gravada.
alter table public.events add column if not exists is_demo boolean not null default false;
alter table public.events add column if not exists demo_expires_at timestamptz;
alter table public.events add column if not exists demo_photo_limit int;
alter table public.events add column if not exists demo_challenge_limit int;

-- Leads do teste: nome, WhatsApp e data do evento. Tabela FECHADA:
-- RLS ligada e nenhuma politica para anon/authenticated; so o servidor
-- (service role, rota /api/teste e /api/teste/leads) le e escreve.
create table if not exists public.demo_leads (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  whatsapp text not null,
  event_date date not null,
  event_id uuid references public.events(id) on delete set null,
  slug text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index if not exists demo_leads_whatsapp_idx on public.demo_leads (whatsapp, expires_at desc);
create index if not exists demo_leads_created_idx on public.demo_leads (created_at desc);
alter table public.demo_leads enable row level security;
revoke all on public.demo_leads from anon, authenticated;

-- Trava real do demo no banco (nao so na tela): foto nova nao entra
-- depois das 24 horas nem acima do limite de fotos do teste.
-- Cartao de mensagem (recado) nao conta como foto, mas tambem nao
-- entra depois da expiracao. Evento pago nao e afetado.
create or replace function public.demo_limites_foto()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_event public.events%rowtype;
  v_total int;
begin
  select * into v_event from public.events where id = new.event_id;
  if not found or not coalesce(v_event.is_demo, false) then
    return new;
  end if;
  if v_event.demo_expires_at is not null and v_event.demo_expires_at <= now() then
    raise exception 'TESTE_ENCERRADO' using errcode = 'P0001';
  end if;
  if new.image_url not like '%/mensagem-%' then
    select count(*) into v_total from public.photos
     where event_id = new.event_id and image_url not like '%/mensagem-%';
    if v_total >= coalesce(v_event.demo_photo_limit, 15) then
      raise exception 'TESTE_LIMITE_FOTOS' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists photos_demo_limites on public.photos;
create trigger photos_demo_limites
  before insert on public.photos
  for each row execute function public.demo_limites_foto();

-- Curtida/comentario tambem param quando o teste encerra.
create or replace function public.demo_expiracao_social()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_expires timestamptz;
begin
  select demo_expires_at into v_expires from public.events
   where id = new.event_id and coalesce(is_demo, false);
  if v_expires is not null and v_expires <= now() then
    raise exception 'TESTE_ENCERRADO' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

do $$
begin
  if to_regclass('public.photo_likes') is not null then
    drop trigger if exists likes_demo_expiracao on public.photo_likes;
    create trigger likes_demo_expiracao
      before insert on public.photo_likes
      for each row execute function public.demo_expiracao_social();
  end if;
  if to_regclass('public.photo_comments') is not null then
    drop trigger if exists comentarios_demo_expiracao on public.photo_comments;
    create trigger comentarios_demo_expiracao
      before insert on public.photo_comments
      for each row execute function public.demo_expiracao_social();
  end if;
end $$;

-- claim_desafio com teto/piso do demo (3 desafios, primeiro cedo) e
-- gate do plano Digital. Evento pago mantem exatamente o comportamento
-- aleatorio aprovado (teto 10, piso 15, janelas e gatilhos iguais).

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
  v_demo boolean;
  v_teto int;
  v_piso int;
  v_min_mais_fotos int;
  v_min_mais_comentarios int;
  v_min_mais_curtidas int;
  v_min_foto_curtida int;
begin
  if p_event_id is null or p_candidates is null or array_length(p_candidates, 1) is null then
    return null;
  end if;

  select * into v_event from public.events where id = p_event_id for update;
  if not found then return null; end if;
  -- plano_digital_gate: Digital nao tem Desafios Surpresa.
  if coalesce(v_event.plan, 'interativo') = 'digital' then return null; end if;

  -- Teste gratis: teto de 3 desafios, primeiro desafio cedo (o teste
  -- tem no maximo 15 fotos) e nada depois das 24 horas. Evento pago
  -- segue com teto de 10 e piso de 15 fotos, como aprovado.
  v_demo := coalesce(v_event.is_demo, false);
  if v_demo and v_event.demo_expires_at is not null
     and v_event.demo_expires_at <= now() then
    return null;
  end if;
  v_teto := case when v_demo then coalesce(v_event.demo_challenge_limit, 3) else 10 end;
  v_piso := case when v_demo then 3 else 15 end;
  v_min_mais_fotos := case when v_demo then 3 else 5 end;
  v_min_mais_comentarios := case when v_demo then 2 else 3 end;
  v_min_mais_curtidas := case when v_demo then 3 else 5 end;
  v_min_foto_curtida := case when v_demo then 2 else 3 end;

  -- Fotos de verdade (sem cartões de mensagem, sem ocultas).
  select count(*) into v_total from public.photos
   where event_id = p_event_id
     and coalesce(hidden, false) = false
     and image_url not like '%/mensagem-%';

  -- Janela aleatoria do primeiro desafio: 15 a 25 fotos no evento pago;
  -- 3 a 5 fotos no teste (senao o desafio nunca apareceria no demo).
  if v_event.challenge_next_photos is null then
    v_event.challenge_next_photos := case when v_demo
      then 3 + floor(random() * 3)::int
      else 15 + floor(random() * 11)::int end;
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

  -- Teto de desafios (10 pago / 3 teste) e piso de fotos (15 / 3).
  if v_count >= v_teto or v_total < v_piso then return null; end if;

  -- Respiro mínimo entre desafios: 4 minutos E 4 fotos novas (vale para
  -- todos os gatilhos, para não virar metralhadora em festa animada).
  if v_count > 0 and v_event.challenge_last_at is not null
     and v_event.challenge_last_at > now() - make_interval(mins => case when v_demo then 1 else 4 end)
     and v_total - coalesce(v_event.challenge_last_photos, 0) < (case when v_demo then 1 else 4 end) then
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
         where r.nome = v_name and r.n >= v_min_mais_fotos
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
         where r.nome = v_name and r.n >= v_min_mais_comentarios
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
         where r.guest_key = p_guest_key and r.n >= v_min_mais_curtidas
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
         where r.nome = v_name and r.n >= v_min_foto_curtida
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
         -- Proxima janela aleatoria: pago +8 a 20 fotos ou +10 a 30 min;
         -- teste +2 a 5 fotos ou +3 a 8 min (caber nas 15 fotos/24h).
         challenge_next_photos = v_total + case when v_demo
           then 2 + floor(random() * 4)::int
           else 8 + floor(random() * 13)::int end,
         challenge_next_at = now() + make_interval(mins => case when v_demo
           then 3 + floor(random() * 6)::int
           else 10 + floor(random() * 21)::int end)
   where id = p_event_id;

  return v_choice;
end;
$$;

grant execute on function public.claim_desafio(uuid, text[], text, text) to anon, authenticated;
