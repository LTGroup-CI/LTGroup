-- Atomic compare-and-save prevents collaborators from silently overwriting each other.
create or replace function public.workspace_save_if_current(
  p_item_id uuid,
  p_owner_email text,
  p_editor_email text,
  p_expected_updated_at timestamptz,
  p_name text,
  p_content jsonb
)
returns public.workspace_items
language plpgsql
security definer
set search_path = public
as $$
declare
  current_item public.workspace_items;
begin
  select * into current_item
  from public.workspace_items
  where id = p_item_id and owner_email = lower(p_owner_email)
  for update;

  if not found then
    raise exception 'Document introuvable ou accès refusé.';
  end if;

  if p_expected_updated_at is not null and current_item.updated_at <> p_expected_updated_at then
    raise exception 'CONFLICT: ce document vient d’être modifié par un autre collaborateur. Rechargez la dernière version avant de réenregistrer.'
      using errcode = '40001';
  end if;

  if current_item.content is distinct from p_content or current_item.name is distinct from p_name then
    insert into public.workspace_versions(item_id, owner_email, editor_email, name, content)
    values (current_item.id, lower(p_owner_email), lower(p_editor_email), current_item.name, coalesce(current_item.content, '{}'::jsonb));
  end if;

  update public.workspace_items
  set name = p_name, content = coalesce(p_content, '{}'::jsonb), updated_at = clock_timestamp()
  where id = p_item_id and owner_email = lower(p_owner_email)
  returning * into current_item;

  return current_item;
end;
$$;

revoke all on function public.workspace_save_if_current(uuid,text,text,timestamptz,text,jsonb) from public, anon, authenticated;
grant execute on function public.workspace_save_if_current(uuid,text,text,timestamptz,text,jsonb) to service_role;
