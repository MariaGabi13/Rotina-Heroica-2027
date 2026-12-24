-- Execute UMA vez, depois de etapa2.sql.
begin;
alter table public.actions add unique(id,couple_id);

create table public.habits(
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null default public.my_couple() references public.couples on delete cascade,
  owner_id uuid not null default auth.uid() references public.profiles,
  assignee_id uuid,
  name text not null check (length(name) between 1 and 120),
  days int[] not null check (cardinality(days)>0 and days <@ array[0,1,2,3,4,5,6]),
  start_date date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(id,couple_id),
  foreign key(couple_id,assignee_id) references public.couple_members(couple_id,user_id));
create trigger touch before update on public.habits for each row execute function public.touch_goal();

create table public.habit_logs(
  couple_id uuid not null default public.my_couple(),
  habit_id uuid not null,
  user_id uuid not null default auth.uid() references public.profiles,
  day date not null,
  done boolean not null,
  primary key(habit_id,user_id,day),
  foreign key(habit_id,couple_id) references public.habits(id,couple_id) on delete cascade);

create table public.missions(
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null default public.my_couple() references public.couples on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles,
  day date not null,
  slot int not null check (slot between 1 and 3),
  title text not null check (length(title) between 1 and 160),
  action_id uuid,
  done boolean not null default false,
  unique(user_id,day,slot),
  foreign key(action_id,couple_id) references public.actions(id,couple_id) on delete set null (action_id));

create table public.day_notes(
  couple_id uuid not null default public.my_couple() references public.couples on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles,
  day date not null,
  notes text not null default '' check (length(notes)<=5000),
  primary key(user_id,day));

do $$
declare t text; who text;
begin
  foreach t in array array['habits','habit_logs','missions','day_notes'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy r on public.%I for select to authenticated using (public.is_member(couple_id))', t);
    who := case when t='habits' then '(assignee_id is null or auth.uid() in (owner_id,assignee_id))' else 'user_id=auth.uid()' end;
    execute format('create policy i on public.%I for insert to authenticated with check (public.is_member(couple_id) and %s)', t,
      case when t='habits' then 'owner_id=auth.uid()' else who end);
    execute format('create policy u on public.%I for update to authenticated using (public.is_member(couple_id) and %s) with check (public.is_member(couple_id))', t, who);
    execute format('create policy d on public.%I for delete to authenticated using (public.is_member(couple_id) and %s)', t, who);
    execute format('revoke all on public.%I from anon,authenticated', t);
    execute format('grant select,insert,update,delete on public.%I to authenticated', t);
    execute format('alter publication supabase_realtime add table public.%I', t);
  end loop;
end $$;
commit;
