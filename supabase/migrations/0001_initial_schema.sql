-- AhplaX initial database schema (Supabase / PostgreSQL)
-- Apply only after creating a Supabase project and reviewing this migration.
-- No real projects or scores are seeded.

create extension if not exists pgcrypto;

do $$ begin
  create type public.ahplax_role as enum ('reader', 'reviewer', 'admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.project_status as enum ('draft', 'published', 'archived');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.assessment_status as enum ('draft', 'in_review', 'published', 'withdrawn');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.evidence_status as enum ('pending', 'verified', 'rejected', 'expired');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.evidence_kind as enum (
    'official_documentation', 'audit_report', 'blockchain_explorer',
    'github_repository', 'team_disclosure', 'tokenomics_disclosure', 'other'
  );
exception when duplicate_object then null; end $$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  role public.ahplax_role not null default 'reader',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  ticker text,
  website_url text,
  chain text,
  description text,
  status public.project_status not null default 'draft',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint projects_name_nonempty check (length(trim(name)) > 0),
  constraint projects_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
);

create table if not exists public.evidence_sources (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  kind public.evidence_kind not null,
  title text not null,
  source_url text not null,
  publisher text,
  published_at timestamptz,
  checked_at timestamptz,
  status public.evidence_status not null default 'pending',
  reviewer_note text,
  submitted_by uuid references auth.users(id) on delete set null,
  reviewed_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint evidence_title_nonempty check (length(trim(title)) > 0),
  constraint evidence_url_nonempty check (length(trim(source_url)) > 0)
);

create table if not exists public.assessments (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  version integer not null check (version > 0),
  status public.assessment_status not null default 'draft',
  overall_score numeric(5,2),
  evidence_coverage numeric(5,2),
  confidence_label text,
  methodology_version text not null,
  summary text,
  limitations text,
  prepared_by uuid references auth.users(id) on delete set null,
  reviewed_by uuid references auth.users(id) on delete set null,
  published_at timestamptz,
  last_verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, version),
  constraint score_range check (overall_score is null or overall_score between 0 and 100),
  constraint coverage_range check (evidence_coverage is null or evidence_coverage between 0 and 100)
);

create table if not exists public.assessment_dimensions (
  id uuid primary key default gen_random_uuid(),
  assessment_id uuid not null references public.assessments(id) on delete cascade,
  dimension_key text not null,
  dimension_name text not null,
  proposed_weight numeric(5,2) not null check (proposed_weight between 0 and 100),
  score numeric(5,2) check (score is null or score between 0 and 100),
  rationale text,
  evidence_summary text,
  created_at timestamptz not null default now(),
  unique (assessment_id, dimension_key)
);

create table if not exists public.risk_findings (
  id uuid primary key default gen_random_uuid(),
  assessment_id uuid not null references public.assessments(id) on delete cascade,
  title text not null,
  description text not null,
  severity text not null check (severity in ('info', 'low', 'moderate', 'high', 'critical', 'unknown')),
  evidence_source_id uuid references public.evidence_sources(id) on delete set null,
  status text not null default 'open' check (status in ('open', 'monitoring', 'resolved', 'disputed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  table_name text not null,
  record_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists projects_status_idx on public.projects(status);
create index if not exists evidence_project_status_idx on public.evidence_sources(project_id, status);
create index if not exists assessments_project_status_idx on public.assessments(project_id, status);
create index if not exists risk_assessment_idx on public.risk_findings(assessment_id);

-- Role lookup runs with the function owner's privileges to avoid profiles RLS recursion.
create or replace function public.ahplax_is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.role in ('reviewer'::public.ahplax_role, 'admin'::public.ahplax_role)
  );
$$;

create or replace function public.ahplax_is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'admin'::public.ahplax_role
  );
$$;

create or replace function public.ahplax_set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.ahplax_create_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists ahplax_auth_user_profile on auth.users;
create trigger ahplax_auth_user_profile
after insert on auth.users
for each row execute procedure public.ahplax_create_profile();

do $$ declare t text; begin
  foreach t in array array['profiles','projects','evidence_sources','assessments','assessment_dimensions','risk_findings'] loop
    execute format('drop trigger if exists %I on public.%I', 'set_updated_at_' || t, t);
    execute format('create trigger %I before update on public.%I for each row execute procedure public.ahplax_set_updated_at()', 'set_updated_at_' || t, t);
  end loop;
end $$;

alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.evidence_sources enable row level security;
alter table public.assessments enable row level security;
alter table public.assessment_dimensions enable row level security;
alter table public.risk_findings enable row level security;
alter table public.audit_logs enable row level security;

-- A user can read their own profile. Role changes are not exposed to users.
create policy "Users read own profile" on public.profiles
for select to authenticated using (id = (select auth.uid()));
create policy "Admins read profiles" on public.profiles
for select to authenticated using (public.ahplax_is_admin());

-- Public access is limited to explicitly published research.
create policy "Public read published projects" on public.projects
for select to anon, authenticated using (status = 'published');
create policy "Staff manage projects" on public.projects
for all to authenticated using (public.ahplax_is_staff())
with check (public.ahplax_is_staff());

create policy "Public read verified evidence for published projects" on public.evidence_sources
for select to anon, authenticated using (
  status = 'verified' and exists (
    select 1 from public.projects p
    where p.id = project_id and p.status = 'published'
  )
);
create policy "Staff manage evidence" on public.evidence_sources
for all to authenticated using (public.ahplax_is_staff())
with check (public.ahplax_is_staff());

create policy "Public read published assessments" on public.assessments
for select to anon, authenticated using (
  status = 'published' and exists (
    select 1 from public.projects p
    where p.id = project_id and p.status = 'published'
  )
);
create policy "Staff manage assessments" on public.assessments
for all to authenticated using (public.ahplax_is_staff())
with check (public.ahplax_is_staff());

create policy "Public read dimensions of published assessments" on public.assessment_dimensions
for select to anon, authenticated using (
  exists (select 1 from public.assessments a
    where a.id = assessment_id and a.status = 'published')
);
create policy "Staff manage assessment dimensions" on public.assessment_dimensions
for all to authenticated using (public.ahplax_is_staff())
with check (public.ahplax_is_staff());

create policy "Public read findings of published assessments" on public.risk_findings
for select to anon, authenticated using (
  exists (select 1 from public.assessments a
    where a.id = assessment_id and a.status = 'published')
);
create policy "Staff manage risk findings" on public.risk_findings
for all to authenticated using (public.ahplax_is_staff())
with check (public.ahplax_is_staff());

create policy "Admins read audit logs" on public.audit_logs
for select to authenticated using (public.ahplax_is_admin());

-- Intentionally no client insert/update/delete policy for audit_logs.
-- Promote the first trusted account to admin manually in the Supabase SQL editor
-- after verifying its auth.users UUID. Never expose service-role credentials.
