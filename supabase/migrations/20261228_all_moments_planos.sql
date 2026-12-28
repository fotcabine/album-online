-- ALL MOMENTS — planos por evento (Digital / Interativo / Combo)
-- Como aplicar: Supabase > SQL Editor > colar este arquivo inteiro > Run.
-- Seguro rodar mais de uma vez. Não apaga dados.
--
-- Tabela de Felipe (28/12/2026): Digital R$ 59 (galeria e download),
-- Interativo R$ 79 (tudo do Digital + comentários, curtidas, cards
-- personalizados, Desafios Surpresa e álbum de recados) e Combo com
-- Equipamento Fot Cabine R$ 89 (Digital + Interativo + até 40 cards
-- 10x15 impressos, apenas para cidades atendidas pela Fot Cabine).
-- Eventos existentes nascem 'interativo': ninguém perde recurso já vendido.

alter table public.events add column if not exists plan text not null default 'interativo';

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'events_plan_check'
  ) then
    alter table public.events
      add constraint events_plan_check check (plan in ('digital', 'interativo', 'combo'));
  end if;
end $$;

-- Gating no banco: no plano Digital, curtida/comentário não entra nem
-- por chamada direta à API (as telas também escondem os recursos).
-- Se as tabelas sociais ainda não existirem, este bloco é ignorado.
do $$
begin
  if to_regclass('public.photo_likes') is not null then
    drop policy if exists "likes inserir" on public.photo_likes;
    create policy "likes inserir" on public.photo_likes for insert
      with check (
        exists (
          select 1 from public.events e
           where e.id = event_id and coalesce(e.plan, 'interativo') <> 'digital'
        )
      );
  end if;
  if to_regclass('public.photo_comments') is not null then
    drop policy if exists "comentarios inserir" on public.photo_comments;
    create policy "comentarios inserir" on public.photo_comments for insert
      with check (
        exists (
          select 1 from public.events e
           where e.id = event_id and coalesce(e.plan, 'interativo') <> 'digital'
        )
      );
  end if;
end $$;

-- Gating dos Desafios Surpresa: claim_desafio/complete_desafio retornam
-- null em evento Digital. A função existente é ajustada no lugar, sem
-- reescrever a lógica aleatória; rodar de novo não duplica o ajuste.
do $$
declare
  v_def text;
begin
  if to_regprocedure('public.claim_desafio(uuid,text[],text,text)') is not null then
    v_def := pg_get_functiondef('public.claim_desafio(uuid,text[],text,text)'::regprocedure);
    if position('plano_digital_gate' in v_def) = 0 then
      v_def := replace(
        v_def,
        'if not found then return null; end if;',
        'if not found then return null; end if; -- plano_digital_gate' || chr(10) ||
        '  if coalesce(v_event.plan, ''interativo'') = ''digital'' then return null; end if;'
      );
      execute v_def;
    end if;
  end if;
end $$;
