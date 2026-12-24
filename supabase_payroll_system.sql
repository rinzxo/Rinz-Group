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
