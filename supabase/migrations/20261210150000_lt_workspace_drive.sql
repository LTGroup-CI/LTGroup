-- LT GROUP Workspace and Drive foundation.
-- Additive migration: preserves all existing application data.
create table if not exists public.workspace_items (
  id uuid primary key default gen_random_uuid(),
  owner_email text not null,
  name text not null,
  item_type text not null check (item_type in ('folder','document','spreadsheet','presentation','file')),
  parent_id uuid references public.workspace_items(id) on delete cascade,
  content jsonb not null default '{}'::jsonb,
  storage_path text,
  mime_type text,
  size_bytes bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists workspace_items_owner_parent_idx on public.workspace_items(owner_email, parent_id, updated_at desc);
create index if not exists workspace_items_owner_type_idx on public.workspace_items(owner_email, item_type, updated_at desc);
alter table public.workspace_items enable row level security;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('lt-drive', 'lt-drive', false, 26214400, null)
on conflict (id) do update set public = false, file_size_limit = 26214400, allowed_mime_types = null;
