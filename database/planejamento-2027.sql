-- Planejamento anual individual (não altera metas, hábitos ou dados do espaço do casal).
-- Execute UMA vez no SQL Editor do Supabase.
begin;
create table if not exists public.life_plans (
  user_id uuid primary key references auth.users(id) on delete cascade,
  couple_id uuid not null references public.couples(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create or replace function public.touch_life_plan() returns trigger
language plpgsql as $$
begin
  new.couple_id = old.couple_id;
  new.user_id = old.user_id;
  new.updated_at = now();
  return new;
end $$;
drop trigger if exists life_plans_touch on public.life_plans;
create trigger life_plans_touch before update on public.life_plans
for each row execute function public.touch_life_plan();
alter table public.life_plans enable row level security;
drop policy if exists life_plans_select on public.life_plans;
drop policy if exists life_plans_insert on public.life_plans;
drop policy if exists life_plans_update on public.life_plans;
create policy life_plans_select on public.life_plans for select to authenticated
using (user_id = auth.uid() and public.is_member(couple_id));
create policy life_plans_insert on public.life_plans for insert to authenticated
with check (user_id = auth.uid() and public.is_member(couple_id));
create policy life_plans_update on public.life_plans for update to authenticated
using (user_id = auth.uid() and public.is_member(couple_id))
with check (user_id = auth.uid() and public.is_member(couple_id));
revoke all on public.life_plans from anon, authenticated;
grant select, insert, update on public.life_plans to authenticated;
commit;
