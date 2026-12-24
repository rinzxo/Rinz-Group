-- ============================================================================
-- RINZ GROUP PSA / ESM — FASE 1: MASTER DATA TERPUSAT & RBAC
-- Single Source of Truth untuk CRM, Ticketing, Work/Missions, ERP & Client Portal
-- Jalankan SETELAH supabase_divisions_and_channels.sql & supabase_finance_hub.sql
-- ============================================================================

-- 1. Master Accounts / Clients (dipakai bersama oleh CRM, Ticketing, Work, ERP)
create table if not exists public.accounts (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  name text not null,
  industry text not null default '',
  status text not null default 'lead' check (status in ('lead', 'active', 'paused', 'churned')),
  billing_email text not null default '',
  pic_name text not null default '',
  pic_phone text not null default '',
  owner_id uuid references public.employee_profiles(id) on delete set null,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. SLA Policies (aturan waktu respons & resolusi)
create table if not exists public.sla_policies (
  id uuid primary key default gen_random_uuid(),
  name text unique not null,
  priority text not null check (priority in ('low', 'medium', 'high', 'critical')),
  first_response_minutes integer not null check (first_response_minutes > 0),
  resolution_minutes integer not null check (resolution_minutes > 0),
  business_hours_only boolean not null default true,
  created_at timestamptz not null default now()
);

-- 3. Contracts (kesepakatan layanan, kuota tiket/jam, tarif retainer & overage)
create table if not exists public.contracts (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id) on delete cascade,
  contract_number text unique not null,
  title text not null,
  sla_policy_id uuid references public.sla_policies(id) on delete set null,
  status text not null default 'draft' check (status in ('draft', 'active', 'expired', 'terminated')),
  start_date date not null,
  end_date date not null,
  monthly_ticket_quota integer not null default 10 check (monthly_ticket_quota >= 0),
  tickets_used integer not null default 0 check (tickets_used >= 0),
  monthly_hour_quota numeric(8,2) not null default 20 check (monthly_hour_quota >= 0),
  hours_used numeric(8,2) not null default 0 check (hours_used >= 0),
  monthly_retainer_idr bigint not null default 0 check (monthly_retainer_idr >= 0),
  overage_hourly_rate_idr bigint not null default 250000 check (overage_hourly_rate_idr >= 0),
  created_by uuid references public.employee_profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_contracts_account_status on public.contracts(account_id, status);

-- 4. Service Catalog (daftar layanan IT & update service standar)
create table if not exists public.service_catalog (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  name text not null,
  description text not null default '',
  category text not null default 'service_request'
    check (category in ('incident', 'service_request', 'update_service', 'change_request')),
  default_priority text not null default 'medium'
    check (default_priority in ('low', 'medium', 'high', 'critical')),
  default_sla_policy_id uuid references public.sla_policies(id) on delete set null,
  standard_rate_idr bigint not null default 0 check (standard_rate_idr >= 0),
  is_covered_by_retainer boolean not null default true,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 5. Perluasan RBAC pada employee_profiles (satu tabel user untuk internal & Client Portal)
alter table public.employee_profiles
  add column if not exists app_role text not null default 'delivery_staff'
    check (app_role in ('holding_admin', 'finance', 'marketing_sales', 'unit_lead', 'delivery_staff', 'client'));

alter table public.employee_profiles
  add column if not exists account_id uuid references public.accounts(id) on delete set null;

alter table public.employee_profiles
  add column if not exists hourly_cost_idr bigint not null default 100000 check (hourly_cost_idr >= 0);

create index if not exists idx_employee_profiles_app_role on public.employee_profiles(app_role);
create index if not exists idx_employee_profiles_account_id on public.employee_profiles(account_id);

-- 6. Backfill app_role untuk karyawan eksisting sesuai struktur divisi Rinz Group
update public.employee_profiles ep
set app_role = case
  when coalesce(ep.level, 0) >= 10 then 'holding_admin'
  when lower(coalesce(jp.title, '')) like '%cfo%'
    or lower(coalesce(jp.title, '')) like '%finance%'
    or lower(coalesce(jp.title, '')) like '%auditor%'
    or lower(coalesce(jp.title, '')) like '%client admin%' then 'finance'
  when lower(coalesce(jp.title, '')) like '%ceo%'
    or lower(coalesce(jp.title, '')) like '%coo%'
    or lower(coalesce(jp.title, '')) like '%chief of staff%' then 'holding_admin'
  when lower(coalesce(jp.title, '')) like '%cmo%'
    or lower(coalesce(jp.title, '')) like '%marketing%'
    or lower(coalesce(jp.title, '')) like '%sales%'
    or lower(coalesce(jp.title, '')) like '%social media%' then 'marketing_sales'
  when lower(coalesce(jp.title, '')) like '%head of%'
    or coalesce(jp.can_assign_missions, false) = true then 'unit_lead'
  else 'delivery_staff'
end
from public.job_positions jp
where ep.position_id = jp.id
  and ep.app_role <> 'client';

-- 7. Helper RBAC functions (security definer untuk RLS)
create or replace function public.current_app_role()
returns text
language sql
security definer
stable
as $$
  select coalesce(
    (select ep.app_role from public.employee_profiles ep where ep.id = auth.uid()),
    'delivery_staff'
  );
$$;

create or replace function public.current_account_id()
returns uuid
language sql
security definer
stable
as $$
  select ep.account_id from public.employee_profiles ep where ep.id = auth.uid();
$$;

create or replace function public.has_psa_role(allowed_roles text[])
returns boolean
language sql
security definer
stable
as $$
  select public.current_app_role() = any(allowed_roles);
$$;

-- 8. Row Level Security (RLS)
alter table public.accounts enable row level security;
alter table public.sla_policies enable row level security;
alter table public.contracts enable row level security;
alter table public.service_catalog enable row level security;

-- accounts
drop policy if exists "Internal can view all accounts, client own account" on public.accounts;
create policy "Internal can view all accounts, client own account"
  on public.accounts for select
  using (
    auth.role() = 'authenticated'
    and (
      public.current_app_role() <> 'client'
      or id = public.current_account_id()
    )
  );

drop policy if exists "Holding and marketing_sales can manage accounts" on public.accounts;
create policy "Holding and marketing_sales can manage accounts"
  on public.accounts for all
  using (public.has_psa_role(array['holding_admin', 'marketing_sales']))
  with check (public.has_psa_role(array['holding_admin', 'marketing_sales']));

-- sla_policies
drop policy if exists "Authenticated can view sla_policies" on public.sla_policies;
create policy "Authenticated can view sla_policies"
  on public.sla_policies for select
  using (auth.role() = 'authenticated');

drop policy if exists "Holding and marketing_sales can manage sla_policies" on public.sla_policies;
create policy "Holding and marketing_sales can manage sla_policies"
  on public.sla_policies for all
  using (public.has_psa_role(array['holding_admin', 'marketing_sales']))
  with check (public.has_psa_role(array['holding_admin', 'marketing_sales']));

-- contracts
drop policy if exists "Internal can view all contracts, client own contracts" on public.contracts;
create policy "Internal can view all contracts, client own contracts"
  on public.contracts for select
  using (
    auth.role() = 'authenticated'
    and (
      public.current_app_role() <> 'client'
      or account_id = public.current_account_id()
    )
  );

drop policy if exists "Holding, marketing_sales, finance can manage contracts" on public.contracts;
create policy "Holding, marketing_sales, finance can manage contracts"
  on public.contracts for all
  using (public.has_psa_role(array['holding_admin', 'marketing_sales', 'finance']))
  with check (public.has_psa_role(array['holding_admin', 'marketing_sales', 'finance']));

-- service_catalog
drop policy if exists "Authenticated can view service_catalog" on public.service_catalog;
create policy "Authenticated can view service_catalog"
  on public.service_catalog for select
  using (auth.role() = 'authenticated');

drop policy if exists "Holding and marketing_sales can manage service_catalog" on public.service_catalog;
create policy "Holding and marketing_sales can manage service_catalog"
  on public.service_catalog for all
  using (public.has_psa_role(array['holding_admin', 'marketing_sales']))
  with check (public.has_psa_role(array['holding_admin', 'marketing_sales']));

-- 9. Seed SLA Policies & Service Catalog standar IT
insert into public.sla_policies (name, priority, first_response_minutes, resolution_minutes, business_hours_only) values
  ('SLA Critical (24/7)',  'critical', 30,  240,  false),
  ('SLA High (Priority)',  'high',     60,  480,  true),
  ('SLA Medium (Standard)','medium',   240, 1440, true),
  ('SLA Low (Scheduled)',  'low',      480, 2880, true)
on conflict (name) do nothing;

insert into public.service_catalog (code, name, description, category, default_priority, default_sla_policy_id, standard_rate_idr, is_covered_by_retainer)
select c.code, c.name, c.description, c.category, c.default_priority, s.id, c.standard_rate_idr, c.is_covered_by_retainer
from (values
  ('SVC-BUG',   'Perbaikan Bug Aplikasi',        'Penanganan error atau gangguan fungsi pada aplikasi klien.', 'incident',        'high',     'SLA High (Priority)',   0,       true),
  ('SVC-UPD',   'Update Fitur / Konten Web',     'Pembaruan tampilan, fitur minor, atau konten berkala.',      'update_service',  'medium',   'SLA Medium (Standard)', 350000,  true),
  ('SVC-CHG',   'Change Request / Modul Baru',   'Pengembangan fitur atau integrasi baru di luar retainer.',   'change_request',  'medium',   'SLA Medium (Standard)', 1500000, false),
  ('SVC-INFRA', 'Darurat Server / Downtime',     'Pemulihan layanan down, SSL, DNS, atau database kritis.',    'incident',        'critical', 'SLA Critical (24/7)',   500000,  true),
  ('SVC-DES',   'Request Desain & Aset Visual',  'Pembuatan materi visual, banner, atau aset kreatif klien.',  'service_request', 'low',      'SLA Low (Scheduled)',   300000,  true)
) as c(code, name, description, category, default_priority, sla_name, standard_rate_idr, is_covered_by_retainer)
left join public.sla_policies s on s.name = c.sla_name
on conflict (code) do nothing;
