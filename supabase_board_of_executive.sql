-- ============================================================================
-- RINZ GROUP — BOARD OF EXECUTIVE ROOM (DISKUSI & VOTING KEBIJAKAN PENTING)
-- Akses eksklusif: C-Suite, Holding Admin, Level >= 9, dan Pemegang Saham (> 0%)
-- Jalankan SETELAH supabase_psa_phase4_asset_billing.sql
-- ============================================================================

-- 1. Helper akses Board of Executive
create or replace function public.is_board_member()
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1
    from public.employee_profiles ep
    left join public.job_positions jp on jp.id = ep.position_id
    where ep.id = auth.uid()
      and (
        coalesce(ep.level, 0) >= 9
        or coalesce(jp.category, '') = 'C-Suite'
        or coalesce(ep.app_role, '') = 'holding_admin'
        or public.my_share_pct() > 0
      )
  );
$$;

-- 2. Daftar Usulan Kebijakan / Voting
create table if not exists public.board_proposals (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  summary text not null default '',
  category text not null default 'kebijakan'
    check (category in ('kebijakan', 'anggaran', 'ekspansi', 'struktur', 'lainnya')),
  voting_mode text not null default 'headcount'
    check (voting_mode in ('headcount', 'equity')),
  status text not null default 'open'
    check (status in ('open', 'approved', 'rejected', 'closed')),
  created_by uuid not null references public.employee_profiles(id) on delete restrict,
  closes_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Suara Voting (1 suara per anggota per usulan, bisa ubah selama masih open)
create table if not exists public.board_votes (
  id uuid primary key default gen_random_uuid(),
  proposal_id uuid not null references public.board_proposals(id) on delete cascade,
  voter_id uuid not null references public.employee_profiles(id) on delete cascade,
  choice text not null check (choice in ('approve', 'reject', 'abstain')),
  weight_pct numeric(5,2) not null default 0,
  note text not null default '',
  updated_at timestamptz not null default now(),
  unique (proposal_id, voter_id)
);

-- 4. Diskusi Ruang Board (per usulan atau diskusi umum jika proposal_id null)
create table if not exists public.board_messages (
  id uuid primary key default gen_random_uuid(),
  proposal_id uuid references public.board_proposals(id) on delete cascade,
  sender_id uuid not null references public.employee_profiles(id) on delete cascade,
  content text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_board_votes_proposal on public.board_votes(proposal_id);
create index if not exists idx_board_messages_proposal on public.board_messages(proposal_id, created_at asc);

-- 5. Row Level Security (ketat: hanya anggota Board of Executive)
alter table public.board_proposals enable row level security;
alter table public.board_votes enable row level security;
alter table public.board_messages enable row level security;

drop policy if exists "Board members can view proposals" on public.board_proposals;
create policy "Board members can view proposals"
  on public.board_proposals for select
  using (public.is_board_member());

drop policy if exists "Board members can create proposals" on public.board_proposals;
create policy "Board members can create proposals"
  on public.board_proposals for insert
  with check (public.is_board_member() and auth.uid() = created_by);

drop policy if exists "Board creator or majority director can update proposals" on public.board_proposals;
create policy "Board creator or majority director can update proposals"
  on public.board_proposals for update
  using (
    public.is_board_member()
    and (created_by = auth.uid() or public.is_majority_director() or public.has_psa_role(array['holding_admin']))
  );

drop policy if exists "Board members can view votes" on public.board_votes;
create policy "Board members can view votes"
  on public.board_votes for select
  using (public.is_board_member());

drop policy if exists "Board members can cast own vote" on public.board_votes;
create policy "Board members can cast own vote"
  on public.board_votes for insert
  with check (public.is_board_member() and auth.uid() = voter_id);

drop policy if exists "Board members can update own vote" on public.board_votes;
create policy "Board members can update own vote"
  on public.board_votes for update
  using (public.is_board_member() and auth.uid() = voter_id);

drop policy if exists "Board members can view messages" on public.board_messages;
create policy "Board members can view messages"
  on public.board_messages for select
  using (public.is_board_member());

drop policy if exists "Board members can send messages" on public.board_messages;
create policy "Board members can send messages"
  on public.board_messages for insert
  with check (public.is_board_member() and auth.uid() = sender_id);

-- 6. Realtime
alter publication supabase_realtime add table public.board_proposals;
alter publication supabase_realtime add table public.board_votes;
alter publication supabase_realtime add table public.board_messages;
