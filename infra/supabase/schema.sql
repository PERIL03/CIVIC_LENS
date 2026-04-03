-- Supabase schema for Civic Lens
create extension if not exists pgcrypto;

create table if not exists public.issues (
  id uuid primary key default gen_random_uuid(),
  lat double precision not null,
  lng double precision not null,
  note text,
  ai jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists public.upvotes (
  issue_id uuid not null references public.issues(id) on delete cascade,
  user_key text not null,
  created_at timestamptz not null default now(),
  primary key (issue_id, user_key)
);

create index if not exists idx_issues_created_at on public.issues (created_at desc);
create index if not exists idx_issues_ai_civic_issue on public.issues ((ai->>'civic_issue'));
