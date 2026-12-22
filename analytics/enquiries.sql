-- Jelvinth Digital Studio — Project Enquiry Storage Schema
-- Run this SQL once in your Supabase SQL Editor (Project -> SQL Editor -> New query).

create table if not exists public.studio_enquiries (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  full_name text not null,
  email text not null,
  company text,
  country text not null,
  project_type text not null,
  budget text not null,
  timeline text not null,
  description text not null,
  status text not null default 'new'
);

create index if not exists idx_studio_enquiries_created_at
  on public.studio_enquiries (created_at desc);

-- Lock down table: no public anon/authenticated access; only server-side service_role key
alter table public.studio_enquiries enable row level security;

revoke all on table public.studio_enquiries from anon, authenticated;
