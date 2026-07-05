-- Server-side listing search: breed/name/city match, type filter, sort,
-- and pagination in one round-trip. Runs as the caller (security invoker),
-- so RLS still applies and only non-PII breeder fields are returned.
create or replace function public.search_listings(
  q     text default '',
  ptype text default 'all',
  sort  text default 'newest',
  lim   int  default 20,
  off   int  default 0
)
returns jsonb
language sql
stable
set search_path = public
as $$
  select coalesce(jsonb_agg(row), '[]'::jsonb) from (
    select jsonb_build_object(
      'id', l.id, 'name', l.name, 'breed', l.breed, 'type', l.type,
      'gender', l.gender, 'price', l.price, 'description', l.description,
      'photos', l.photos, 'is_new', l.is_new, 'dob', l.dob,
      'created_at', l.created_at, 'video_url', l.video_url,
      'health_cert_url', l.health_cert_url,
      'breeders', jsonb_build_object(
        'id', b.id, 'name', b.name, 'verified', b.verified,
        'city', b.city, 'member_since', b.member_since, 'user_id', b.user_id
      )
    ) as row
    from listings l
    join breeders b on b.id = l.breeder_id
    where l.status = 'available'
      and (ptype = 'all'
           or l.type = case when ptype = 'dogs' then 'dog'
                            when ptype = 'cats' then 'cat'
                            else ptype end)
      and (q = ''
           or l.breed ilike '%' || q || '%'
           or l.name  ilike '%' || q || '%'
           or b.city  ilike '%' || q || '%')
    order by
      case when sort = 'price_asc'  then l.price end asc  nulls last,
      case when sort = 'price_desc' then l.price end desc nulls last,
      case when sort = 'verified'   then b.verified::int end desc nulls last,
      l.created_at desc
    limit greatest(1, least(lim, 50))
    offset greatest(0, off)
  ) t;
$$;

grant execute on function public.search_listings(text, text, text, int, int) to anon, authenticated;
