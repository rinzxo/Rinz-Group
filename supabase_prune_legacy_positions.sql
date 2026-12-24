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
    'chief strategist operation (cso) — status evaluasi / beku',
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
