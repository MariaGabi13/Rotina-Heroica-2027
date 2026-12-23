-- 1º arquivo. Execute no SQL Editor do Supabase.
create table public.profiles(
  id uuid primary key references auth.users on delete cascade,
  name text not null default '' check (length(name)<=60),
  created_at timestamptz not null default now());
create table public.couples(
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now());
create table public.couple_members(
  couple_id uuid not null references public.couples on delete cascade,
  user_id uuid not null unique references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key(couple_id,user_id));
create table public.couple_invitations(
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null default now()+interval '3 days',
  used_at timestamptz,
  created_at timestamptz not null default now());
create table public.goals(
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples on delete cascade,
  owner_id uuid not null default auth.uid() references public.profiles,
  assignee_id uuid references public.profiles, -- nulo = compartilhada
  name text not null check (length(name) between 1 and 160),
  area text not null,
  why text,
  indicator text,
  due_date date,
  status text not null default 'Planejada'
    check (status in ('Planejada','Em andamento','Em espera','Concluída','Cancelada')),
  progress int not null default 0 check (progress between 0 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now());
create index on public.goals(couple_id);

create function public.new_profile() returns trigger language plpgsql security definer set search_path='' as $$
begin
  insert into public.profiles(id,name) values(new.id, left(coalesce(new.raw_user_meta_data->>'name',''),60));
  return new;
end $$;
create trigger on_signup after insert on auth.users for each row execute function public.new_profile();

create function public.touch_goal() returns trigger language plpgsql as $$
begin
  new.couple_id=old.couple_id; new.owner_id=old.owner_id; new.updated_at=now();
  return new;
end $$;
create trigger goals_touch before update on public.goals for each row execute function public.touch_goal();

alter publication supabase_realtime add table public.goals;
