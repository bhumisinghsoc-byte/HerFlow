-- Draft for a fresh, isolated Supabase test project. No health records.
begin;
create schema hf_private;
revoke all on schema hf_private from public, anon, authenticated;
create table hf_private.pilot (
 uid uuid primary key references auth.users on delete cascade,
 alias text not null unique check(char_length(alias) between 3 and 30)
);
create table hf_private.entries (
 id uuid primary key default gen_random_uuid(),
 author uuid not null references hf_private.pilot on delete cascade,
 kind text not null check(kind in ('story','question','reply')),
 parent uuid references hf_private.entries on delete cascade,
 body text not null check(char_length(trim(body)) between 1 and 3000),
 state text not null default 'pending' check(state in ('pending','approved','rejected','hidden')),
 created timestamptz not null default now(),
 check((kind='reply')=(parent is not null))
);
create table hf_private.reports (
 entry uuid references hf_private.entries on delete cascade,
 reporter uuid references hf_private.pilot on delete cascade,
 reason text not null check(reason in ('identity','harm','abuse')),
 created timestamptz not null default now(), primary key(entry,reporter)
);
alter table hf_private.pilot enable row level security;
alter table hf_private.entries enable row level security;
alter table hf_private.reports enable row level security;
revoke all on all tables in schema hf_private from public,anon,authenticated;
-- No client writes. A future trusted moderation service must enforce membership,
-- limits, consent and one-level replies before any insertion.
create function public.hf_feed() returns table
 (id uuid,kind text,parent uuid,alias text,body text,created timestamptz)
 language sql stable security definer set search_path='' as $$
 select e.id,e.kind,e.parent,p.alias,e.body,e.created
 from hf_private.entries e join hf_private.pilot p on p.uid=e.author
 where exists(select 1 from hf_private.pilot m where m.uid=auth.uid())
 and e.state='approved' and (e.parent is null or exists
 (select 1 from hf_private.entries root where root.id=e.parent and root.parent is null and root.state='approved'))
 order by e.created desc limit 50
$$;
revoke all on function public.hf_feed() from public,anon,authenticated;
grant execute on function public.hf_feed() to authenticated;
commit;
