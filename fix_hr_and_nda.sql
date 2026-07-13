-- 1. Perbaiki HR Dashboard yang kosong: 
-- Mengizinkan semua user yang sudah login (termasuk Admin) untuk membaca data employee_profiles.
drop policy if exists "Users can view own profile." on public.employee_profiles;
drop policy if exists "Anyone authenticated can view all profiles." on public.employee_profiles;

create policy "Anyone authenticated can view all profiles." on public.employee_profiles 
  for select using (auth.role() = 'authenticated');

-- 2. Perbaiki stuck di halaman NDA:
-- Mengizinkan user mengupdate baris datanya sendiri (untuk menyimpan tanggal tanda tangan NDA).
drop policy if exists "Users can update own profile." on public.employee_profiles;

create policy "Users can update own profile." on public.employee_profiles 
  for update using (auth.uid() = id);
