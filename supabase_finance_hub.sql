-- ============================================================================
-- RINZ GROUP FINANCIAL & DIGITAL ASSET HUB (100% IDR, Supabase Realtime)
-- ============================================================================

-- 1. Portfolio Aset Usaha & Bagi Hasil (Stock-style Holdings)
create table if not exists public.business_assets (
  id uuid primary key default gen_random_uuid(),
  ticker text unique not null,
  name text not null,
  ownership_pct numeric(5,2) not null default 0 check (ownership_pct >= 0 and ownership_pct <= 100),
  profit_source text not null default '',
  jago_pocket_keyword text default '',
  valuation_idr bigint not null default 0 check (valuation_idr >= 0),
  status text not null default 'active' check (status in ('active', 'paused', 'exited')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Mutasi Keuangan Terpusat (Bank Jago PDF & Manual, 100% IDR)
create table if not exists public.bank_mutations (
  id uuid primary key default gen_random_uuid(),
  tx_hash text unique,
  source text not null default 'jago_pdf' check (source in ('jago_pdf', 'manual')),
  direction text not null check (direction in ('IN', 'OUT')),
  amount_idr bigint not null check (amount_idr > 0),
  balance_after_idr bigint,
  pocket_name text default '',
  counterparty text default '',
  description text not null,
  business_asset_id uuid references public.business_assets(id) on delete set null,
  occurred_at timestamptz not null default now(),
  source_filename text,
  created_by uuid references public.employee_profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_bank_mutations_occurred_at on public.bank_mutations(occurred_at desc);
create index if not exists idx_bank_mutations_asset_id on public.bank_mutations(business_asset_id);

-- 3. Helper function untuk cek akses Chairman / CFO / Finance
create or replace function public.is_finance_admin()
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
        coalesce(ep.level, 0) >= 10
        or lower(coalesce(jp.title, '')) like '%cfo%'
        or lower(coalesce(jp.title, '')) like '%finance%'
        or lower(coalesce(jp.title, '')) like '%auditor%'
      )
  );
$$;

-- 4. Row Level Security (RLS)
alter table public.business_assets enable row level security;
alter table public.bank_mutations enable row level security;

drop policy if exists "Authenticated can view business_assets" on public.business_assets;
create policy "Authenticated can view business_assets"
  on public.business_assets for select
  using (auth.role() = 'authenticated');

drop policy if exists "Finance admins can manage business_assets" on public.business_assets;
create policy "Finance admins can manage business_assets"
  on public.business_assets for all
  using (public.is_finance_admin())
  with check (public.is_finance_admin());

drop policy if exists "Authenticated can view bank_mutations" on public.bank_mutations;
create policy "Authenticated can view bank_mutations"
  on public.bank_mutations for select
  using (auth.role() = 'authenticated');

drop policy if exists "Finance admins can manage bank_mutations" on public.bank_mutations;
create policy "Finance admins can manage bank_mutations"
  on public.bank_mutations for all
  using (public.is_finance_admin())
  with check (public.is_finance_admin());

-- 5. Seed Awal 4 Aset Usaha Rinz Group (idempoten)
insert into public.business_assets (ticker, name, ownership_pct, profit_source, jago_pocket_keyword, status)
values
  ('ROFERS', 'ROFERS-STORE', 20.00, '20% Bagi Hasil ROFERS-STORE', 'ROFERS', 'active'),
  ('NEXORA', 'NEXORA-STORE', 20.00, '20% Bagi Hasil NEXORA-STORE', 'NEXORA', 'active'),
  ('XENN', 'XENN PROJECT', 15.00, '15% dari Langganan XENN PROJECT', 'XENN', 'active'),
  ('KITAPAY', 'KitaPay', 100.00, 'Pendapatan Layanan KitaPay', 'KITAPAY', 'active')
on conflict (ticker) do nothing;

-- 6. Aktifkan Supabase Realtime pada kedua tabel
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'business_assets'
  ) then
    alter publication supabase_realtime add table public.business_assets;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'bank_mutations'
  ) then
    alter publication supabase_realtime add table public.bank_mutations;
  end if;
end $$;

-- 7. Struktur Kepemilikan & Saham Rinz Group (Cap Table)
create table if not exists public.equity_holdings (
  id uuid primary key default gen_random_uuid(),
  holder_name text not null,
  role_label text not null default '',
  share_pct numeric(5,2) not null default 0 check (share_pct >= 0 and share_pct <= 100),
  share_units bigint not null default 0 check (share_units >= 0),
  notes text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.equity_holdings enable row level security;

drop policy if exists "Authenticated can view equity_holdings" on public.equity_holdings;
create policy "Authenticated can view equity_holdings"
  on public.equity_holdings for select
  using (auth.role() = 'authenticated');

drop policy if exists "Finance admins can manage equity_holdings" on public.equity_holdings;
create policy "Finance admins can manage equity_holdings"
  on public.equity_holdings for all
  using (public.is_finance_admin())
  with check (public.is_finance_admin());

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'equity_holdings'
  ) then
    alter publication supabase_realtime add table public.equity_holdings;
  end if;
end $$;
