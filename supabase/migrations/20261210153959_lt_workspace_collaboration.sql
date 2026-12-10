-- LT Workspace collaboration foundation: comments and immutable document snapshots.
-- Additive only: existing workspace documents and Drive files are preserved.
create table if not exists public.workspace_versions (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.workspace_items(id) on delete cascade,
  owner_email text not null,
  editor_email text not null,
  name text not null,
  content jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists workspace_versions_item_created_idx
  on public.workspace_versions(item_id, created_at desc);

create table if not exists public.workspace_comments (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.workspace_items(id) on delete cascade,
  owner_email text not null,
  author_email text not null,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index if not exists workspace_comments_item_created_idx
  on public.workspace_comments(item_id, created_at desc);

alter table public.workspace_versions enable row level security;
alter table public.workspace_comments enable row level security;
