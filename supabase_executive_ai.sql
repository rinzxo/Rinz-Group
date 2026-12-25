-- ============================================================================
-- RINZ GROUP - ASISTEN AI AGENTIC DIRUT (PUSTAKA SAMPLE & ARSIP DOKUMEN RESMI)
-- Terkunci EKSKLUSIF untuk Direktur Umum / Pemegang Saham Mayoritas (> 51%).
-- Aman dijalankan berulang kali (idempotent).
-- ============================================================================

-- 1. Pustaka Sample & Template Dokumen Resmi Rinz Group
CREATE TABLE IF NOT EXISTS public.executive_doc_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  category text NOT NULL DEFAULT 'lainnya' CHECK (category IN ('kontrak', 'surat_tugas', 'mou', 'memo', 'sp', 'lainnya')),
  sample_file_url text,
  number_pattern text NOT NULL DEFAULT '001/RNZ-DIR/XII/2026',
  style_guidelines text NOT NULL DEFAULT '',
  html_template text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES public.employee_profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Arsip Dokumen Resmi yang Dihasilkan Asisten AI
CREATE TABLE IF NOT EXISTS public.executive_generated_docs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id uuid REFERENCES public.executive_doc_templates(id) ON DELETE SET NULL,
  doc_number text DEFAULT '',
  title text NOT NULL,
  category text NOT NULL DEFAULT 'lainnya',
  rendered_html text NOT NULL,
  linked_account_id uuid REFERENCES public.accounts(id) ON DELETE SET NULL,
  linked_contract_id uuid REFERENCES public.contracts(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'final' CHECK (status IN ('draft', 'final')),
  created_by uuid REFERENCES public.employee_profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_exec_templates_active ON public.executive_doc_templates (is_active, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_exec_gen_docs_created ON public.executive_generated_docs (created_at DESC);

-- 3. RLS Policies — EKSKLUSIF DIREKTUR MAYORITAS (> 51%)
ALTER TABLE public.executive_doc_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.executive_generated_docs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "exec_templates_director_only" ON public.executive_doc_templates;
CREATE POLICY "exec_templates_director_only" ON public.executive_doc_templates
  FOR ALL USING (public.is_majority_director())
  WITH CHECK (public.is_majority_director());

DROP POLICY IF EXISTS "exec_generated_docs_director_only" ON public.executive_generated_docs;
CREATE POLICY "exec_generated_docs_director_only" ON public.executive_generated_docs
  FOR ALL USING (public.is_majority_director())
  WITH CHECK (public.is_majority_director());
