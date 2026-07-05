-- Security lockdown + marketplace completion:
-- PII column privileges, listings visibility, review integrity,
-- payments + events tables, storage buckets, breeder dashboard RPC.

-- ── 1. users: phone/email no longer publicly readable ──
-- Clients keep name/role/city (needed for review attribution & display).
-- Own full row comes from get_my_profile(); phone reveals go through the
-- unlock-gated edge function.
revoke select on public.users from anon, authenticated;
grant select (id, name, role, city, created_at) on public.users to anon, authenticated;

create or replace function public.get_my_profile()
returns setof public.users
language sql security definer set search_path = public stable
as $$ select * from public.users where id = auth.uid() $$;

-- ── 2. breeders: exact coordinates are paywalled ──
revoke select on public.breeders from anon, authenticated;
grant select (id, user_id, name, verified, city, city_lat, city_lng, member_since, created_at)
  on public.breeders to anon, authenticated;

-- ── 3. listings: only available ones are public; owners and unlockers see the rest ──
drop policy if exists "Public can read listings" on public.listings;
create policy "Public reads available listings"
  on public.listings for select using (status = 'available');
create policy "Breeders read own listings"
  on public.listings for select
  using (breeder_id in (select id from public.breeders where user_id = auth.uid()));
create policy "Buyers read unlocked listings"
  on public.listings for select
  using (exists (select 1 from public.contacts_unlocked cu
                 where cu.buyer_id = auth.uid() and cu.listing_id = listings.id));

-- ── 4. reviews: unlock required server-side, one per breeder, own edit/delete ──
drop policy if exists "Buyers write own reviews" on public.reviews;
create policy "Buyers review unlocked breeders"
  on public.reviews for insert
  with check (
    auth.uid() = buyer_id
    and exists (select 1 from public.contacts_unlocked cu
                where cu.buyer_id = auth.uid() and cu.breeder_id = reviews.breeder_id)
  );
create policy "Buyers update own reviews"
  on public.reviews for update using (auth.uid() = buyer_id) with check (auth.uid() = buyer_id);
create policy "Buyers delete own reviews"
  on public.reviews for delete using (auth.uid() = buyer_id);
alter table public.reviews add constraint reviews_one_per_breeder unique (buyer_id, breeder_id);

-- ── 5. breeders see unlocks of their own profile (dashboard) ──
create policy "Breeders read own profile unlocks"
  on public.contacts_unlocked for select
  using (breeder_id in (select id from public.breeders where user_id = auth.uid()));

-- ── 6. payments: order-bound payment records (anti-replay, amount binding) ──
create table if not exists public.payments (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references public.users(id) on delete cascade,
  plan                text not null,
  amount              integer not null, -- paise
  razorpay_order_id   text not null unique,
  razorpay_payment_id text unique,
  status              text not null default 'created' check (status in ('created','paid','failed')),
  created_at          timestamptz not null default now(),
  paid_at             timestamptz
);
alter table public.payments enable row level security;
create policy "Users read own payments"
  on public.payments for select using (auth.uid() = user_id);

-- ── 7. events: product analytics (write-only for clients) ──
create table if not exists public.events (
  id         bigint generated always as identity primary key,
  user_id    uuid,
  event      text not null,
  properties jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.events enable row level security;
create policy "Users insert own events"
  on public.events for insert with check (auth.uid() = user_id);
create index if not exists events_created_idx on public.events (created_at desc);
create index if not exists events_event_idx on public.events (event, created_at desc);

-- ── 8. storage: public listing photos, private verification docs ──
insert into storage.buckets (id, name, public) values ('listing-photos', 'listing-photos', true)
  on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('verification-docs', 'verification-docs', false)
  on conflict (id) do nothing;

create policy "Users upload own listing photos"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'listing-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Public reads listing photos"
  on storage.objects for select using (bucket_id = 'listing-photos');
create policy "Users upload own verification docs"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'verification-docs' and (storage.foldername(name))[1] = auth.uid()::text);
-- (no client select on verification-docs: admin functions sign URLs with service role)

-- ── 9. breeder dashboard stats ──
create or replace function public.get_breeder_dashboard()
returns jsonb
language plpgsql security definer set search_path = public stable
as $$
declare
  b_id uuid;
  result jsonb;
begin
  select id into b_id from breeders where user_id = auth.uid();
  if b_id is null then return null; end if;
  select jsonb_build_object(
    'views', (select count(*) from events e
              where e.event = 'listing_view' and e.properties->>'breeder_id' = b_id::text),
    'unlocks_total', (select count(*) from contacts_unlocked cu where cu.breeder_id = b_id),
    'unlocks_month', (select count(*) from contacts_unlocked cu
                      where cu.breeder_id = b_id and cu.unlocked_at >= date_trunc('month', now())),
    'avg_rating', (select round(avg(rating)::numeric, 1) from reviews r where r.breeder_id = b_id),
    'recent', (
      select coalesce(jsonb_agg(x), '[]'::jsonb) from (
        select jsonb_build_object('type', 'unlock', 'at', cu.unlocked_at, 'listing', l.name) as x
        from contacts_unlocked cu
        left join listings l on l.id = cu.listing_id
        where cu.breeder_id = b_id
        order by cu.unlocked_at desc
        limit 5
      ) t
    )
  ) into result;
  return result;
end $$;
