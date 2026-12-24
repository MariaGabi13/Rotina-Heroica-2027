-- Execute UMA vez no SQL Editor, depois dos dois scripts da etapa 1.
begin;
alter table public.goals add unique(id,couple_id);

create function public.my_couple() returns uuid language sql stable security definer set search_path='' as
$$ select couple_id from public.couple_members where user_id=auth.uid() $$;

create table public.projects(
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null default public.my_couple(),
  goal_id uuid not null,
  name text not null check (length(name) between 1 and 160),
  status text not null default 'Planejado' check (status in ('Planejado','Em andamento','Em espera','Concluído','Cancelado')),
  due_date date,
  unique(id,couple_id),
  foreign key(goal_id,couple_id) references public.goals(id,couple_id) on delete cascade);

create table public.milestones(
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null default public.my_couple(),
  project_id uuid not null,
  name text not null check (length(name) between 1 and 160),
  weight int not null default 1 check (weight between 1 and 100),
  due_date date,
  unique(id,couple_id),
  foreign key(project_id,couple_id) references public.projects(id,couple_id) on delete cascade);

create table public.actions(
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null default public.my_couple(),
  milestone_id uuid not null,
  name text not null check (length(name) between 1 and 160),
  priority text not null default 'Média' check (priority in ('Alta','Média','Baixa')),
  status text not null default 'Não iniciada' check (status in ('Não iniciada','Em andamento','Concluída','Adiada','Cancelada')),
  due_date date,
  foreign key(milestone_id,couple_id) references public.milestones(id,couple_id) on delete cascade);

do $$
declare t text;
begin
  foreach t in array array['projects','milestones','actions'] loop
    execute format('alter table public.%I
      add owner_id uuid not null default auth.uid() references public.profiles,
      add assignee_id uuid,
      add created_at timestamptz not null default now(),
      add updated_at timestamptz not null default now(),
      add foreign key(couple_id,assignee_id) references public.couple_members(couple_id,user_id)', t);
    execute format('create index on public.%I(couple_id)', t);
    execute format('create trigger touch before update on public.%I for each row execute function public.touch_goal()', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy r on public.%I for select to authenticated using (public.is_member(couple_id))', t);
    execute format('create policy i on public.%I for insert to authenticated with check (public.is_member(couple_id) and owner_id=auth.uid())', t);
    execute format('create policy u on public.%I for update to authenticated using (public.is_member(couple_id) and (assignee_id is null or auth.uid() in (owner_id,assignee_id))) with check (public.is_member(couple_id))', t);
    execute format('create policy d on public.%I for delete to authenticated using (public.is_member(couple_id) and (assignee_id is null or owner_id=auth.uid()))', t);
    execute format('revoke all on public.%I from anon,authenticated', t);
    execute format('grant select,insert,update,delete on public.%I to authenticated', t);
    execute format('alter publication supabase_realtime add table public.%I', t);
  end loop;
end $$;
revoke execute on function public.my_couple() from public,anon;
grant execute on function public.my_couple() to authenticated;
commit;
