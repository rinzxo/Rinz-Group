-- ============================================================================
-- RINZ GROUP CRM - AUTO-PROVISION PORTAL KLIEN (@client.rinzgroup), HAPUS KLIEN & EDIT KATALOG
-- Aman dijalankan berulang kali (idempotent).
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Simpan email login portal klien pada tabel accounts
ALTER TABLE public.accounts
  ADD COLUMN IF NOT EXISTS portal_email text NOT NULL DEFAULT '';

-- 2. Pastikan holding_admin & marketing_sales bisa CRUD penuh pada service_catalog & accounts
DROP POLICY IF EXISTS "service_catalog_crm_manage" ON public.service_catalog;
CREATE POLICY "service_catalog_crm_manage" ON public.service_catalog
  FOR ALL USING (
    public.current_app_role() IN ('holding_admin', 'marketing_sales')
    OR public.is_majority_director()
  )
  WITH CHECK (
    public.current_app_role() IN ('holding_admin', 'marketing_sales')
    OR public.is_majority_director()
  );

DROP POLICY IF EXISTS "accounts_crm_delete" ON public.accounts;
CREATE POLICY "accounts_crm_delete" ON public.accounts
  FOR DELETE USING (
    public.current_app_role() IN ('holding_admin', 'marketing_sales')
    OR public.is_majority_director()
  );

-- 3. RPC: Auto-provision akun login Client Portal saat klien ditambah ke CRM
CREATE OR REPLACE FUNCTION public.provision_client_portal_account(
  p_account_id uuid,
  p_display_email text,
  p_auth_email text,
  p_password text,
  p_client_name text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, extensions
AS $$
DECLARE
  v_caller_role text;
  v_user_id uuid;
  v_clean_auth_email text;
  v_clean_display_email text;
  v_encrypted_pw text;
BEGIN
  v_caller_role := public.current_app_role();
  IF NOT (v_caller_role IN ('holding_admin', 'marketing_sales') OR public.is_majority_director()) THEN
    RAISE EXCEPTION 'Hanya Admin, Direktur Mayoritas, atau Marketing/Sales yang dapat membuat akun portal klien.';
  END IF;

  v_clean_auth_email := lower(trim(p_auth_email));
  v_clean_display_email := lower(trim(p_display_email));

  IF v_clean_auth_email = '' OR length(trim(coalesce(p_password, ''))) < 6 THEN
    RAISE EXCEPTION 'Email login dan password minimal 6 karakter wajib diisi.';
  END IF;

  SELECT id INTO v_user_id FROM auth.users WHERE lower(email) = v_clean_auth_email LIMIT 1;
  IF v_user_id IS NOT NULL THEN
    RAISE EXCEPTION 'Email portal klien (%) sudah terdaftar.', v_clean_display_email;
  END IF;

  v_user_id := gen_random_uuid();
  v_encrypted_pw := crypt(p_password, gen_salt('bf'));

  INSERT INTO auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    raw_app_meta_data,
    raw_user_meta_data,
    created_at,
    updated_at,
    confirmation_token,
    email_change,
    email_change_token_new,
    recovery_token
  ) VALUES (
    '00000000-0000-0000-0000-000000000000',
    v_user_id,
    'authenticated',
    'authenticated',
    v_clean_auth_email,
    v_encrypted_pw,
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('name', coalesce(nullif(trim(p_client_name), ''), 'Client'), 'app_role', 'client'),
    now(),
    now(),
    '',
    '',
    '',
    ''
  );

  INSERT INTO auth.identities (
    id,
    user_id,
    identity_data,
    provider,
    provider_id,
    last_sign_in_at,
    created_at,
    updated_at
  ) VALUES (
    gen_random_uuid(),
    v_user_id,
    jsonb_build_object('sub', v_user_id::text, 'email', v_clean_auth_email),
    'email',
    v_user_id::text,
    now(),
    now(),
    now()
  );

  INSERT INTO public.employee_profiles (
    id,
    email,
    name,
    app_role,
    account_id,
    is_approved,
    has_signed_nda
  ) VALUES (
    v_user_id,
    v_clean_display_email,
    coalesce(nullif(trim(p_client_name), ''), 'Client'),
    'client',
    p_account_id,
    true,
    true
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    name = EXCLUDED.name,
    app_role = 'client',
    account_id = p_account_id,
    is_approved = true,
    has_signed_nda = true;

  UPDATE public.accounts
  SET portal_email = v_clean_display_email,
      updated_at = now()
  WHERE id = p_account_id;

  RETURN jsonb_build_object(
    'user_id', v_user_id,
    'portal_email', v_clean_display_email,
    'auth_email', v_clean_auth_email
  );
END;
$$;

-- 4. RPC: Hapus klien dari CRM beserta akun login Client Portal terkait
CREATE OR REPLACE FUNCTION public.delete_client_account(p_account_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_caller_role text;
  v_client_ids uuid[];
BEGIN
  v_caller_role := public.current_app_role();
  IF NOT (v_caller_role IN ('holding_admin', 'marketing_sales') OR public.is_majority_director()) THEN
    RAISE EXCEPTION 'Anda tidak memiliki izin menghapus klien.';
  END IF;

  SELECT array_agg(id) INTO v_client_ids
  FROM public.employee_profiles
  WHERE account_id = p_account_id AND app_role = 'client';

  DELETE FROM public.accounts WHERE id = p_account_id;

  IF v_client_ids IS NOT NULL AND array_length(v_client_ids, 1) > 0 THEN
    DELETE FROM public.employee_profiles WHERE id = ANY(v_client_ids);
    DELETE FROM auth.users WHERE id = ANY(v_client_ids);
  END IF;
END;
$$;
