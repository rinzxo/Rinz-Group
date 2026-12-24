-- ============================================================================
-- SYNC JABATAN & DIVISI KE STRUKTUR BARU (/guide)
-- Jalankan SETELAH supabase_divisions_and_channels.sql
-- Aman dijalankan ulang (idempotent) dan tidak menghapus foreign key lama.
-- ============================================================================

-- 1. Pastikan semua posisi baru dari /guide tersedia di job_positions
with new_positions (title, category, can_assign_missions) as (
  values
    ('Direktur Umum / CEO (+ Developer Sementara)', 'C-Suite', true),
    ('Chief of Staff', 'C-Suite', true),
    ('Chief Operating Officer (COO) & Co-founder DesainKita', 'C-Suite', true),
    ('Chief Financial Officer (CFO)', 'C-Suite', true),
    ('Chief Marketing Officer (CMO)', 'C-Suite', true),
    ('Chief Strategist Operation (CSO) — Status Evaluasi / Beku', 'C-Suite', false),
    ('Head of KitaAtur', 'Management', true),
    ('Head of KitaKupas', 'Management', true),
    ('Head Of Social Media', 'Management', true),
    ('Head of DesainKita Studio', 'Management', true),
    ('Marketing Staff', 'Operational', false),
    ('Marketing Staff & Pandu User KitaAtur', 'Operational', false),
    ('Secretary & Client Administrator DesainKita', 'Operational', false),
    ('Fotografer DesainKita Studio', 'Operational', false),
    ('Foto/Videografer & Video Editor DesainKita', 'Operational', false),
    ('Motion Designer, Graphic Designer & Video Editor', 'Operational', false)
)
insert into public.job_positions (title, category, can_assign_missions, salary_rvc, max_rvc)
select np.title, np.category, np.can_assign_missions, 0, 0
from new_positions np
where not exists (
  select 1 from public.job_positions jp where lower(jp.title) = lower(np.title)
);

-- 2. Update position_id karyawan yang sudah terlihat di HR Dashboard ke jabatan baru
with emp_map (email, pos_title) as (
  values
    ('generalrino@gmail.com',        'Direktur Umum / CEO (+ Developer Sementara)'),
    ('kayanson26@gmail.com',         'Chief of Staff'),
    ('kifor163@gmail.com',           'Chief Operating Officer (COO) & Co-founder DesainKita'),
    ('valens.l.wibisono08@gmail.com','Chief Financial Officer (CFO)'),
    ('daffaagil134@gmail.com',       'Head Of Social Media'),
    ('kenonaell@gmail.com',          'Head of KitaAtur'),
    ('kurniawannazriel71@gmail.com', 'Head of KitaKupas'),
    ('m.dafaali09@gmail.com',        'Marketing Staff')
)
update public.employee_profiles ep
set position_id = jp.id
from emp_map m
join public.job_positions jp on lower(jp.title) = lower(m.pos_title)
where lower(ep.email) = lower(m.email);

-- 3. Assign keanggotaan multi-divisi (division_members) sesuai /guide
with div_map (email, div_slug, role_in_division) as (
  values
    -- Holding & Tech
    ('generalrino@gmail.com',         'holding',    'lead'),
    ('generalrino@gmail.com',         'tech',       'lead'),
    ('kayanson26@gmail.com',          'holding',    'member'),
    ('valens.l.wibisono08@gmail.com', 'holding',    'lead'),
    -- Iqbal (COO + Lead RG3C + Produksi DesainKita)
    ('kifor163@gmail.com',            'holding',    'lead'),
    ('kifor163@gmail.com',            'rg3c',       'lead'),
    ('kifor163@gmail.com',            'desainkita', 'member'),
    -- Agil (Head Sosmed + Shared DesainKita)
    ('daffaagil134@gmail.com',        'marketing',  'lead'),
    ('daffaagil134@gmail.com',        'desainkita', 'member'),
    -- Unit Heads & Marketing
    ('kenonaell@gmail.com',           'kitaatur',   'lead'),
    ('kurniawannazriel71@gmail.com',  'kitakupas',  'lead'),
    ('m.dafaali09@gmail.com',         'marketing',  'member')
)
insert into public.division_members (division_id, employee_id, role_in_division)
select d.id, ep.id, dm.role_in_division
from div_map dm
join public.divisions d on d.slug = dm.div_slug
join public.employee_profiles ep on lower(ep.email) = lower(dm.email)
on conflict (division_id, employee_id)
do update set role_in_division = excluded.role_in_division;

-- 4. Cek hasil akhir
select
  ep.name,
  ep.email,
  jp.category,
  jp.title as jabatan_baru,
  coalesce(
    (
      select string_agg(d.name || ' (' || dm.role_in_division || ')', ', ' order by d.order_idx)
      from public.division_members dm
      join public.divisions d on d.id = dm.division_id
      where dm.employee_id = ep.id
    ),
    '-'
  ) as divisi
from public.employee_profiles ep
left join public.job_positions jp on jp.id = ep.position_id
order by ep.name;
