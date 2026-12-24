-- ============================================================================
-- RINZ GROUP PSA / ESM — FASE 3: WORK COORDINATION (UPGRADE MISSIONS) & ERP BILLING
-- Jalankan SETELAH supabase_psa_phase2_ticketing.sql
-- ============================================================================

-- 1. Upgrade tabel job_briefs (Missions) menjadi papan Work / Sprint terhubung ke PSA
alter table public.job_briefs
  add column if not exists account_id uuid references public.accounts(id) on delete set null;

alter table public.job_briefs
  add column if not exists contract_id uuid references public.contracts(id) on delete set null;

alter table public.job_briefs
  add column if not exists ticket_id uuid references public.tickets(id) on delete set null;

alter table public.job_briefs
  add column if not exists priority text not null default 'medium'
    check (priority in ('low', 'medium', 'high', 'critical'));

alter table public.job_briefs
  add column if not exists estimated_hours numeric(8,2) not null default 0;

alter table public.job_briefs
  add column if not exists billable_rate_idr bigint not null default 0;

-- 2. Invoices & Invoice Items (ERP Billing)
create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  invoice_number text unique not null,
  account_id uuid not null references public.accounts(id) on delete restrict,
  contract_id uuid references public.contracts(id) on delete set null,
  status text not null default 'draft' check (status in ('draft', 'sent', 'paid', 'void')),
  issue_date date not null default current_date,
  due_date date not null default (current_date + 14),
  subtotal_idr bigint not null default 0,
  tax_idr bigint not null default 0,
  total_idr bigint not null default 0,
  notes text not null default '',
  paid_at timestamptz,
  bank_mutation_id uuid references public.bank_mutations(id) on delete set null,
  created_by uuid references public.employee_profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_invoices_account_status on public.invoices(account_id, status);

create table if not exists public.invoice_items (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  source_type text not null default 'manual' check (source_type in ('retainer', 'ticket_oos', 'timesheet', 'expense', 'manual')),
  source_id text,
  description text not null,
  quantity numeric(8,2) not null default 1 check (quantity > 0),
  unit_price_idr bigint not null default 0 check (unit_price_idr >= 0),
  line_total_idr bigint not null default 0 check (line_total_idr >= 0),
  created_at timestamptz not null default now()
);

create index if not exists idx_invoice_items_invoice on public.invoice_items(invoice_id);

-- 3. Timesheet Teknisi (Work Time Logs)
create table if not exists public.work_time_logs (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employee_profiles(id) on delete cascade,
  mission_id text references public.job_briefs(id) on delete set null,
  ticket_id uuid references public.tickets(id) on delete set null,
  account_id uuid references public.accounts(id) on delete set null,
  contract_id uuid references public.contracts(id) on delete set null,
  work_date date not null default current_date,
  hours numeric(6,2) not null check (hours > 0),
  is_billable boolean not null default true,
  hourly_cost_idr bigint not null default 100000,
  billable_rate_idr bigint not null default 250000,
  notes text not null default '',
  invoice_item_id uuid references public.invoice_items(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_work_time_logs_mission on public.work_time_logs(mission_id);
create index if not exists idx_work_time_logs_ticket on public.work_time_logs(ticket_id);
create index if not exists idx_work_time_logs_account on public.work_time_logs(account_id);

-- 4. Biaya Proyek / Lisensi / Aset (Work Expenses)
create table if not exists public.work_expenses (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employee_profiles(id) on delete cascade,
  mission_id text references public.job_briefs(id) on delete set null,
  ticket_id uuid references public.tickets(id) on delete set null,
  account_id uuid references public.accounts(id) on delete set null,
  category text not null default 'license' check (category in ('license', 'cloud', 'hardware', 'vendor', 'other')),
  description text not null,
  amount_idr bigint not null check (amount_idr > 0),
  is_billable boolean not null default true,
  invoice_item_id uuid references public.invoice_items(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_work_expenses_mission on public.work_expenses(mission_id);
create index if not exists idx_work_expenses_ticket on public.work_expenses(ticket_id);

-- 5. RPC: Konversi Tiket -> Mission / Work Item (job_briefs)
create or replace function public.convert_ticket_to_mission(
  p_ticket_id uuid,
  p_deadline_date date default (current_date + 7),
  p_reward_exp integer default 150,
  p_reward_rvc integer default 50,
  p_estimated_hours numeric default 4
)
returns text
language plpgsql
security definer
as $$
declare
  v_ticket public.tickets%rowtype;
  v_contract public.contracts%rowtype;
  v_mission_id text;
begin
  if not public.has_psa_role(array['holding_admin', 'unit_lead', 'marketing_sales']) then
    raise exception 'Hanya Holding Admin, Unit Lead, atau Marketing/Sales yang dapat mengonversi tiket ke Work/Mission.';
  end if;

  select * into v_ticket from public.tickets where id = p_ticket_id;
  if v_ticket.id is null then
    raise exception 'Tiket tidak ditemukan.';
  end if;

  if v_ticket.linked_mission_id is not null then
    return v_ticket.linked_mission_id;
  end if;

  if v_ticket.contract_id is not null then
    select * into v_contract from public.contracts where id = v_ticket.contract_id;
  end if;

  v_mission_id := 'work-' || extract(epoch from now())::bigint::text;

  insert into public.job_briefs (
    id, title, description, deadline, deadline_date,
    reward_exp, reward_rvc, target_type, created_by,
    division_id, account_id, contract_id, ticket_id,
    priority, estimated_hours, billable_rate_idr
  ) values (
    v_mission_id,
    '[' || v_ticket.ticket_number || '] ' || v_ticket.title,
    v_ticket.description,
    to_char(p_deadline_date, 'DD Mon YYYY'),
    to_char(p_deadline_date, 'YYYY-MM-DD'),
    p_reward_exp,
    p_reward_rvc,
    'global',
    auth.uid(),
    v_ticket.division_id,
    v_ticket.account_id,
    v_ticket.contract_id,
    v_ticket.id,
    v_ticket.priority,
    coalesce(p_estimated_hours, 4),
    coalesce(v_contract.overage_hourly_rate_idr, 250000)
  );

  update public.tickets
  set status = 'escalated_to_work',
      linked_mission_id = v_mission_id,
      updated_at = now()
  where id = v_ticket.id;

  insert into public.psa_events (event_type, entity_type, entity_id, actor_id, payload)
  values (
    'ticket.converted_to_work',
    'ticket',
    v_ticket.id::text,
    auth.uid(),
    jsonb_build_object('mission_id', v_mission_id, 'ticket_number', v_ticket.ticket_number)
  );

  return v_mission_id;
end;
$$;

-- 6. RPC: State Machine Sync (Tiket Selesai -> Potong Kuota Kontrak -> Auto Draft Invoice ERP)
create or replace function public.resolve_ticket_and_sync(p_ticket_id uuid)
returns jsonb
language plpgsql
security definer
as $$
declare
  v_ticket public.tickets%rowtype;
  v_service public.service_catalog%rowtype;
  v_contract public.contracts%rowtype;
  v_total_hours numeric := 0;
  v_billable_hours numeric := 0;
  v_billable_rate bigint := 250000;
  v_billable_expenses bigint := 0;
  v_invoice_id uuid;
  v_inv_num text;
  v_item_id uuid;
  v_added_amount bigint := 0;
  v_exp record;
begin
  if public.current_app_role() = 'client' then
    raise exception 'Hanya tim internal yang dapat menyelesaikan tiket.';
  end if;

  select * into v_ticket from public.tickets where id = p_ticket_id;
  if v_ticket.id is null then
    raise exception 'Tiket tidak ditemukan.';
  end if;

  if v_ticket.status in ('resolved', 'closed') then
    return jsonb_build_object('already_resolved', true, 'invoice_id', null);
  end if;

  -- 1. Update status tiket
  update public.tickets
  set status = 'resolved',
      resolved_at = now(),
      first_responded_at = coalesce(first_responded_at, now()),
      updated_at = now()
  where id = v_ticket.id;

  -- 2. Hitung jam kerja dari timesheet tiket + mission terkait
  select coalesce(sum(hours), 0),
         coalesce(sum(case when is_billable and invoice_item_id is null then hours else 0 end), 0)
  into v_total_hours, v_billable_hours
  from public.work_time_logs
  where ticket_id = v_ticket.id
     or (v_ticket.linked_mission_id is not null and mission_id = v_ticket.linked_mission_id);

  select coalesce(sum(amount_idr), 0)
  into v_billable_expenses
  from public.work_expenses
  where (ticket_id = v_ticket.id
         or (v_ticket.linked_mission_id is not null and mission_id = v_ticket.linked_mission_id))
    and is_billable = true
    and invoice_item_id is null;

  -- 3. Potong kuota kontrak aktif
  if v_ticket.contract_id is not null then
    select * into v_contract from public.contracts where id = v_ticket.contract_id;
    v_billable_rate := coalesce(v_contract.overage_hourly_rate_idr, 250000);

    update public.contracts
    set tickets_used = tickets_used + 1,
        hours_used = hours_used + v_total_hours,
        updated_at = now()
    where id = v_ticket.contract_id;
  end if;

  if v_ticket.service_id is not null then
    select * into v_service from public.service_catalog where id = v_ticket.service_id;
  end if;

  -- 4. Jika tiket OOS atau ada biaya/jam billable -> buat atau tambahkan ke draf invoice ERP
  if v_ticket.is_billable_oos or v_billable_hours > 0 or v_billable_expenses > 0 then
    select id into v_invoice_id
    from public.invoices
    where account_id = v_ticket.account_id and status = 'draft'
    order by created_at desc
    limit 1;

    if v_invoice_id is null then
      v_inv_num := 'INV-' || to_char(now(), 'YYYYMM') || '-' || upper(substring(replace(gen_random_uuid()::text, '-', ''), 1, 5));
      insert into public.invoices (invoice_number, account_id, contract_id, status, created_by)
      values (v_inv_num, v_ticket.account_id, v_ticket.contract_id, 'draft', auth.uid())
      returning id into v_invoice_id;
    end if;

    -- Baris OOS fee (jika tiket out-of-scope dan belum ada timesheet billable)
    if v_ticket.is_billable_oos and v_billable_hours = 0 and coalesce(v_service.standard_rate_idr, 0) > 0 then
      insert into public.invoice_items (invoice_id, source_type, source_id, description, quantity, unit_price_idr, line_total_idr)
      values (
        v_invoice_id, 'ticket_oos', v_ticket.id::text,
        '[' || v_ticket.ticket_number || '] ' || v_ticket.title || ' (Out-of-Scope)',
        1, v_service.standard_rate_idr, v_service.standard_rate_idr
      );
      v_added_amount := v_added_amount + v_service.standard_rate_idr;
    end if;

    -- Baris Timesheet billable
    if v_billable_hours > 0 then
      insert into public.invoice_items (invoice_id, source_type, source_id, description, quantity, unit_price_idr, line_total_idr)
      values (
        v_invoice_id, 'timesheet', v_ticket.id::text,
        '[' || v_ticket.ticket_number || '] Jasa Teknis (' || v_billable_hours || ' jam)',
        v_billable_hours, v_billable_rate, round(v_billable_hours * v_billable_rate)::bigint
      )
      returning id into v_item_id;

      update public.work_time_logs
      set invoice_item_id = v_item_id
      where (ticket_id = v_ticket.id
             or (v_ticket.linked_mission_id is not null and mission_id = v_ticket.linked_mission_id))
        and is_billable = true
        and invoice_item_id is null;

      v_added_amount := v_added_amount + round(v_billable_hours * v_billable_rate)::bigint;
    end if;

    -- Baris Expense billable
    for v_exp in
      select * from public.work_expenses
      where (ticket_id = v_ticket.id
             or (v_ticket.linked_mission_id is not null and mission_id = v_ticket.linked_mission_id))
        and is_billable = true
        and invoice_item_id is null
    loop
      insert into public.invoice_items (invoice_id, source_type, source_id, description, quantity, unit_price_idr, line_total_idr)
      values (
        v_invoice_id, 'expense', v_exp.id::text,
        '[' || v_ticket.ticket_number || '] ' || upper(v_exp.category) || ': ' || v_exp.description,
        1, v_exp.amount_idr, v_exp.amount_idr
      )
      returning id into v_item_id;

      update public.work_expenses set invoice_item_id = v_item_id where id = v_exp.id;
      v_added_amount := v_added_amount + v_exp.amount_idr;
    end loop;

    -- Hitung ulang total invoice
    update public.invoices inv
    set subtotal_idr = coalesce((select sum(line_total_idr) from public.invoice_items where invoice_id = inv.id), 0),
        total_idr = coalesce((select sum(line_total_idr) from public.invoice_items where invoice_id = inv.id), 0) + tax_idr,
        updated_at = now()
    where inv.id = v_invoice_id;
  end if;

  insert into public.psa_events (event_type, entity_type, entity_id, actor_id, payload)
  values (
    'ticket.resolved_synced',
    'ticket',
    v_ticket.id::text,
    auth.uid(),
    jsonb_build_object(
      'hours_logged', v_total_hours,
      'invoice_id', v_invoice_id,
      'billed_amount_idr', v_added_amount
    )
  );

  return jsonb_build_object(
    'already_resolved', false,
    'hours_logged', v_total_hours,
    'invoice_id', v_invoice_id,
    'billed_amount_idr', v_added_amount
  );
end;
$$;

-- 7. RPC: Mark Invoice Paid -> Otomatis masuk bank_mutations (Finance Hub)
create or replace function public.mark_invoice_paid(p_invoice_id uuid)
returns uuid
language plpgsql
security definer
as $$
declare
  v_inv public.invoices%rowtype;
  v_acc_name text;
  v_mut_id uuid;
begin
  if not public.has_psa_role(array['holding_admin', 'finance']) then
    raise exception 'Hanya Finance atau Holding Admin yang dapat menandai tagihan lunas.';
  end if;

  select * into v_inv from public.invoices where id = p_invoice_id;
  if v_inv.id is null then
    raise exception 'Invoice tidak ditemukan.';
  end if;
  if v_inv.status = 'paid' then
    return v_inv.bank_mutation_id;
  end if;

  select name into v_acc_name from public.accounts where id = v_inv.account_id;

  if v_inv.total_idr > 0 then
    insert into public.bank_mutations (
      source, direction, amount_idr, pocket_name, counterparty,
      description, occurred_at, created_by
    ) values (
      'manual',
      'IN',
      v_inv.total_idr,
      'PSA Billing',
      coalesce(v_acc_name, 'Client'),
      'Pembayaran Invoice ' || v_inv.invoice_number,
      now(),
      auth.uid()
    )
    returning id into v_mut_id;
  end if;

  update public.invoices
  set status = 'paid',
      paid_at = now(),
      bank_mutation_id = v_mut_id,
      updated_at = now()
  where id = v_inv.id;

  insert into public.psa_events (event_type, entity_type, entity_id, actor_id, payload)
  values (
    'invoice.paid',
    'invoice',
    v_inv.id::text,
    auth.uid(),
    jsonb_build_object('invoice_number', v_inv.invoice_number, 'total_idr', v_inv.total_idr, 'bank_mutation_id', v_mut_id)
  );

  return v_mut_id;
end;
$$;

-- 8. Row Level Security (RLS)
alter table public.work_time_logs enable row level security;
alter table public.work_expenses enable row level security;
alter table public.invoices enable row level security;
alter table public.invoice_items enable row level security;

-- work_time_logs
drop policy if exists "Internal can view work_time_logs" on public.work_time_logs;
create policy "Internal can view work_time_logs"
  on public.work_time_logs for select
  using (auth.role() = 'authenticated' and public.current_app_role() <> 'client');

drop policy if exists "Internal can log own work_time_logs" on public.work_time_logs;
create policy "Internal can log own work_time_logs"
  on public.work_time_logs for insert
  with check (auth.uid() = employee_id and public.current_app_role() <> 'client');

-- work_expenses
drop policy if exists "Internal can view work_expenses" on public.work_expenses;
create policy "Internal can view work_expenses"
  on public.work_expenses for select
  using (auth.role() = 'authenticated' and public.current_app_role() <> 'client');

drop policy if exists "Internal can log own work_expenses" on public.work_expenses;
create policy "Internal can log own work_expenses"
  on public.work_expenses for insert
  with check (auth.uid() = employee_id and public.current_app_role() <> 'client');

-- invoices
drop policy if exists "Internal or own client can view invoices" on public.invoices;
create policy "Internal or own client can view invoices"
  on public.invoices for select
  using (
    auth.role() = 'authenticated'
    and (
      public.current_app_role() <> 'client'
      or account_id = public.current_account_id()
    )
  );

drop policy if exists "Finance and holding_admin can manage invoices" on public.invoices;
create policy "Finance and holding_admin can manage invoices"
  on public.invoices for all
  using (public.has_psa_role(array['holding_admin', 'finance']))
  with check (public.has_psa_role(array['holding_admin', 'finance']));

-- invoice_items
drop policy if exists "Internal or own client can view invoice_items" on public.invoice_items;
create policy "Internal or own client can view invoice_items"
  on public.invoice_items for select
  using (
    auth.role() = 'authenticated'
    and exists (
      select 1 from public.invoices inv
      where inv.id = invoice_items.invoice_id
        and (
          public.current_app_role() <> 'client'
          or inv.account_id = public.current_account_id()
        )
    )
  );

drop policy if exists "Finance and holding_admin can manage invoice_items" on public.invoice_items;
create policy "Finance and holding_admin can manage invoice_items"
  on public.invoice_items for all
  using (public.has_psa_role(array['holding_admin', 'finance']))
  with check (public.has_psa_role(array['holding_admin', 'finance']));
