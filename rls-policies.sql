-- 2º arquivo.
create function public.is_member(c uuid) returns boolean language sql stable security definer set search_path='' as
$$ select exists(select 1 from public.couple_members where couple_id=c and user_id=auth.uid()) $$;

alter table public.profiles enable row level security;
alter table public.couples enable row level security;
alter table public.couple_members enable row level security;
alter table public.couple_invitations enable row level security; -- sem políticas: só via funções
alter table public.goals enable row level security;

create policy p_read on public.profiles for select to authenticated using (
  id=auth.uid() or exists(select 1 from public.couple_members m where m.user_id=profiles.id and public.is_member(m.couple_id)));
create policy p_edit on public.profiles for update to authenticated using (id=auth.uid()) with check (id=auth.uid());
create policy c_read on public.couples for select to authenticated using (public.is_member(id));
create policy m_read on public.couple_members for select to authenticated using (public.is_member(couple_id));

create policy g_read on public.goals for select to authenticated using (public.is_member(couple_id));
create policy g_add on public.goals for insert to authenticated with check (
  public.is_member(couple_id) and owner_id=auth.uid() and (assignee_id is null or exists(
  select 1 from public.couple_members m where m.couple_id=goals.couple_id and m.user_id=assignee_id)));
create policy g_edit on public.goals for update to authenticated
  using (public.is_member(couple_id) and (assignee_id is null or auth.uid() in (owner_id,assignee_id)))
  with check (public.is_member(couple_id) and (assignee_id is null or exists(
  select 1 from public.couple_members m where m.couple_id=goals.couple_id and m.user_id=assignee_id)));
create policy g_del on public.goals for delete to authenticated
  using (public.is_member(couple_id) and (owner_id=auth.uid() or assignee_id is null));

create function public.create_couple(couple_name text) returns uuid language plpgsql security definer set search_path='' as $$
declare c uuid;
begin
  if auth.uid() is null then raise exception 'Entre na sua conta'; end if;
  insert into public.couples(name) values(couple_name) returning id into c;
  insert into public.couple_members(couple_id,user_id) values(c,auth.uid());
  return c;
end $$;

create function public.create_invite() returns text language plpgsql security definer set search_path='' as $$
declare c uuid; t text := replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
begin
  select couple_id into c from public.couple_members where user_id=auth.uid();
  if c is null then raise exception 'Crie o espaço primeiro'; end if;
  if (select count(*) from public.couple_members where couple_id=c)>=2 then raise exception 'O espaço já tem duas pessoas'; end if;
  delete from public.couple_invitations where couple_id=c and used_at is null;
  insert into public.couple_invitations(couple_id,token_hash) values(c, encode(sha256(convert_to(t,'utf8')),'hex'));
  return t;
end $$;

create function public.accept_invite(token text) returns uuid language plpgsql security definer set search_path='' as $$
declare i public.couple_invitations;
begin
  if auth.uid() is null then raise exception 'Entre na sua conta'; end if;
  select * into i from public.couple_invitations
   where token_hash=encode(sha256(convert_to(token,'utf8')),'hex') and used_at is null and expires_at>now() for update;
  if i.id is null then raise exception 'Convite inválido ou expirado'; end if;
  perform 1 from public.couples where id=i.couple_id for update;
  if (select count(*) from public.couple_members where couple_id=i.couple_id)>=2 then raise exception 'Espaço completo'; end if;
  insert into public.couple_members(couple_id,user_id) values(i.couple_id,auth.uid());
  update public.couple_invitations set used_at=now() where id=i.id;
  return i.couple_id;
end $$;

revoke all on public.profiles,public.couples,public.couple_members,public.couple_invitations,public.goals from anon,authenticated;
grant select on public.profiles,public.couples,public.couple_members to authenticated;
grant update(name) on public.profiles to authenticated;
grant select,insert,update,delete on public.goals to authenticated;
revoke execute on function public.create_couple(text),public.create_invite(),public.accept_invite(text) from public,anon;
grant execute on function public.create_couple(text),public.create_invite(),public.accept_invite(text) to authenticated;
