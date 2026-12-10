-- Lightweight online presence for shared LT Workspace documents.
create table if not exists public.workspace_presence (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.workspace_items(id) on delete cascade,
  owner_email text not null,
  user_email text not null,
  is_editing boolean not null default false,
  last_seen timestamptz not null default now(),
  unique (item_id, user_email)
);
create index if not exists workspace_presence_item_seen_idx
  on public.workspace_presence(item_id, last_seen desc);
alter table public.workspace_presence enable row level security;
