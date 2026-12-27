-- ============================================================================
-- RINZ GROUP - KONTRAK KEMITRAAN DUA ARAH, DISKUSI REVISI LIVE & KUNCI OTOMATIS
-- Aman dijalankan berulang kali (idempotent).
-- ============================================================================

-- 1. Tambah kolom terstruktur contract_terms (Scope, Tanggung Jawab, Pembayaran, IP, NDA, Terminasi)
ALTER TABLE public.contracts
  ADD COLUMN IF NOT EXISTS contract_terms jsonb NOT NULL DEFAULT '{}'::jsonb;

-- 2. Trigger Kunci Otomatis: Kontrak yang sudah ditandatangani klien TIDAK BOLEH diubah isinya
CREATE OR REPLACE FUNCTION public.prevent_edit_signed_contract()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.client_signed_at IS NOT NULL THEN
    IF NEW.title IS DISTINCT FROM OLD.title
      OR NEW.contract_number IS DISTINCT FROM OLD.contract_number
      OR NEW.start_date IS DISTINCT FROM OLD.start_date
      OR NEW.end_date IS DISTINCT FROM OLD.end_date
      OR NEW.monthly_ticket_quota IS DISTINCT FROM OLD.monthly_ticket_quota
      OR NEW.monthly_hour_quota IS DISTINCT FROM OLD.monthly_hour_quota
      OR NEW.monthly_retainer_idr IS DISTINCT FROM OLD.monthly_retainer_idr
      OR NEW.overage_hourly_rate_idr IS DISTINCT FROM OLD.overage_hourly_rate_idr
      OR NEW.custom_clauses IS DISTINCT FROM OLD.custom_clauses
      OR NEW.contract_terms IS DISTINCT FROM OLD.contract_terms
      OR NEW.client_signer_name IS DISTINCT FROM OLD.client_signer_name
      OR NEW.client_signature_url IS DISTINCT FROM OLD.client_signature_url
      OR NEW.client_signed_at IS DISTINCT FROM OLD.client_signed_at
    THEN
      RAISE EXCEPTION 'Kontrak sudah ditandatangani dan terkunci otomatis demi integritas hukum. Buat kontrak/addendum baru untuk perubahan.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_edit_signed_contract ON public.contracts;
CREATE TRIGGER trg_prevent_edit_signed_contract
  BEFORE UPDATE ON public.contracts
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_edit_signed_contract();

-- 3. Tabel Diskusi & Usulan Revisi Kontrak (Rinz Group <-> Klien)
CREATE TABLE IF NOT EXISTS public.contract_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_id uuid NOT NULL REFERENCES public.contracts(id) ON DELETE CASCADE,
  author_id uuid REFERENCES public.employee_profiles(id) ON DELETE SET NULL,
  author_name text NOT NULL DEFAULT '',
  author_role text NOT NULL DEFAULT 'client',
  section_ref text NOT NULL DEFAULT 'umum',
  message text NOT NULL,
  proposed_field text NOT NULL DEFAULT '',
  proposed_value text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'approved', 'rejected')),
  resolved_by uuid REFERENCES public.employee_profiles(id) ON DELETE SET NULL,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_contract_comments_contract ON public.contract_comments (contract_id, created_at ASC);

ALTER TABLE public.contract_comments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "contract_comments_select" ON public.contract_comments;
CREATE POLICY "contract_comments_select" ON public.contract_comments
  FOR SELECT USING (
    auth.role() = 'authenticated'
    AND (
      public.current_app_role() <> 'client'
      OR EXISTS (
        SELECT 1 FROM public.contracts c
        WHERE c.id = contract_comments.contract_id
          AND c.account_id = public.current_account_id()
      )
    )
  );

DROP POLICY IF EXISTS "contract_comments_insert" ON public.contract_comments;
CREATE POLICY "contract_comments_insert" ON public.contract_comments
  FOR INSERT WITH CHECK (
    auth.role() = 'authenticated'
    AND (
      public.current_app_role() IN ('holding_admin', 'marketing_sales', 'finance')
      OR public.is_majority_director()
      OR EXISTS (
        SELECT 1 FROM public.contracts c
        WHERE c.id = contract_comments.contract_id
          AND c.account_id = public.current_account_id()
      )
    )
  );

DROP POLICY IF EXISTS "contract_comments_internal_update" ON public.contract_comments;
CREATE POLICY "contract_comments_internal_update" ON public.contract_comments
  FOR UPDATE USING (
    public.current_app_role() IN ('holding_admin', 'marketing_sales', 'finance')
    OR public.is_majority_director()
  );

-- 4. RPC: Setujui / Tolak Usulan Revisi -> Jika Disetujui, Isi Kontrak Langsung Berubah Otomatis!
CREATE OR REPLACE FUNCTION public.resolve_contract_revision(
  p_comment_id uuid,
  p_decision text
)
RETURNS public.contracts
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_comment public.contract_comments;
  v_contract public.contracts;
  v_terms jsonb;
  v_field text;
  v_val text;
BEGIN
  IF NOT (
    public.current_app_role() IN ('holding_admin', 'marketing_sales', 'finance')
    OR public.is_majority_director()
  ) THEN
    RAISE EXCEPTION 'Hanya tim manajemen/CRM Rinz Group yang dapat menyetujui atau menolak usulan revisi.';
  END IF;

  IF p_decision NOT IN ('approved', 'rejected') THEN
    RAISE EXCEPTION 'Keputusan harus approved atau rejected.';
  END IF;

  SELECT * INTO v_comment FROM public.contract_comments WHERE id = p_comment_id;
  IF v_comment.id IS NULL THEN
    RAISE EXCEPTION 'Catatan revisi tidak ditemukan.';
  END IF;

  SELECT * INTO v_contract FROM public.contracts WHERE id = v_comment.contract_id;
  IF v_contract.id IS NULL THEN
    RAISE EXCEPTION 'Kontrak tidak ditemukan.';
  END IF;

  IF v_contract.client_signed_at IS NOT NULL THEN
    RAISE EXCEPTION 'Kontrak sudah ditandatangani dan terkunci otomatis.';
  END IF;

  UPDATE public.contract_comments
  SET status = p_decision,
      resolved_by = auth.uid(),
      resolved_at = now()
  WHERE id = p_comment_id;

  IF p_decision = 'approved' THEN
    v_field := trim(coalesce(v_comment.proposed_field, ''));
    v_val := trim(coalesce(v_comment.proposed_value, ''));
    v_terms := coalesce(v_contract.contract_terms, '{}'::jsonb);

    IF v_field = 'custom_clauses' AND v_val <> '' THEN
      UPDATE public.contracts
      SET custom_clauses = v_val,
          updated_at = now()
      WHERE id = v_contract.id
      RETURNING * INTO v_contract;
    ELSIF v_field IN (
      'scope_items',
      'out_of_scope_policy',
      'rinz_responsibilities',
      'client_responsibilities',
      'payment_terms',
      'ip_ownership_mode',
      'nda_duration_years',
      'termination_notice_days'
    ) AND v_val <> '' THEN
      IF v_field IN ('nda_duration_years', 'termination_notice_days') THEN
        v_terms := jsonb_set(v_terms, ARRAY[v_field], to_jsonb(GREATEST(1, NULLIF(regexp_replace(v_val, '[^0-9]', '', 'g'), '')::int)), true);
      ELSE
        v_terms := jsonb_set(v_terms, ARRAY[v_field], to_jsonb(v_val), true);
      END IF;

      UPDATE public.contracts
      SET contract_terms = v_terms,
          updated_at = now()
      WHERE id = v_contract.id
      RETURNING * INTO v_contract;
    END IF;
  END IF;

  RETURN v_contract;
END;
$$;
