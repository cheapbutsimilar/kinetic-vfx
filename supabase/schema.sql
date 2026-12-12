-- Supabase SQL Editor에서 실행. 계정별 비공개 라이브러리.
begin;

create table if not exists public.fract_library (
  owner uuid not null references auth.users(id) on delete cascade,
  id uuid not null,
  modified bigint not null,
  deleted boolean not null default false,
  payload jsonb not null check (payload->>'kind' in ('media','look')),
  primary key (owner, id)
);
alter table public.fract_library enable row level security;
revoke all on public.fract_library from anon, authenticated;
grant select, insert, update on public.fract_library to authenticated;
drop policy if exists fract_owner on public.fract_library;
create policy fract_owner on public.fract_library for all to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));

-- 이전 버전이 뒤늦게 도착해도 삭제되거나 편집된 항목을 복원하지 않는다.
create or replace function public.fract_guard_version() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.modified <= old.modified or old.deleted then return null; end if;
  return new;
end;
$$;
drop trigger if exists fract_version on public.fract_library;
create trigger fract_version before update on public.fract_library
  for each row execute function public.fract_guard_version();

insert into storage.buckets (id, name, public) values ('fract-media','fract-media',false)
  on conflict (id) do update set public = false;
drop policy if exists fract_private_files on storage.objects;
create policy fract_private_files on storage.objects for all to authenticated
  using (bucket_id = 'fract-media' and (storage.foldername(name))[1] = (select auth.uid()::text))
  with check (bucket_id = 'fract-media' and (storage.foldername(name))[1] = (select auth.uid()::text));

commit;
