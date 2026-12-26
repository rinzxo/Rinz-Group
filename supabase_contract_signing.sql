-- ============================================================================
-- RINZ GROUP - FIX RLS CONTRACTS + TANDA TANGAN DIGITAL KLIEN PADA KONTRAK
-- Aman dijalankan berulang kali (idempotent).
-- ============================================================================

-- 1. Fix RLS contracts agar Direktur Mayoritas (>51%), Holding Admin, Marketing/Sales & Finance dapat CRUD penuh
DROP POLICY IF EXISTS "contracts_crm_all" ON public.contracts;
CREATE POLICY "contracts_crm_all" ON public.contracts
  FOR ALL USING (
    public.current_app_role() IN ('holding_admin', 'marketing_sales', 'finance')
    OR public.is_majority_director()
  )
  WITH CHECK (
    public.current_app_role() IN ('holding_admin', 'marketing_sales', 'finance')
    OR public.is_majority_director()
  );

-- 2. Tambah kolom tanda tangan digital klien & pasal tambahan pada tabel contracts
ALTER TABLE public.contracts
  ADD COLUMN IF NOT EXISTS client_signer_name text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS client_signature_url text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS client_signed_at timestamptz,
  ADD COLUMN IF NOT EXISTS custom_clauses text NOT NULL DEFAULT '';

-- 3. RPC: Klien menandatangani kontrak resmi dari Client Portal (wajib nama asli + gambar/upload TTD)
CREATE OR REPLACE FUNCTION public.sign_client_contract(
  p_contract_id uuid,
  p_signer_name text,
  p_signature_data text
)
RETURNS public.contracts
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile record;
  v_contract public.contracts;
  v_clean_name text;
BEGIN
  SELECT id, app_role, account_id INTO v_profile
  FROM public.employee_profiles
  WHERE id = auth.uid();

  IF v_profile.id IS NULL THEN
    RAISE EXCEPTION 'Sesi tidak valid. Silakan login ulang.';
  END IF;

  SELECT * INTO v_contract FROM public.contracts WHERE id = p_contract_id;
  IF v_contract.id IS NULL THEN
    RAISE EXCEPTION 'Kontrak tidak ditemukan.';
  END IF;

  IF v_profile.app_role = 'client' THEN
    IF v_profile.account_id IS DISTINCT FROM v_contract.account_id THEN
      RAISE EXCEPTION 'Anda tidak memiliki akses ke kontrak perusahaan ini.';
    END IF;
  ELSIF NOT (v_profile.app_role IN ('holding_admin', 'marketing_sales') OR public.is_majority_director()) THEN
    RAISE EXCEPTION 'Tidak memiliki izin menandatangani kontrak ini.';
  END IF;

  v_clean_name := trim(coalesce(p_signer_name, ''));
  IF length(v_clean_name) < 3 THEN
    RAISE EXCEPTION 'Nama lengkap asli penandatangan wajib diisi (minimal 3 karakter).';
  END IF;

  IF trim(coalesce(p_signature_data, '')) = '' THEN
    RAISE EXCEPTION 'Tanda tangan (gambar atau unggah gambar) wajib diisi.';
  END IF;

  UPDATE public.contracts
  SET client_signer_name = v_clean_name,
      client_signature_url = p_signature_data,
      client_signed_at = now(),
      updated_at = now()
  WHERE id = p_contract_id
  RETURNING * INTO v_contract;

  RETURN v_contract;
END;
$$;
