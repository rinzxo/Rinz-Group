-- ============================================================================
-- RINZ GROUP PSA / ESM — FASE 4: TAGIHAN ASET EKSTERNAL (BAGI HASIL) & REKONSILIASI
-- Menghubungkan business_assets (XENN, ROFERS, NEXORA) <-> accounts <-> invoices <-> bank_mutations
-- Jalankan SETELAH supabase_psa_phase3_work_erp.sql & supabase_finance_hub.sql
-- ============================================================================

-- 1. Tautkan accounts & invoices ke business_assets + tracking pembayaran parsial
alter table public.accounts
  add column if not exists business_asset_id uuid references public.business_assets(id) on delete set null;

alter table public.invoices
  add column if not exists business_asset_id uuid references public.business_assets(id) on delete set null;

alter table public.invoices
  add column if not exists paid_amount_idr bigint not null default 0 check (paid_amount_idr >= 0);

alter table public.invoices
  add column if not exists billing_period text not null default '';

alter table public.invoices
  add column if not exists payment_instructions text not null default '';

-- Perluas status invoice agar mendukung pembayaran sebagian ('partial')
alter table public.invoices drop constraint if exists invoices_status_check;
alter table public.invoices
  add constraint invoices_status_check
  check (status in ('draft', 'sent', 'partial', 'paid', 'void'));

-- 2. Tabel riwayat pembayaran masuk per invoice (cicilan / pelunasan)
create table if not exists public.invoice_payments (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  amount_idr bigint not null check (amount_idr > 0),
  payment_date date not null default current_date,
  reference_note text not null default '',
  bank_mutation_id uuid references public.bank_mutations(id) on delete set null,
  recorded_by uuid references public.employee_profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_invoice_payments_invoice on public.invoice_payments(invoice_id, created_at desc);

-- 3. Seed otomatis aset eksternal (ROFERS, NEXORA, XENN, dll.) ke master accounts
insert into public.accounts (code, name, industry, status, business_asset_id, notes)
select
  ba.ticker,
  ba.name,
  'Partner / Aset Eksternal',
  'active',
  ba.id,
  ba.profit_source
from public.business_assets ba
where not exists (
  select 1 from public.accounts a where a.business_asset_id = ba.id or upper(a.code) = upper(ba.ticker)
);

-- Pastikan account yang kodenya cocok dengan ticker sudah tertaut ke business_asset_id
update public.accounts a
set business_asset_id = ba.id
from public.business_assets ba
where a.business_asset_id is null
  and upper(a.code) = upper(ba.ticker);

-- 4. Aturan Wewenang Billing: Finance ATAU Direktur dengan kepemilikan saham > 51%
alter table public.equity_holdings
  add column if not exists employee_id uuid references public.employee_profiles(id) on delete set null;

-- Tautkan otomatis baris equity_holdings lama ke akun employee_profiles yang namanya cocok
update public.equity_holdings eh
set employee_id = ep.id
from public.employee_profiles ep
where eh.employee_id is null
  and lower(trim(eh.holder_name)) = lower(trim(ep.name));

create or replace function public.my_share_pct()
returns numeric
language sql
security definer
stable
as $$
  select coalesce((
    select sum(eh.share_pct)
    from public.equity_holdings eh
    join public.employee_profiles ep on ep.id = auth.uid()
    where eh.employee_id = ep.id
       or lower(trim(eh.holder_name)) = lower(trim(ep.name))
  ), 0);
$$;

create or replace function public.is_majority_director()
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
        lower(coalesce(jp.title, '')) like '%direktur%'
        or lower(coalesce(jp.title, '')) like '%ceo%'
        or lower(coalesce(jp.title, '')) like '%chairman%'
      )
      and coalesce((
        select sum(eh.share_pct)
        from public.equity_holdings eh
        where eh.employee_id = ep.id
           or lower(trim(eh.holder_name)) = lower(trim(ep.name))
      ), 0) > 51
  );
$$;

create or replace function public.can_manage_billing()
returns boolean
language sql
security definer
stable
as $$
  select public.has_psa_role(array['finance']) or public.is_majority_director();
$$;

-- 5. RPC: Catat Pembayaran Masuk (Parsial / Lunas) + Sinkronisasi Opsional ke bank_mutations
create or replace function public.record_invoice_payment(
  p_invoice_id uuid,
  p_amount_idr bigint,
  p_reference_note text default '',
  p_sync_bank_mutation boolean default true
)
returns jsonb
language plpgsql
security definer
as $$
declare
  v_inv public.invoices%rowtype;
  v_acc public.accounts%rowtype;
  v_asset_id uuid;
  v_mut_id uuid;
  v_new_paid bigint;
  v_new_status text;
begin
  if not public.can_manage_billing() then
    raise exception 'Hanya Finance atau Direktur dengan kepemilikan saham di atas 51%% yang dapat mencatat pembayaran masuk.';
  end if;

  if p_amount_idr is null or p_amount_idr <= 0 then
    raise exception 'Nominal pembayaran harus lebih dari 0.';
  end if;

  select * into v_inv from public.invoices where id = p_invoice_id;
  if v_inv.id is null then
    raise exception 'Invoice tidak ditemukan.';
  end if;

  select * into v_acc from public.accounts where id = v_inv.account_id;
  v_asset_id := coalesce(v_inv.business_asset_id, v_acc.business_asset_id);

  if p_sync_bank_mutation then
    insert into public.bank_mutations (
      source, direction, amount_idr, pocket_name, counterparty,
      description, business_asset_id, occurred_at, created_by
    ) values (
      'manual',
      'IN',
      p_amount_idr,
      coalesce(v_acc.code, 'PSA Billing'),
      coalesce(v_acc.name, 'Client'),
      'Pembayaran ' || v_inv.invoice_number || case when trim(coalesce(p_reference_note, '')) <> '' then ' (' || trim(p_reference_note) || ')' else '' end,
      v_asset_id,
      now(),
      auth.uid()
    )
    returning id into v_mut_id;
  end if;

  insert into public.invoice_payments (
    invoice_id, amount_idr, reference_note, bank_mutation_id, recorded_by
  ) values (
    v_inv.id, p_amount_idr, coalesce(trim(p_reference_note), ''), v_mut_id, auth.uid()
  );

  v_new_paid := coalesce(v_inv.paid_amount_idr, 0) + p_amount_idr;
  v_new_status := case when v_new_paid >= v_inv.total_idr then 'paid' else 'partial' end;

  update public.invoices
  set paid_amount_idr = v_new_paid,
      status = v_new_status,
      paid_at = case when v_new_status = 'paid' then coalesce(paid_at, now()) else paid_at end,
      bank_mutation_id = coalesce(bank_mutation_id, v_mut_id),
      updated_at = now()
  where id = v_inv.id;

  insert into public.psa_events (event_type, entity_type, entity_id, actor_id, payload)
  values (
    'invoice.payment_recorded',
    'invoice',
    v_inv.id::text,
    auth.uid(),
    jsonb_build_object(
      'invoice_number', v_inv.invoice_number,
      'amount_idr', p_amount_idr,
      'paid_amount_idr', v_new_paid,
      'status', v_new_status,
      'bank_mutation_id', v_mut_id
    )
  );

  return jsonb_build_object(
    'paid_amount_idr', v_new_paid,
    'status', v_new_status,
    'bank_mutation_id', v_mut_id
  );
end;
$$;

-- Perbarui mark_invoice_paid agar memakai record_invoice_payment untuk sisa tagihan
create or replace function public.mark_invoice_paid(p_invoice_id uuid)
returns uuid
language plpgsql
security definer
as $$
declare
  v_inv public.invoices%rowtype;
  v_remaining bigint;
  v_res jsonb;
begin
  select * into v_inv from public.invoices where id = p_invoice_id;
  if v_inv.id is null then
    raise exception 'Invoice tidak ditemukan.';
  end if;
  if v_inv.status = 'paid' then
    return v_inv.bank_mutation_id;
  end if;
  v_remaining := greatest(v_inv.total_idr - coalesce(v_inv.paid_amount_idr, 0), 0);
  if v_remaining > 0 then
    v_res := public.record_invoice_payment(p_invoice_id, v_remaining, 'Pelunasan penuh', true);
    return (v_res->>'bank_mutation_id')::uuid;
  else
    update public.invoices set status = 'paid', paid_at = now(), updated_at = now() where id = p_invoice_id;
    return v_inv.bank_mutation_id;
  end if;
end;
$$;

-- 6. RLS untuk invoices, invoice_items, dan invoice_payments memakai can_manage_billing()
drop policy if exists "Finance and holding_admin can manage invoices" on public.invoices;
create policy "Finance and majority director can manage invoices"
  on public.invoices for all
  using (public.can_manage_billing())
  with check (public.can_manage_billing());

drop policy if exists "Finance and holding_admin can manage invoice_items" on public.invoice_items;
create policy "Finance and majority director can manage invoice_items"
  on public.invoice_items for all
  using (public.can_manage_billing())
  with check (public.can_manage_billing());

alter table public.invoice_payments enable row level security;

drop policy if exists "Internal or own client can view invoice_payments" on public.invoice_payments;
create policy "Internal or own client can view invoice_payments"
  on public.invoice_payments for select
  using (
    auth.role() = 'authenticated'
    and exists (
      select 1 from public.invoices inv
      where inv.id = invoice_payments.invoice_id
        and (
          public.current_app_role() <> 'client'
          or inv.account_id = public.current_account_id()
        )
    )
  );

drop policy if exists "Finance and holding_admin can manage invoice_payments" on public.invoice_payments;
drop policy if exists "Finance and majority director can manage invoice_payments" on public.invoice_payments;
create policy "Finance and majority director can manage invoice_payments"
  on public.invoice_payments for all
  using (public.can_manage_billing())
  with check (public.can_manage_billing());
