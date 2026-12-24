-- ============================================================================
-- KUSTOMISASI AKSES CHANNEL BERDASARKAN POSISI / JABATAN
-- Jalankan SETELAH supabase_divisions_and_channels.sql
-- ============================================================================

-- 1. Tabel relasi channel <-> job_positions yang diizinkan mengakses channel privat
create table if not exists public.channel_allowed_positions (
  channel_id uuid not null references public.chat_channels(id) on delete cascade,
  position_id uuid not null references public.job_positions(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (channel_id, position_id)
);

create index if not exists idx_channel_allowed_positions_pos
  on public.channel_allowed_positions(position_id);

-- 2. Helper tunggal: apakah user saat ini boleh mengakses channel?
create or replace function public.can_access_channel(target_channel_id uuid)
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1
    from public.chat_channels cc
    where cc.id = target_channel_id
      and (
        not cc.is_private
        or public.is_leadership_member()
        or exists (
          select 1
          from public.division_members dm
          where dm.division_id = cc.division_id
            and dm.employee_id = auth.uid()
        )
        or exists (
          select 1
          from public.channel_allowed_positions cap
          join public.employee_profiles ep on ep.position_id = cap.position_id
          where cap.channel_id = cc.id
            and ep.id = auth.uid()
        )
      )
  );
$$;

-- 3. Update RLS chat_channels & channel_messages agar memakai can_access_channel()
alter table public.channel_allowed_positions enable row level security;

drop policy if exists "Authenticated can view channel_allowed_positions" on public.channel_allowed_positions;
create policy "Authenticated can view channel_allowed_positions"
  on public.channel_allowed_positions for select
  using (auth.role() = 'authenticated');

drop policy if exists "Leads can manage channel_allowed_positions" on public.channel_allowed_positions;
create policy "Leads can manage channel_allowed_positions"
  on public.channel_allowed_positions for all
  using (
    public.is_leadership_member()
    or exists (
      select 1 from public.chat_channels cc
      where cc.id = channel_allowed_positions.channel_id
        and cc.division_id is not null
        and public.is_division_lead(cc.division_id)
    )
  )
  with check (
    public.is_leadership_member()
    or exists (
      select 1 from public.chat_channels cc
      where cc.id = channel_allowed_positions.channel_id
        and cc.division_id is not null
        and public.is_division_lead(cc.division_id)
    )
  );

drop policy if exists "Authenticated can view public channels or own private" on public.chat_channels;
create policy "Authenticated can view public channels or own private"
  on public.chat_channels for select
  using (
    auth.role() = 'authenticated'
    and public.can_access_channel(id)
  );

drop policy if exists "Authenticated can view channel messages" on public.channel_messages;
create policy "Authenticated can view channel messages"
  on public.channel_messages for select
  using (
    auth.role() = 'authenticated'
    and public.can_access_channel(channel_id)
  );

-- 4. Cek avatar_url yang rusak / kosong (opsional, hanya SELECT untuk diagnosa)
select name, email, avatar_url
from public.employee_profiles
where avatar_url is not null and avatar_url <> ''
order by name;
