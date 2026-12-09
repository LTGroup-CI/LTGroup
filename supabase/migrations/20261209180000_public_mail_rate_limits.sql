-- Durable rate limits for public mail actions. No existing business data is changed.
create table if not exists public.mail_rate_limits (
  key_hash text primary key,
  window_started_at timestamptz not null default now(),
  request_count integer not null default 0 check (request_count >= 0)
);
alter table public.mail_rate_limits enable row level security;
create or replace function public.consume_mail_rate_limit(p_key text, p_limit integer, p_window_seconds integer)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_count integer;
begin
  if p_key is null or length(p_key) <> 64 or p_limit < 1 or p_window_seconds < 1 then return false; end if;
  insert into public.mail_rate_limits (key_hash, window_started_at, request_count)
  values (p_key, now(), 1)
  on conflict (key_hash) do update
    set window_started_at = case when public.mail_rate_limits.window_started_at <= now() - make_interval(secs => p_window_seconds) then now() else public.mail_rate_limits.window_started_at end,
        request_count = case when public.mail_rate_limits.window_started_at <= now() - make_interval(secs => p_window_seconds) then 1 else public.mail_rate_limits.request_count + 1 end
  returning request_count into v_count;
  return v_count <= p_limit;
end;
$$;
revoke all on table public.mail_rate_limits from public, anon, authenticated;
revoke all on function public.consume_mail_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_mail_rate_limit(text, integer, integer) to service_role;
