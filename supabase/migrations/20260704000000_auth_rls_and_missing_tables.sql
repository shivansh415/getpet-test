-- Adds the two tables the app references but the DB lacks
-- (verification_requests, favorites) and the RLS write policies
-- needed once users authenticate as the `authenticated` role.

-- ── 1. verification_requests (used by GetVerifiedScreen, BreederHome, admin functions) ──
create table if not exists public.verification_requests (
  id           uuid primary key default gen_random_uuid(),
  breeder_id   uuid not null references public.breeders(id) on delete cascade,
  documents    text[] not null default '{}',
  status       text not null default 'pending' check (status in ('pending','approved','rejected')),
  submitted_at timestamptz not null default now(),
  reviewed_at  timestamptz
);
alter table public.verification_requests enable row level security;

create policy "Breeders read own verification requests"
  on public.verification_requests for select
  using (breeder_id in (select id from public.breeders where user_id = auth.uid()));

create policy "Breeders submit verification requests"
  on public.verification_requests for insert
  with check (breeder_id in (select id from public.breeders where user_id = auth.uid()));

-- ── 2. favorites (Saved tab) ──
create table if not exists public.favorites (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.users(id) on delete cascade,
  listing_id uuid not null references public.listings(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, listing_id)
);
alter table public.favorites enable row level security;

create policy "Users read own favorites"
  on public.favorites for select using (auth.uid() = user_id);
create policy "Users add own favorites"
  on public.favorites for insert with check (auth.uid() = user_id);
create policy "Users remove own favorites"
  on public.favorites for delete using (auth.uid() = user_id);

-- ── 3. users: profile row is created/updated by its owner on login ──
create policy "Users insert own profile"
  on public.users for insert with check (auth.uid() = id);
create policy "Users update own profile"
  on public.users for update using (auth.uid() = id) with check (auth.uid() = id);

-- ── 4. breeders: owners manage their breeder profile ──
create policy "Users create own breeder profile"
  on public.breeders for insert with check (auth.uid() = user_id);
create policy "Users update own breeder profile"
  on public.breeders for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ── 5. listings: owning breeder writes ──
create policy "Breeders insert own listings"
  on public.listings for insert
  with check (breeder_id in (select id from public.breeders where user_id = auth.uid()));
create policy "Breeders update own listings"
  on public.listings for update
  using (breeder_id in (select id from public.breeders where user_id = auth.uid()));
create policy "Breeders delete own listings"
  on public.listings for delete
  using (breeder_id in (select id from public.breeders where user_id = auth.uid()));

-- ── 6. reviews: anyone can read, buyers write their own ──
create policy "Public can read reviews"
  on public.reviews for select using (true);
create policy "Buyers write own reviews"
  on public.reviews for insert with check (auth.uid() = buyer_id);

-- ── 7. owner-only reads for private tables ──
create policy "Users read own subscriptions"
  on public.subscriptions for select using (auth.uid() = user_id);
create policy "Buyers read own unlocks"
  on public.contacts_unlocked for select using (auth.uid() = buyer_id);

-- ── 8. reports: authenticated users can file ──
create policy "Users file own reports"
  on public.reports for insert with check (auth.uid() = reporter_id);
