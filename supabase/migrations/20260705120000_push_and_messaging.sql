-- Push notification tokens + in-app buyer/breeder messaging.

-- ── push tokens ──
create table if not exists public.push_tokens (
  user_id    uuid not null references public.users(id) on delete cascade,
  token      text not null,
  platform   text,
  updated_at timestamptz not null default now(),
  primary key (user_id, token)
);
alter table public.push_tokens enable row level security;
create policy "Users manage own push tokens"
  on public.push_tokens for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ── messages ──
create table if not exists public.messages (
  id           uuid primary key default gen_random_uuid(),
  sender_id    uuid not null references public.users(id) on delete cascade,
  recipient_id uuid not null references public.users(id) on delete cascade,
  listing_id   uuid references public.listings(id) on delete set null,
  body         text not null,
  created_at   timestamptz not null default now(),
  read_at      timestamptz
);
alter table public.messages enable row level security;
create index if not exists messages_pair_idx on public.messages (sender_id, recipient_id, created_at);
create index if not exists messages_recipient_idx on public.messages (recipient_id, created_at desc);

-- Participants can read their own threads.
create policy "Participants read messages"
  on public.messages for select
  using (auth.uid() = sender_id or auth.uid() = recipient_id);

-- Can only message a user you have an unlock relationship with (buyer↔breeder).
create policy "Send to unlocked counterpart"
  on public.messages for insert
  with check (
    auth.uid() = sender_id
    and exists (
      select 1 from public.contacts_unlocked cu
      join public.breeders b on b.id = cu.breeder_id
      where (cu.buyer_id = messages.sender_id    and b.user_id = messages.recipient_id)
         or (cu.buyer_id = messages.recipient_id and b.user_id = messages.sender_id)
    )
  );

-- Recipient can mark messages read.
create policy "Recipient updates read state"
  on public.messages for update
  using (auth.uid() = recipient_id) with check (auth.uid() = recipient_id);
