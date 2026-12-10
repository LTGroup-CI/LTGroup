-- LT Workspace secure sharing foundation. Existing ownership and files remain unchanged.
create table if not exists public.workspace_members (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.workspace_items(id) on delete cascade,
  owner_email text not null,
  member_email text not null,
  permission text not null default 'editor' check (permission in ('viewer','editor')),
  invited_by text not null,
  created_at timestamptz not null default now(),
  unique (item_id, member_email),
  check (owner_email <> member_email)
);
create index if not exists workspace_members_member_idx
  on public.workspace_members(member_email, created_at desc);
create index if not exists workspace_members_owner_idx
  on public.workspace_members(owner_email, item_id);
alter table public.workspace_members enable row level security;
