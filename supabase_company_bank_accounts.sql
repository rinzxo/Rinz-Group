-- ============================================================================
-- RINZ GROUP - MASTER REKENING PERUSAHAAN (TERKUNCI KHUSUS DIREKTUR MAYORITAS > 51%)
-- Memastikan pembuat tagihan hanya memilih rekening resmi perusahaan.
-- Aman dijalankan berulang kali (idempotent).
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.company_bank_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label text NOT NULL,                -- Misal: Rekening Utama Operasional / Kantong Bagi Hasil
  bank_name text NOT NULL,            -- Misal: Bank Jago, BCA, Mandiri
  account_number text NOT NULL,       -- Misal: 106116448880
  account_holder text NOT NULL,       -- Misal: Rinz Group / Laksmana Ibrahim Rino
  notes text DEFAULT '',
  is_default boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES public.employee_profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_company_bank_accounts_active
  ON public.company_bank_accounts (is_active, is_default DESC);

ALTER TABLE public.company_bank_accounts ENABLE ROW LEVEL SECURITY;

-- Semua tim internal terverifikasi boleh membaca daftar rekening resmi untuk pembuatan tagihan
DROP POLICY IF EXISTS "company_bank_accounts_internal_read" ON public.company_bank_accounts;
CREATE POLICY "company_bank_accounts_internal_read" ON public.company_bank_accounts
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.employee_profiles ep
      WHERE ep.id = auth.uid()
        AND ep.is_approved = true
        AND COALESCE(ep.app_role, 'delivery_staff') <> 'client'
    )
  );

-- HANYA Direktur Umum / Pemegang Saham Mayoritas (> 51%) yang boleh Tambah/Ubah/Hapus
DROP POLICY IF EXISTS "company_bank_accounts_majority_director_write" ON public.company_bank_accounts;
CREATE POLICY "company_bank_accounts_majority_director_write" ON public.company_bank_accounts
  FOR ALL USING (public.is_majority_director())
  WITH CHECK (public.is_majority_director());

-- RPC untuk set rekening utama (default) secara atomik
CREATE OR REPLACE FUNCTION public.set_default_company_bank(p_account_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF NOT public.is_majority_director() THEN
    RAISE EXCEPTION 'Hanya Direktur Umum dengan kepemilikan saham mayoritas (> 51%%) yang dapat mengubah rekening utama perusahaan.';
  END IF;

  UPDATE public.company_bank_accounts
  SET is_default = (id = p_account_id),
      updated_at = now();
END;
$$;

-- Trigger Audit Trail otomatis ke psa_events setiap ada perubahan rekening perusahaan
CREATE OR REPLACE FUNCTION public.log_company_bank_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  INSERT INTO public.psa_events (event_type, entity_type, entity_id, payload, actor_id)
  VALUES (
    'company_bank.' || lower(TG_OP),
    'company_bank_account',
    COALESCE(NEW.id, OLD.id)::text,
    jsonb_build_object(
      'label', COALESCE(NEW.label, OLD.label),
      'bank_name', COALESCE(NEW.bank_name, OLD.bank_name),
      'account_number', COALESCE(NEW.account_number, OLD.account_number),
      'account_holder', COALESCE(NEW.account_holder, OLD.account_holder),
      'is_default', COALESCE(NEW.is_default, OLD.is_default),
      'is_active', COALESCE(NEW.is_active, OLD.is_active)
    ),
    auth.uid()
  );
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_company_bank_audit ON public.company_bank_accounts;
CREATE TRIGGER trg_company_bank_audit
  AFTER INSERT OR UPDATE OR DELETE ON public.company_bank_accounts
  FOR EACH ROW EXECUTE FUNCTION public.log_company_bank_change();
