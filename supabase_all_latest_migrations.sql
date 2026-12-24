-- ============================================================================
-- RINZ GROUP - GABUNGAN 5 MIGRASI TERBARU (AMAN DIJALANKAN 1X / IDEMPOTENT)
-- ============================================================================


-- >>> BEGIN supabase_cleanup_role_and_idr.sql
-- ============================================================================
-- RINZ GROUP - CLEANUP: REPLACE LEVEL WITH APP_ROLE & CONVERT RVC TO DIRECT IDR
-- Aman dijalankan berulang kali (idempotent).
-- ============================================================================

-- 1. Pastikan akun pimpinan lama yang sebelumnya memakai level >= 10
--    sudah memiliki app_role = 'holding_admin' agar akses tidak hilang.
UPDATE public.employee_profiles
SET app_role = 'holding_admin'
WHERE COALESCE(level, 0) >= 10
  AND (app_role IS NULL OR app_role = 'delivery_staff');

-- 2. Ganti semua helper SQL agar pakai app_role (bukan lagi level >= 9/10)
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

CREATE OR REPLACE FUNCTION public.is_finance_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.employee_profiles ep
    LEFT JOIN public.job_positions jp ON jp.id = ep.position_id
    WHERE ep.id = auth.uid()
      AND (
        ep.app_role IN ('holding_admin', 'finance')
        OR LOWER(COALESCE(jp.title, '')) LIKE '%cfo%'
        OR LOWER(COALESCE(jp.title, '')) LIKE '%finance%'
        OR LOWER(COALESCE(jp.title, '')) LIKE '%auditor%'
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.is_leadership_member()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.employee_profiles ep
    LEFT JOIN public.job_positions jp ON jp.id = ep.position_id
    WHERE ep.id = auth.uid()
      AND (
        ep.app_role IN ('holding_admin', 'unit_lead')
        OR jp.category = 'C-Suite'
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.is_board_member()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.employee_profiles ep
    LEFT JOIN public.job_positions jp ON jp.id = ep.position_id
    WHERE ep.id = auth.uid()
      AND (
        ep.app_role = 'holding_admin'
        OR jp.category = 'C-Suite'
        OR public.my_share_pct() > 0
      )
  );
$$;

-- 3. Konversi nilai RVC lama (1 poin = Rp 10) ke Rupiah langsung (1x saja, idempotent)
--    Kolom DB tetap bernama total_rvc/reward_rvc/amount_rvc agar RPC lama
--    (request_withdrawal, process_withdrawal, admin_give_bonus, get_employee_stats)
--    tetap berjalan tanpa error, namun nilainya kini 100% Rupiah langsung.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.psa_events WHERE event_type = 'migration.rvc_to_idr_v1'
  ) THEN
    UPDATE public.employee_profiles
    SET total_rvc = COALESCE(total_rvc, 0) * 10
    WHERE COALESCE(total_rvc, 0) <> 0;

    UPDATE public.job_briefs
    SET reward_rvc = COALESCE(reward_rvc, 0) * 10
    WHERE COALESCE(reward_rvc, 0) <> 0;

    UPDATE public.withdrawals
    SET amount_rvc = COALESCE(amount_rvc, 0) * 10
    WHERE COALESCE(amount_rvc, 0) <> 0;

    UPDATE public.job_positions
    SET salary_rvc = COALESCE(salary_rvc, 0) * 10,
        max_rvc = COALESCE(max_rvc, 0) * 10
    WHERE COALESCE(salary_rvc, 0) <> 0 OR COALESCE(max_rvc, 0) <> 0;

    INSERT INTO public.psa_events (event_type, entity_type, entity_id, payload)
    VALUES (
      'migration.rvc_to_idr_v1',
      'system',
      'rvc_to_idr',
      jsonb_build_object('multiplier', 10, 'migrated_at', now())
    );
  END IF;
END $$;

-- 4. Update default reward pada convert_ticket_to_mission ke Rupiah langsung (Rp 50.000)
CREATE OR REPLACE FUNCTION public.convert_ticket_to_mission(
  p_ticket_id uuid,
  p_title text DEFAULT NULL,
  p_assignee_id uuid DEFAULT NULL,
  p_deadline_date date DEFAULT NULL,
  p_estimated_hours numeric DEFAULT 4,
  p_reward_exp integer DEFAULT 200,
  p_reward_rvc integer DEFAULT 50000
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_ticket public.service_tickets%ROWTYPE;
  v_mission_id text;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.employee_profiles
    WHERE id = auth.uid()
      AND app_role IN ('holding_admin', 'unit_lead', 'marketing_sales')
  ) THEN
    RAISE EXCEPTION 'Hanya Admin, Unit Lead, atau Marketing/Sales yang dapat mengonversi tiket ke work.';
  END IF;

  SELECT * INTO v_ticket FROM public.service_tickets WHERE id = p_ticket_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Tiket tidak ditemukan.';
  END IF;

  v_mission_id := 'brief-tkt-' || EXTRACT(EPOCH FROM now())::bigint::text;

  INSERT INTO public.job_briefs (
    id, title, description, deadline, deadline_date,
    reward_exp, reward_rvc,
    target_type, target_employee_id,
    created_by, account_id, contract_id, ticket_id,
    priority, estimated_hours
  )
  VALUES (
    v_mission_id,
    COALESCE(NULLIF(trim(p_title), ''), '[' || v_ticket.ticket_number || '] ' || v_ticket.title),
    v_ticket.description,
    COALESCE(to_char(p_deadline_date, 'YYYY-MM-DD'), 'Sesuai SLA'),
    p_deadline_date,
    COALESCE(p_reward_exp, 200),
    COALESCE(p_reward_rvc, 50000),
    CASE WHEN p_assignee_id IS NOT NULL THEN 'individual' ELSE 'global' END,
    p_assignee_id,
    auth.uid(),
    v_ticket.account_id,
    v_ticket.contract_id,
    v_ticket.id,
    v_ticket.priority,
    COALESCE(p_estimated_hours, 4)
  );

  UPDATE public.service_tickets
  SET linked_mission_id = v_mission_id,
      status = CASE WHEN status IN ('new', 'triaged') THEN 'in_progress' ELSE status END,
      updated_at = now()
  WHERE id = p_ticket_id;

  INSERT INTO public.psa_events (event_type, entity_type, entity_id, payload, actor_id)
  VALUES (
    'ticket.converted_to_work',
    'service_ticket',
    p_ticket_id::text,
    jsonb_build_object('mission_id', v_mission_id, 'ticket_number', v_ticket.ticket_number),
    auth.uid()
  );

  RETURN v_mission_id;
END;
$$;

-- <<< END supabase_cleanup_role_and_idr.sql

-- >>> BEGIN supabase_prune_legacy_positions.sql
-- ============================================================================
-- RINZ GROUP - HAPUS JABATAN LAMA YANG TIDAK SESUAI DOKUMEN BARU (/guide)
-- Hanya menyisakan 16 jabatan resmi sesuai panduan /guide terbaru.
-- Aman terhadap foreign key (unlink referensi lama terlebih dahulu).
-- ============================================================================

DO $$
DECLARE
  v_canonical_titles text[] := ARRAY[
    'direktur umum / ceo (+ developer sementara)',
    'chief of staff',
    'chief operating officer (coo) & co-founder desainkita',
    'chief financial officer (cfo)',
    'chief marketing officer (cmo)',
    'chief strategist operation (cso) â€” status evaluasi / beku',
    'head of kitaatur',
    'head of kitakupas',
    'head of social media',
    'head of desainkita studio',
    'marketing staff',
    'marketing staff & pandu user kitaatur',
    'secretary & client administrator desainkita',
    'fotografer desainkita studio',
    'foto/videografer & video editor desainkita',
    'motion designer, graphic designer & video editor'
  ];
  v_legacy_ids uuid[];
BEGIN
  -- 1. Kumpulkan semua ID jabatan lama yang tidak ada di daftar dokumen baru
  SELECT array_agg(id)
  INTO v_legacy_ids
  FROM public.job_positions
  WHERE lower(trim(title)) <> ALL(v_canonical_titles);

  IF v_legacy_ids IS NULL OR array_length(v_legacy_ids, 1) IS NULL THEN
    RAISE NOTICE 'Tidak ada jabatan lama yang perlu dihapus.';
    RETURN;
  END IF;

  -- 2. Lepas semua referensi foreign key agar DELETE tidak gagal
  UPDATE public.job_positions
  SET reports_to = NULL
  WHERE reports_to = ANY(v_legacy_ids);

  UPDATE public.employee_profiles
  SET position_id = NULL
  WHERE position_id = ANY(v_legacy_ids);

  UPDATE public.job_briefs
  SET target_position_id = NULL
  WHERE target_position_id = ANY(v_legacy_ids);

  IF to_regclass('public.position_guides') IS NOT NULL THEN
    DELETE FROM public.position_guides
    WHERE position_id = ANY(v_legacy_ids);
  END IF;

  IF to_regclass('public.channel_position_access') IS NOT NULL THEN
    DELETE FROM public.channel_position_access
    WHERE position_id = ANY(v_legacy_ids);
  END IF;

  -- 3. Hapus jabatan lama
  DELETE FROM public.job_positions
  WHERE id = ANY(v_legacy_ids);

  RAISE NOTICE 'Berhasil menghapus % jabatan lama.', array_length(v_legacy_ids, 1);
END $$;

-- 4. Cek daftar jabatan bersih yang tersisa
SELECT category, title, can_assign_missions, salary_rvc AS salary_idr, max_rvc AS max_idr
FROM public.job_positions
ORDER BY category, title;

-- <<< END supabase_prune_legacy_positions.sql

-- >>> BEGIN supabase_payroll_system.sql
-- ============================================================================
-- RINZ GROUP - SISTEM PAYROLL BULANAN & SLIP GAJI (TERHUBUNG KE FINANCE KAS)
-- Aman dijalankan berulang kali (idempotent).
-- ============================================================================

-- 1. Tabel Periode Payroll Bulanan
CREATE TABLE IF NOT EXISTS public.payroll_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  period_month text NOT NULL UNIQUE, -- Format: YYYY-MM (contoh: 2026-12)
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'paid')),
  notes text DEFAULT '',
  created_by uuid REFERENCES public.employee_profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Tabel Item Slip Gaji per Karyawan
CREATE TABLE IF NOT EXISTS public.payroll_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payroll_run_id uuid NOT NULL REFERENCES public.payroll_runs(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.employee_profiles(id) ON DELETE CASCADE,
  position_title text DEFAULT '',
  base_salary_idr bigint NOT NULL DEFAULT 0,
  incentive_idr bigint NOT NULL DEFAULT 0,
  deduction_idr bigint NOT NULL DEFAULT 0,
  net_pay_idr bigint GENERATED ALWAYS AS (GREATEST(0, base_salary_idr + incentive_idr - deduction_idr)) STORED,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid')),
  paid_at timestamptz,
  proof_url text,
  bank_mutation_id uuid REFERENCES public.bank_mutations(id) ON DELETE SET NULL,
  notes text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (payroll_run_id, employee_id)
);

CREATE INDEX IF NOT EXISTS idx_payroll_items_run ON public.payroll_items(payroll_run_id);
CREATE INDEX IF NOT EXISTS idx_payroll_items_emp ON public.payroll_items(employee_id);

-- 3. RLS Policies
ALTER TABLE public.payroll_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payroll_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "payroll_runs_finance_all" ON public.payroll_runs;
CREATE POLICY "payroll_runs_finance_all" ON public.payroll_runs
  FOR ALL USING (public.is_finance_admin() OR public.can_manage_billing())
  WITH CHECK (public.is_finance_admin() OR public.can_manage_billing());

DROP POLICY IF EXISTS "payroll_runs_employee_select" ON public.payroll_runs;
CREATE POLICY "payroll_runs_employee_select" ON public.payroll_runs
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.payroll_items pi
      WHERE pi.payroll_run_id = payroll_runs.id
        AND pi.employee_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "payroll_items_finance_all" ON public.payroll_items;
CREATE POLICY "payroll_items_finance_all" ON public.payroll_items
  FOR ALL USING (public.is_finance_admin() OR public.can_manage_billing())
  WITH CHECK (public.is_finance_admin() OR public.can_manage_billing());

DROP POLICY IF EXISTS "payroll_items_own_select" ON public.payroll_items;
CREATE POLICY "payroll_items_own_select" ON public.payroll_items
  FOR SELECT USING (employee_id = auth.uid());

-- 4. RPC: Generate Draft Payroll Bulanan dari Gaji Pokok Jabatan
CREATE OR REPLACE FUNCTION public.generate_monthly_payroll(p_period_month text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_run_id uuid;
BEGIN
  IF NOT (public.is_finance_admin() OR public.can_manage_billing()) THEN
    RAISE EXCEPTION 'Hanya Holding Admin, Finance, atau Direktur Mayoritas (>51%%) yang dapat membuat payroll.';
  END IF;

  IF p_period_month IS NULL OR p_period_month !~ '^\d{4}-\d{2}$' THEN
    RAISE EXCEPTION 'Format periode harus YYYY-MM (contoh: 2026-12).';
  END IF;

  INSERT INTO public.payroll_runs (period_month, status, created_by)
  VALUES (p_period_month, 'draft', auth.uid())
  ON CONFLICT (period_month) DO UPDATE
    SET updated_at = now()
  RETURNING id INTO v_run_id;

  -- Masukkan semua karyawan internal aktif; jangan timpa item yang sudah paid
  INSERT INTO public.payroll_items (
    payroll_run_id, employee_id, position_title, base_salary_idr
  )
  SELECT
    v_run_id,
    ep.id,
    COALESCE(jp.title, 'Belum ditetapkan'),
    COALESCE(jp.salary_rvc, 0)::bigint
  FROM public.employee_profiles ep
  LEFT JOIN public.job_positions jp ON jp.id = ep.position_id
  WHERE ep.is_approved = true
    AND COALESCE(ep.app_role, 'delivery_staff') <> 'client'
  ON CONFLICT (payroll_run_id, employee_id) DO UPDATE
    SET position_title = EXCLUDED.position_title,
        base_salary_idr = CASE
          WHEN public.payroll_items.status = 'pending' AND public.payroll_items.base_salary_idr = 0
            THEN EXCLUDED.base_salary_idr
          ELSE public.payroll_items.base_salary_idr
        END,
        updated_at = now();

  RETURN v_run_id;
END;
$$;

-- 5. RPC: Tandai Item Payroll Dibayar + Otomatis Catat Mutasi OUT ke Kas Finance
CREATE OR REPLACE FUNCTION public.mark_payroll_item_paid(
  p_item_id uuid,
  p_proof_url text DEFAULT NULL,
  p_sync_bank_mutation boolean DEFAULT true
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_item public.payroll_items%ROWTYPE;
  v_run public.payroll_runs%ROWTYPE;
  v_emp_name text;
  v_mut_id uuid;
  v_remaining integer;
BEGIN
  IF NOT (public.is_finance_admin() OR public.can_manage_billing()) THEN
    RAISE EXCEPTION 'Hanya Holding Admin, Finance, atau Direktur Mayoritas (>51%%) yang dapat menandai pembayaran gaji.';
  END IF;

  SELECT * INTO v_item FROM public.payroll_items WHERE id = p_item_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Item payroll tidak ditemukan.';
  END IF;

  IF v_item.status = 'paid' THEN
    RETURN jsonb_build_object('status', 'already_paid', 'item_id', v_item.id);
  END IF;

  SELECT * INTO v_run FROM public.payroll_runs WHERE id = v_item.payroll_run_id;
  SELECT name INTO v_emp_name FROM public.employee_profiles WHERE id = v_item.employee_id;

  IF p_sync_bank_mutation AND v_item.net_pay_idr > 0 THEN
    INSERT INTO public.bank_mutations (
      source, direction, amount_idr, pocket_name, counterparty,
      description, occurred_at, created_by
    ) VALUES (
      'manual',
      'OUT',
      v_item.net_pay_idr,
      'Payroll',
      COALESCE(v_emp_name, 'Karyawan'),
      'Gaji ' || v_run.period_month || ' - ' || COALESCE(v_emp_name, 'Karyawan') || ' (' || COALESCE(v_item.position_title, '-') || ')',
      now(),
      auth.uid()
    )
    RETURNING id INTO v_mut_id;
  END IF;

  UPDATE public.payroll_items
  SET status = 'paid',
      paid_at = now(),
      proof_url = COALESCE(NULLIF(trim(p_proof_url), ''), proof_url),
      bank_mutation_id = COALESCE(v_mut_id, bank_mutation_id),
      updated_at = now()
  WHERE id = p_item_id;

  SELECT COUNT(*) INTO v_remaining
  FROM public.payroll_items
  WHERE payroll_run_id = v_item.payroll_run_id
    AND status <> 'paid';

  IF v_remaining = 0 THEN
    UPDATE public.payroll_runs
    SET status = 'paid', updated_at = now()
    WHERE id = v_item.payroll_run_id;
  END IF;

  RETURN jsonb_build_object(
    'status', 'paid',
    'item_id', v_item.id,
    'net_pay_idr', v_item.net_pay_idr,
    'bank_mutation_id', v_mut_id
  );
END;
$$;

-- <<< END supabase_payroll_system.sql

-- >>> BEGIN supabase_app_docs.sql
-- ============================================================================
-- RINZ GROUP - APP DOCS CMS (KITAATUR & PRODUK LAIN) DI SUPABASE
-- Menggantikan Firestore lama agar tidak terkena error permission Firebase.
-- Aman dijalankan berulang kali (idempotent).
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.app_docs (
  id text PRIMARY KEY,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_by uuid REFERENCES public.employee_profiles(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.app_docs ENABLE ROW LEVEL SECURITY;

-- Publik boleh membaca dokumentasi produk (/docs/kitaatur)
DROP POLICY IF EXISTS "app_docs_public_read" ON public.app_docs;
CREATE POLICY "app_docs_public_read" ON public.app_docs
  FOR SELECT USING (true);

-- Holding Admin & Unit Lead boleh mengubah dokumentasi
DROP POLICY IF EXISTS "app_docs_admin_write" ON public.app_docs;
CREATE POLICY "app_docs_admin_write" ON public.app_docs
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.employee_profiles ep
      WHERE ep.id = auth.uid()
        AND ep.app_role IN ('holding_admin', 'unit_lead')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.employee_profiles ep
      WHERE ep.id = auth.uid()
        AND ep.app_role IN ('holding_admin', 'unit_lead')
    )
  );

-- <<< END supabase_app_docs.sql

-- >>> BEGIN supabase_native_push.sql
-- ============================================================================
-- RINZ GROUP - NATIVE PUSH NOTIFICATION TOKEN (FCM ANDROID / IOS)
-- Aman dijalankan berulang kali (idempotent).
-- ============================================================================

ALTER TABLE public.employee_profiles
ADD COLUMN IF NOT EXISTS fcm_token text;

CREATE INDEX IF NOT EXISTS idx_employee_profiles_fcm_token
ON public.employee_profiles (fcm_token)
WHERE fcm_token IS NOT NULL;

-- <<< END supabase_native_push.sql
