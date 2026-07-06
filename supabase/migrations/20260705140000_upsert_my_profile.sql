-- Profile writes for the signed-in user. A plain upsert from the client fails
-- because the authenticated role only has column-level SELECT on users (PII
-- lockdown) and INSERT..ON CONFLICT DO UPDATE requires table SELECT. This
-- SECURITY DEFINER function performs the write against the caller's own row
-- (auth.uid()) and returns the full row.
create or replace function public.upsert_my_profile(
  p_name  text,
  p_role  text default null,
  p_city  text default null,
  p_phone text default null
)
returns setof public.users
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;

  insert into public.users (id, email, name, role, city, phone)
  values (
    uid,
    (select email from auth.users where id = uid),
    p_name,
    coalesce(nullif(p_role, ''), 'buyer'),
    p_city,
    p_phone
  )
  on conflict (id) do update set
    name  = coalesce(nullif(p_name, ''),  public.users.name),
    role  = coalesce(nullif(p_role, ''),  public.users.role),
    city  = p_city,
    phone = p_phone;

  return query select * from public.users where id = uid;
end;
$$;

grant execute on function public.upsert_my_profile(text, text, text, text) to authenticated;
