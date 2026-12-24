-- ============================================================================
-- RINZ GROUP MULTI-DIVISION & DISCORD-STYLE CHANNELS
-- ============================================================================

-- 1. Divisi / Unit Bisnis (selaras dengan /guide)
create table if not exists public.divisions (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  description text not null default '',
  order_idx integer not null default 0,
  created_at timestamptz not null default now()
);

-- 2. Keanggotaan Multi-Divisi (mendukung peran rangkap / shared team)
create table if not exists public.division_members (
  id uuid primary key default gen_random_uuid(),
  division_id uuid not null references public.divisions(id) on delete cascade,
  employee_id uuid not null references public.employee_profiles(id) on delete cascade,
  role_in_division text not null default 'member' check (role_in_division in ('lead', 'member', 'guest')),
  created_at timestamptz not null default now(),
  unique (division_id, employee_id)
);

-- 3. Channel Diskusi ala Discord (terikat ke divisi)
create table if not exists public.chat_channels (
  id uuid primary key default gen_random_uuid(),
  division_id uuid references public.divisions(id) on delete cascade,
  slug text not null,
  name text not null,
  description text not null default '',
  is_announcement boolean not null default false,
  is_private boolean not null default false,
  created_by uuid references public.employee_profiles(id) on delete set null,
  order_idx integer not null default 0,
  created_at timestamptz not null default now(),
  unique (division_id, slug)
);

-- 4. Pesan Channel (mendukung reply, pin, lampiran gambar)
create table if not exists public.channel_messages (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid not null references public.chat_channels(id) on delete cascade,
  sender_id uuid not null references public.employee_profiles(id) on delete cascade,
  content text not null default '',
  image_url text,
  reply_to_id uuid references public.channel_messages(id) on delete set null,
  is_pinned boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_division_members_employee on public.division_members(employee_id);
create index if not exists idx_division_members_division on public.division_members(division_id);
create index if not exists idx_chat_channels_division on public.chat_channels(division_id);
create index if not exists idx_channel_messages_channel_created on public.channel_messages(channel_id, created_at asc);

-- 5. Opsional: hubungkan misi (job_briefs) ke divisi
alter table public.job_briefs
  add column if not exists division_id uuid references public.divisions(id) on delete set null;

-- 6. Helper function untuk cek pimpinan / C-Suite
create or replace function public.is_leadership_member()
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
      )
  );
$$;

-- Helper function untuk cek lead divisi tertentu
create or replace function public.is_division_lead(target_division_id uuid)
returns boolean
language sql
security definer
stable
as $$
  select public.is_leadership_member() or exists (
    select 1
    from public.division_members dm
    where dm.division_id = target_division_id
      and dm.employee_id = auth.uid()
      and dm.role_in_division = 'lead'
  );
$$;

-- 7. Row Level Security (RLS)
alter table public.divisions enable row level security;
alter table public.division_members enable row level security;
alter table public.chat_channels enable row level security;
alter table public.channel_messages enable row level security;

-- divisions
drop policy if exists "Authenticated can view divisions" on public.divisions;
create policy "Authenticated can view divisions"
  on public.divisions for select
  using (auth.role() = 'authenticated');

drop policy if exists "Leadership can manage divisions" on public.divisions;
create policy "Leadership can manage divisions"
  on public.divisions for all
  using (public.is_leadership_member())
  with check (public.is_leadership_member());

-- division_members
drop policy if exists "Authenticated can view division_members" on public.division_members;
create policy "Authenticated can view division_members"
  on public.division_members for select
  using (auth.role() = 'authenticated');

drop policy if exists "Leads can manage division_members" on public.division_members;
create policy "Leads can manage division_members"
  on public.division_members for all
  using (public.is_division_lead(division_id))
  with check (public.is_division_lead(division_id));

-- chat_channels
drop policy if exists "Authenticated can view public channels or own private" on public.chat_channels;
create policy "Authenticated can view public channels or own private"
  on public.chat_channels for select
  using (
    auth.role() = 'authenticated'
    and (
      not is_private
      or public.is_leadership_member()
      or exists (
        select 1 from public.division_members dm
        where dm.division_id = chat_channels.division_id
          and dm.employee_id = auth.uid()
      )
    )
  );

drop policy if exists "Authenticated leads can create channels" on public.chat_channels;
create policy "Authenticated leads can create channels"
  on public.chat_channels for insert
  with check (
    auth.role() = 'authenticated'
    and (
      division_id is null
      or public.is_division_lead(division_id)
      or auth.uid() = created_by
    )
  );

drop policy if exists "Leads can update or delete channels" on public.chat_channels;
create policy "Leads can update or delete channels"
  on public.chat_channels for update
  using (public.is_leadership_member() or created_by = auth.uid() or (division_id is not null and public.is_division_lead(division_id)));

drop policy if exists "Leads can delete channels" on public.chat_channels;
create policy "Leads can delete channels"
  on public.chat_channels for delete
  using (public.is_leadership_member() or created_by = auth.uid() or (division_id is not null and public.is_division_lead(division_id)));

-- channel_messages
drop policy if exists "Authenticated can view channel messages" on public.channel_messages;
create policy "Authenticated can view channel messages"
  on public.channel_messages for select
  using (
    auth.role() = 'authenticated'
    and exists (
      select 1 from public.chat_channels cc
      where cc.id = channel_messages.channel_id
        and (
          not cc.is_private
          or public.is_leadership_member()
          or exists (
            select 1 from public.division_members dm
            where dm.division_id = cc.division_id
              and dm.employee_id = auth.uid()
          )
        )
    )
  );

drop policy if exists "Authenticated can send channel messages" on public.channel_messages;
create policy "Authenticated can send channel messages"
  on public.channel_messages for insert
  with check (
    auth.uid() = sender_id
    and exists (
      select 1 from public.chat_channels cc
      where cc.id = channel_messages.channel_id
        and (
          not cc.is_announcement
          or public.is_leadership_member()
          or (cc.division_id is not null and public.is_division_lead(cc.division_id))
        )
    )
  );

drop policy if exists "Authors or leads can update channel messages" on public.channel_messages;
create policy "Authors or leads can update channel messages"
  on public.channel_messages for update
  using (
    sender_id = auth.uid()
    or public.is_leadership_member()
    or exists (
      select 1 from public.chat_channels cc
      where cc.id = channel_messages.channel_id
        and cc.division_id is not null
        and public.is_division_lead(cc.division_id)
    )
  );

drop policy if exists "Authors or leads can delete channel messages" on public.channel_messages;
create policy "Authors or leads can delete channel messages"
  on public.channel_messages for delete
  using (sender_id = auth.uid() or public.is_leadership_member());

-- 8. Realtime
alter publication supabase_realtime add table public.channel_messages;

-- 9. Seed divisi default Rinz Group (selaras dengan /guide)
insert into public.divisions (slug, name, description, order_idx) values
  ('holding',    'Holding',            'Pimpinan inti, pengumuman grup, bank ide, dan koordinasi lintas-unit.', 1),
  ('tech',       'Tech & Dev',         'Shared developer untuk KitaAtur, web KitaKupas, DesainKita, dan internal tools.', 2),
  ('marketing',  'Marketing & Sosmed', 'Kampanye promosi, manajemen media sosial, dan akuisisi user lintas-unit.', 3),
  ('kitaatur',   'KitaAtur',           'Unit produk aplikasi / SaaS KitaAtur beserta dukungan pengguna.', 4),
  ('kitakupas',  'KitaKupas',          'Unit media dan blog berita seputar UMKM.', 5),
  ('desainkita', 'DesainKita Studio',  'Studio kreatif desain grafis, foto/video, motion, dan website klien.', 6),
  ('rg3c',       'RG3C',               'Komunitas kreatif media, teknologi, dan desain.', 7)
on conflict (slug) do nothing;

-- 10. Seed channel default per divisi
insert into public.chat_channels (division_id, slug, name, description, is_announcement, order_idx)
select d.id, c.slug, c.name, c.description, c.is_announcement, c.order_idx
from (values
  ('holding',    'pengumuman',        'pengumuman',        'Pengumuman resmi Rinz Group (hanya pimpinan yang kirim).', true,  1),
  ('holding',    'bank-ide',          'bank-ide',          'Tempat taruh ide dadakan & usulan untuk dibahas pemilik jabatan.', false, 2),
  ('holding',    'holding-umum',      'holding-umum',      'Koordinasi lintas-divisi dan tindak lanjut rapat mingguan.', false, 3),
  ('tech',       'tech-dev',          'tech-dev',          'Diskusi fitur, bug report, dan update teknis lintas-unit.', false, 1),
  ('marketing',  'marketing-umum',    'marketing-umum',    'Koordinasi kampanye promosi, ads, dan leads.', false, 1),
  ('marketing',  'sosmed-konten',     'sosmed-konten',     'Kalender konten, copywriting, dan tren IG/TikTok.', false, 2),
  ('kitaatur',   'kitaatur-umum',     'kitaatur-umum',     'Roadmap fitur, planning rilis, dan evaluasi KitaAtur.', false, 1),
  ('kitaatur',   'kitaatur-support',  'kitaatur-support',  'Kendala user harian, panduan pengguna, dan eskalasi bug.', false, 2),
  ('kitakupas',  'kitakupas-redaksi', 'kitakupas-redaksi', 'Rencana topik UMKM, jadwal tayang, dan editing artikel.', false, 1),
  ('desainkita', 'desainkita-umum',   'desainkita-umum',   'Diskusi harian studio dan alokasi tim produksi.', false, 1),
  ('desainkita', 'desainkita-brief',  'desainkita-brief',  'Brief proyek klien, jadwal shooting, dan review hasil.', false, 2),
  ('rg3c',       'rg3c-komunitas',    'rg3c-komunitas',    'Event, kolaborasi, dan operasional komunitas RG3C.', false, 1)
) as c(div_slug, slug, name, description, is_announcement, order_idx)
join public.divisions d on d.slug = c.div_slug
on conflict (division_id, slug) do nothing;
