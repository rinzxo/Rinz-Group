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
