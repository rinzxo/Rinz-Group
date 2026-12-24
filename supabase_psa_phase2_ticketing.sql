-- ============================================================================
-- RINZ GROUP PSA / ESM — FASE 2: TICKETING & VALIDASI KONTRAK/SLA OTOMATIS
-- Jalankan SETELAH supabase_psa_phase1_core.sql
-- ============================================================================

-- 1. Event Audit Log lintas modul (CRM -> Ticketing -> Work -> ERP)
create table if not exists public.psa_events (
  id uuid primary key default gen_random_uuid(),
  event_type text not null,
  entity_type text not null,
  entity_id text not null,
  actor_id uuid references public.employee_profiles(id) on delete set null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_psa_events_entity on public.psa_events(entity_type, entity_id);
create index if not exists idx_psa_events_created on public.psa_events(created_at desc);

-- 2. Tabel Tickets (Service Management)
create table if not exists public.tickets (
  id uuid primary key default gen_random_uuid(),
  ticket_number text unique not null,
  account_id uuid not null references public.accounts(id) on delete cascade,
  contract_id uuid references public.contracts(id) on delete set null,
  service_id uuid references public.service_catalog(id) on delete set null,
  reported_by uuid not null references public.employee_profiles(id) on delete restrict,
  assigned_to uuid references public.employee_profiles(id) on delete set null,
  division_id uuid references public.divisions(id) on delete set null,
  title text not null,
  description text not null default '',
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high', 'critical')),
  status text not null default 'open'
    check (status in ('open', 'triaged', 'in_progress', 'waiting_client', 'escalated_to_work', 'resolved', 'closed')),
  is_billable_oos boolean not null default false,
  response_due_at timestamptz,
  resolution_due_at timestamptz,
  first_responded_at timestamptz,
  resolved_at timestamptz,
  linked_mission_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_tickets_account_status on public.tickets(account_id, status);
create index if not exists idx_tickets_assigned on public.tickets(assigned_to, status);

-- 3. Ticket Messages (memisahkan balasan klien vs catatan internal)
create table if not exists public.ticket_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.tickets(id) on delete cascade,
  sender_id uuid not null references public.employee_profiles(id) on delete cascade,
  content text not null default '',
  image_url text,
  is_internal_note boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_ticket_messages_ticket on public.ticket_messages(ticket_id, created_at asc);

-- 4. RPC Validasi Otomatis: CRM Contract & SLA -> Create Ticket
create or replace function public.create_validated_ticket(
  p_account_id uuid,
  p_service_id uuid,
  p_title text,
  p_description text,
  p_priority text default null,
  p_division_id uuid default null,
  p_allow_oos_without_contract boolean default false
)
returns public.tickets
language plpgsql
security definer
as $$
declare
  v_role text;
  v_user_account uuid;
  v_contract public.contracts%rowtype;
  v_service public.service_catalog%rowtype;
  v_sla public.sla_policies%rowtype;
  v_priority text;
  v_is_oos boolean := false;
  v_ticket_num text;
  v_created public.tickets%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  v_role := public.current_app_role();
  v_user_account := public.current_account_id();

  -- Isolasi klien: hanya boleh buat tiket untuk account sendiri
  if v_role = 'client' then
    if v_user_account is null or v_user_account <> p_account_id then
      raise exception 'Klien hanya dapat membuat tiket untuk akun perusahaannya sendiri.';
    end if;
  end if;

  -- Ambil layanan dari Service Catalog (jika diisi)
  if p_service_id is not null then
    select * into v_service from public.service_catalog where id = p_service_id and is_active = true;
  end if;

  -- Cari kontrak aktif pada tanggal hari ini
  select * into v_contract
  from public.contracts
  where account_id = p_account_id
    and status = 'active'
    and current_date between start_date and end_date
  order by end_date desc
  limit 1;

  if v_contract.id is null then
    if v_role in ('holding_admin', 'marketing_sales') and p_allow_oos_without_contract then
      v_is_oos := true;
    else
      raise exception 'Kontrak aktif tidak ditemukan atau sudah kedaluwarsa untuk klien ini. Hubungi tim Marketing/Sales.';
    end if;
  else
    -- Cek kuota tiket bulanan & cakupan retainer
    if v_contract.tickets_used >= v_contract.monthly_ticket_quota then
      v_is_oos := true;
    end if;
    if v_service.id is not null and not v_service.is_covered_by_retainer then
      v_is_oos := true;
    end if;
  end if;

  v_priority := coalesce(p_priority, v_service.default_priority, 'medium');

  -- Tentukan SLA Policy (prioritas: kontrak -> service catalog -> priority match)
  if v_contract.sla_policy_id is not null then
    select * into v_sla from public.sla_policies where id = v_contract.sla_policy_id;
  elsif v_service.default_sla_policy_id is not null then
    select * into v_sla from public.sla_policies where id = v_service.default_sla_policy_id;
  else
    select * into v_sla from public.sla_policies where priority = v_priority limit 1;
  end if;

  v_ticket_num := 'TKT-' || to_char(now(), 'YYYYMM') || '-' || upper(substring(replace(gen_random_uuid()::text, '-', ''), 1, 5));

  insert into public.tickets (
    ticket_number,
    account_id,
    contract_id,
    service_id,
    reported_by,
    division_id,
    title,
    description,
    priority,
    status,
    is_billable_oos,
    response_due_at,
    resolution_due_at
  ) values (
    v_ticket_num,
    p_account_id,
    v_contract.id,
    v_service.id,
    auth.uid(),
    p_division_id,
    trim(p_title),
    coalesce(trim(p_description), ''),
    v_priority,
    'open',
    v_is_oos,
    case when v_sla.id is not null then now() + make_interval(mins => v_sla.first_response_minutes) else now() + interval '4 hours' end,
    case when v_sla.id is not null then now() + make_interval(mins => v_sla.resolution_minutes) else now() + interval '24 hours' end
  )
  returning * into v_created;

  insert into public.psa_events (event_type, entity_type, entity_id, actor_id, payload)
  values (
    'ticket.created',
    'ticket',
    v_created.id::text,
    auth.uid(),
    jsonb_build_object(
      'ticket_number', v_created.ticket_number,
      'account_id', v_created.account_id,
      'contract_id', v_created.contract_id,
      'is_billable_oos', v_created.is_billable_oos,
      'priority', v_created.priority
    )
  );

  return v_created;
end;
$$;

-- 5. Row Level Security (RLS)
alter table public.psa_events enable row level security;
alter table public.tickets enable row level security;
alter table public.ticket_messages enable row level security;

drop policy if exists "Internal can view psa_events" on public.psa_events;
create policy "Internal can view psa_events"
  on public.psa_events for select
  using (auth.role() = 'authenticated' and public.current_app_role() <> 'client');

drop policy if exists "Internal can view all tickets, client own tickets" on public.tickets;
create policy "Internal can view all tickets, client own tickets"
  on public.tickets for select
  using (
    auth.role() = 'authenticated'
    and (
      public.current_app_role() <> 'client'
      or account_id = public.current_account_id()
    )
  );

drop policy if exists "Internal can update tickets" on public.tickets;
create policy "Internal can update tickets"
  on public.tickets for update
  using (public.current_app_role() <> 'client');

drop policy if exists "Ticket messages respect internal notes and client account" on public.ticket_messages;
create policy "Ticket messages respect internal notes and client account"
  on public.ticket_messages for select
  using (
    auth.role() = 'authenticated'
    and exists (
      select 1 from public.tickets t
      where t.id = ticket_messages.ticket_id
        and (
          public.current_app_role() <> 'client'
          or (t.account_id = public.current_account_id() and ticket_messages.is_internal_note = false)
        )
    )
  );

drop policy if exists "Authenticated can insert ticket messages" on public.ticket_messages;
create policy "Authenticated can insert ticket messages"
  on public.ticket_messages for insert
  with check (
    auth.uid() = sender_id
    and exists (
      select 1 from public.tickets t
      where t.id = ticket_messages.ticket_id
        and (
          public.current_app_role() <> 'client'
          or (t.account_id = public.current_account_id() and ticket_messages.is_internal_note = false)
        )
    )
  );

-- 6. Realtime
alter publication supabase_realtime add table public.tickets;
alter publication supabase_realtime add table public.ticket_messages;
