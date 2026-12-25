-- ============================================================================
-- RINZ GROUP - SISTEM KEHADIRAN KERJA FLEKSIBEL (STARTUP MODE) & PROGRES HARIAN
-- Aman dijalankan berulang kali (idempotent).
-- ============================================================================

-- 0. Pastikan helper role tersedia (self-contained)
CREATE OR REPLACE FUNCTION public.is_holding_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.employee_profiles ep
    WHERE ep.id = auth.uid()
      AND ep.app_role = 'holding_admin'
  );
$$;

-- 1. Pengaturan Jadwal & Jam Kerja (Diatur oleh Dirut / Pemegang Saham Mayoritas)
CREATE TABLE IF NOT EXISTS public.work_schedules (
  id text PRIMARY KEY DEFAULT 'default',
  active_days integer[] NOT NULL DEFAULT ARRAY[1, 2, 3, 4, 5], -- ISO weekday: 1=Senin .. 7=Minggu
  window_start time NOT NULL DEFAULT '08:00:00',
  window_end time NOT NULL DEFAULT '17:00:00',
  timezone text NOT NULL DEFAULT 'Asia/Jakarta',
  enforce_checkin boolean NOT NULL DEFAULT true,
  min_progress_chars integer NOT NULL DEFAULT 15,
  holidays jsonb NOT NULL DEFAULT '[]'::jsonb, -- Array of { "date": "YYYY-MM-DD", "name": "Libur Nasional" }
  updated_by uuid REFERENCES public.employee_profiles(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.work_schedules
  ADD COLUMN IF NOT EXISTS holidays jsonb NOT NULL DEFAULT '[]'::jsonb;

INSERT INTO public.work_schedules (id)
VALUES ('default')
ON CONFLICT (id) DO NOTHING;

-- 2. Log Kehadiran & Progres Harian Karyawan
CREATE TABLE IF NOT EXISTS public.attendance_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES public.employee_profiles(id) ON DELETE CASCADE,
  work_date date NOT NULL, -- Tanggal kalender WIB (YYYY-MM-DD)
  check_in_at timestamptz NOT NULL DEFAULT now(),
  check_out_at timestamptz,
  work_mode text NOT NULL DEFAULT 'wfh' CHECK (work_mode IN ('wfo', 'wfh', 'mobile')),
  plan_today text DEFAULT '',
  progress_summary text DEFAULT '',
  proof_url text,
  linked_mission_id text,
  linked_ticket_id uuid,
  auto_activity_count integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'working' CHECK (status IN ('working', 'completed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (employee_id, work_date)
);

CREATE INDEX IF NOT EXISTS idx_attendance_logs_date ON public.attendance_logs (work_date DESC);
CREATE INDEX IF NOT EXISTS idx_attendance_logs_emp_date ON public.attendance_logs (employee_id, work_date DESC);

-- 3. RLS Policies
ALTER TABLE public.work_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_logs ENABLE ROW LEVEL SECURITY;

-- Semua tim internal terverifikasi boleh membaca jadwal kerja
DROP POLICY IF EXISTS "work_schedules_internal_read" ON public.work_schedules;
CREATE POLICY "work_schedules_internal_read" ON public.work_schedules
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.employee_profiles ep
      WHERE ep.id = auth.uid()
        AND ep.is_approved = true
        AND COALESCE(ep.app_role, 'delivery_staff') <> 'client'
    )
  );

-- Hanya Dirut (Majority Director > 51%) atau Holding Admin yang boleh mengubah jadwal kerja
DROP POLICY IF EXISTS "work_schedules_director_write" ON public.work_schedules;
CREATE POLICY "work_schedules_director_write" ON public.work_schedules
  FOR ALL USING (public.is_majority_director() OR public.is_holding_admin())
  WITH CHECK (public.is_majority_director() OR public.is_holding_admin());

-- Karyawan boleh membaca & mengisi kehadiran miliknya sendiri
DROP POLICY IF EXISTS "attendance_logs_own_all" ON public.attendance_logs;
CREATE POLICY "attendance_logs_own_all" ON public.attendance_logs
  FOR ALL USING (employee_id = auth.uid())
  WITH CHECK (employee_id = auth.uid());

-- Leadership, Holding Admin, Finance, dan Direktur Mayoritas boleh melihat rekap tim
DROP POLICY IF EXISTS "attendance_logs_leadership_read" ON public.attendance_logs;
CREATE POLICY "attendance_logs_leadership_read" ON public.attendance_logs
  FOR SELECT USING (
    public.is_holding_admin()
    OR public.is_majority_director()
    OR public.is_leadership_member()
    OR public.is_finance_admin()
  );
