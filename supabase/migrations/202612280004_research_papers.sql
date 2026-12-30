-- Research papers: a shared library of openly licensed papers, shorter AI-made versions of each,
-- requests for missing papers, and each person's own reading place. Plan: docs/research-papers.md.
-- Apply after 202612280003_owner_doctor_signing.sql. No patient data belongs in any of these tables.
-- Papers and versions are written only by the batch job in scripts/research, with the secret key.

-- THE ONE SWITCH for who can use this feature. Every rule below calls it. It is open to all clinic
-- staff only while the feature is being built; supabase/later/research_doctors_only.sql closes it.
create or replace function public.can_read_research()
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.clinic_memberships m where m.user_id = public.current_actor_id());
$$;

create table public.research_papers (
  id uuid primary key default gen_random_uuid(),
  pmcid text not null unique,
  doi text,
  title text not null,
  authors text not null,
  journal text not null default '',
  published_year int,
  specialty text not null check (specialty in ('DERMATOLOGY', 'ORTHOPAEDICS')),
  -- Only licences that allow shortened versions and commercial use.
  license_code text not null check (license_code in ('CC BY', 'CC0')),
  license_url text not null check (license_url like 'https://creativecommons.org/%'),
  source_url text not null check (source_url like 'https://%'),
  blocks jsonb not null check (jsonb_typeof(blocks) = 'array' and jsonb_array_length(blocks) > 0),
  word_count int not null check (word_count > 0),
  withdrawn_at timestamptz,
  withdrawn_reason text,
  created_at timestamptz not null default now()
);

create table public.research_versions (
  id uuid primary key default gen_random_uuid(),
  paper_id uuid not null references public.research_papers (id) on delete cascade,
  minutes int not null check (minutes in (5, 10, 15, 20, 30)),
  blocks jsonb not null check (jsonb_typeof(blocks) = 'array' and jsonb_array_length(blocks) > 0),
  word_count int not null check (word_count > 0),
  model text not null,
  prompt_version text not null,
  review_state text not null default 'WAITING' check (review_state in ('WAITING', 'APPROVED', 'REJECTED')),
  reviewed_by text,
  reviewed_by_name text,
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz not null default now(),
  unique (paper_id, minutes),
  unique (id, paper_id, minutes),
  check ((review_state = 'WAITING') = (reviewed_by is null))
);

-- Doctors trusted to approve versions for every clinic. Anyone can open a clinic and call themselves
-- a doctor, so this list is kept by hand in the Supabase dashboard (supabase/README.md).
create table public.research_reviewers (
  user_id text primary key,
  added_at timestamptz not null default now()
);

create table public.research_requests (
  id uuid primary key default gen_random_uuid(),
  requested_by text not null,
  query text not null check (char_length(query) between 5 and 300),
  state text not null default 'WAITING' check (state in ('WAITING', 'ADDED', 'LINK_ONLY', 'NOT_FOUND')),
  paper_id uuid references public.research_papers (id) on delete set null,
  link_url text check (link_url is null or link_url like 'https://%'),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create unique index research_requests_no_repeat on public.research_requests (requested_by, lower(query)) where state = 'WAITING';

-- minutes = 0 is the complete paper. The place is a numbered block of text, so it fits any screen.
create table public.research_positions (
  user_id text not null,
  paper_id uuid not null references public.research_papers (id) on delete cascade,
  minutes int not null,
  version_id uuid,
  block int not null check (block >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, paper_id, minutes),
  check ((minutes = 0) = (version_id is null)),
  foreign key (version_id, paper_id, minutes) references public.research_versions (id, paper_id, minutes) on delete cascade
);

create or replace function public.is_research_reviewer()
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.research_reviewers r where r.user_id = public.current_actor_id())
    and exists (
      select 1 from public.clinic_memberships m
      where m.user_id = public.current_actor_id() and (m.role = 'DOCTOR' or (m.is_owner and m.is_doctor))
    );
$$;

-- Approve a version, turn it down, or take down one that was approved.
create or replace function public.review_research_version(p_version_id uuid, p_approve boolean, p_note text)
returns boolean language plpgsql security definer set search_path = public
as $$
declare
  actor_id text := public.current_actor_id();
begin
  if not public.is_research_reviewer() then
    raise exception 'REVIEWER_ONLY: Only a doctor on the reviewer list can do this.';
  end if;
  if p_approve is null then
    raise exception 'INVALID_CHOICE: Say yes or no.';
  end if;
  if not p_approve and coalesce(btrim(p_note), '') = '' then
    raise exception 'REASON_NEEDED: Say what is wrong with this version.';
  end if;
  update public.research_versions set
    review_state = case when p_approve then 'APPROVED' else 'REJECTED' end,
    reviewed_by = actor_id,
    reviewed_by_name = coalesce((select p.full_name from public.profiles p where p.id = actor_id), ''),
    reviewed_at = now(),
    review_note = nullif(btrim(p_note), '')
  where id = p_version_id;
  if not found then
    raise exception 'NOT_FOUND: This version no longer exists.';
  end if;
  return p_approve;
end;
$$;

create or replace function public.request_research_paper(p_query text)
returns public.research_requests language plpgsql security definer set search_path = public
as $$
declare
  actor_id text := public.current_actor_id();
  wanted text := btrim(regexp_replace(coalesce(p_query, ''), '\s+', ' ', 'g'));
  result public.research_requests;
begin
  if not public.can_read_research() then
    raise exception 'NOT_ALLOWED: You can''t ask for papers.';
  end if;
  if char_length(wanted) not between 5 and 300 then
    raise exception 'INVALID_REQUEST: Write a title, DOI or link of 5 to 300 characters.';
  end if;
  perform pg_advisory_xact_lock(hashtext('research_request:' || actor_id));
  select * into result from public.research_requests r
  where r.requested_by = actor_id and r.state = 'WAITING' and lower(r.query) = lower(wanted);
  if found then return result; end if;
  if (select count(*) from public.research_requests r where r.requested_by = actor_id and r.state = 'WAITING') >= 20 then
    raise exception 'TOO_MANY: You already have 20 papers waiting.';
  end if;
  insert into public.research_requests (requested_by, query) values (actor_id, wanted) returning * into result;
  return result;
end;
$$;

-- Runs with the caller's own rights, so it can only save a place in something they can open.
create or replace function public.save_research_place(p_paper_id uuid, p_minutes int, p_block int)
returns int language plpgsql security invoker set search_path = public
as $$
declare
  found_version uuid;
  block_count int;
begin
  if p_minutes = 0 then
    select jsonb_array_length(p.blocks) into block_count from public.research_papers p where p.id = p_paper_id;
  else
    select v.id, jsonb_array_length(v.blocks) into found_version, block_count
    from public.research_versions v where v.paper_id = p_paper_id and v.minutes = p_minutes;
  end if;
  if block_count is null or p_block is null or p_block < 0 or p_block >= block_count then
    raise exception 'INVALID_PLACE: This place is not in the text.';
  end if;
  insert into public.research_positions (user_id, paper_id, minutes, version_id, block)
  values (public.current_actor_id(), p_paper_id, p_minutes, found_version, p_block)
  on conflict (user_id, paper_id, minutes) do update
    set version_id = excluded.version_id, block = excluded.block, updated_at = now();
  return p_block;
end;
$$;

-- Where I stopped in each text, with its length, so the list can show "60% read" without loading it.
create or replace function public.my_research_places()
returns jsonb language sql stable security invoker set search_path = public
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'paper_id', s.paper_id, 'minutes', s.minutes, 'block', s.block, 'updated_at', s.updated_at,
    'blocks', jsonb_array_length(coalesce(v.blocks, p.blocks))
  ) order by s.updated_at desc), '[]'::jsonb)
  from public.research_positions s
  join public.research_papers p on p.id = s.paper_id
  left join public.research_versions v on v.id = s.version_id
  where s.minutes = 0 or v.review_state = 'APPROVED';
$$;

alter table public.research_papers enable row level security;
alter table public.research_versions enable row level security;
alter table public.research_reviewers enable row level security;
alter table public.research_requests enable row level security;
alter table public.research_positions enable row level security;

create policy research_papers_read on public.research_papers for select to authenticated
  using ((select public.can_read_research()) and withdrawn_at is null);
create policy research_versions_read on public.research_versions for select to authenticated
  using (
    (select public.can_read_research())
    and (review_state = 'APPROVED' or (select public.is_research_reviewer()))
    and exists (select 1 from public.research_papers p where p.id = paper_id)
  );
create policy research_requests_read_own on public.research_requests for select to authenticated
  using ((select public.can_read_research()) and requested_by = (select public.current_actor_id()));
create policy research_positions_own on public.research_positions for all to authenticated
  using ((select public.can_read_research()) and user_id = (select public.current_actor_id()))
  with check ((select public.can_read_research()) and user_id = (select public.current_actor_id()));

-- Supabase gives new tables and functions wide default rights, so start from nothing.
revoke all on public.research_papers, public.research_versions, public.research_reviewers,
  public.research_requests, public.research_positions from public, anon, authenticated;
grant select on public.research_papers, public.research_versions, public.research_requests to authenticated;
grant select, insert, update on public.research_positions to authenticated;

revoke all on function public.can_read_research(), public.is_research_reviewer(), public.my_research_places(),
  public.review_research_version(uuid, boolean, text), public.request_research_paper(text),
  public.save_research_place(uuid, int, int) from public, anon;
grant execute on function public.can_read_research(), public.is_research_reviewer(), public.my_research_places(),
  public.review_research_version(uuid, boolean, text), public.request_research_paper(text),
  public.save_research_place(uuid, int, int) to authenticated;

-- The batch job's role. It exists on Supabase but not in the local test database.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant select, insert, update, delete on public.research_papers, public.research_versions, public.research_requests to service_role;
  end if;
end;
$$;
