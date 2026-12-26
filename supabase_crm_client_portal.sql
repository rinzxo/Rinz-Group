-- ============================================================================
-- RINZ GROUP CRM - AUTO-PROVISION & EDIT PORTAL KLIEN (@client.rinzgroup), HAPUS KLIEN & EDIT KATALOG
-- Aman dijalankan berulang kali (idempotent).
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Pastikan kolom portal_email & business_asset_id ada pada tabel accounts
ALTER TABLE public.accounts
  ADD COLUMN IF NOT EXISTS portal_email text NOT NULL DEFAULT '';

ALTER TABLE public.accounts
  ADD COLUMN IF NOT EXISTS business_asset_id uuid REFERENCES public.business_assets(id) ON DELETE SET NULL;

-- 2. Pastikan holding_admin, marketing_sales & Direktur Mayoritas bisa CRUD penuh pada service_catalog & accounts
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

DROP POLICY IF EXISTS "accounts_crm_update" ON public.accounts;
CREATE POLICY "accounts_crm_update" ON public.accounts
  FOR UPDATE USING (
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

-- 3. RPC: Buat ATAU Perbarui (Edit Email / Reset Password) akun login Client Portal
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
  v_existing_user_id uuid;
  v_conflict_user_id uuid;
  v_user_id uuid;
  v_clean_auth_email text;
  v_clean_display_email text;
  v_clean_pw text;
  v_encrypted_pw text;
  v_clean_name text;
BEGIN
  v_caller_role := public.current_app_role();
  IF NOT (v_caller_role IN ('holding_admin', 'marketing_sales') OR public.is_majority_director()) THEN
    RAISE EXCEPTION 'Hanya Admin, Direktur Mayoritas, atau Marketing/Sales yang dapat mengelola akun portal klien.';
  END IF;

  v_clean_auth_email := lower(trim(coalesce(p_auth_email, '')));
  v_clean_display_email := lower(trim(coalesce(p_display_email, '')));
  v_clean_pw := trim(coalesce(p_password, ''));
  v_clean_name := coalesce(nullif(trim(coalesce(p_client_name, '')), ''), 'Client');

  IF v_clean_auth_email = '' THEN
    RAISE EXCEPTION 'Email login portal klien wajib diisi.';
  END IF;

  -- Cek apakah klien ini sudah punya akun portal (mode EDIT / RESET PASSWORD)
  SELECT id INTO v_existing_user_id
  FROM public.employee_profiles
  WHERE account_id = p_account_id AND app_role = 'client'
  LIMIT 1;

  IF v_existing_user_id IS NOT NULL THEN
    -- Pastikan email baru tidak bentrok dengan user lain
    SELECT id INTO v_conflict_user_id
    FROM auth.users
    WHERE lower(email) = v_clean_auth_email AND id <> v_existing_user_id
    LIMIT 1;

    IF v_conflict_user_id IS NOT NULL THEN
      RAISE EXCEPTION 'Email portal klien (%) sudah dipakai akun lain.', v_clean_display_email;
    END IF;

    IF v_clean_pw <> '' THEN
      IF length(v_clean_pw) < 6 THEN
        RAISE EXCEPTION 'Password baru minimal 6 karakter.';
      END IF;
      v_encrypted_pw := crypt(v_clean_pw, gen_salt('bf'));
      UPDATE auth.users
      SET email = v_clean_auth_email,
          encrypted_password = v_encrypted_pw,
          raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object('name', v_clean_name, 'app_role', 'client'),
          updated_at = now()
      WHERE id = v_existing_user_id;
    ELSE
      UPDATE auth.users
      SET email = v_clean_auth_email,
          raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object('name', v_clean_name, 'app_role', 'client'),
          updated_at = now()
      WHERE id = v_existing_user_id;
    END IF;

    UPDATE auth.identities
    SET identity_data = coalesce(identity_data, '{}'::jsonb) || jsonb_build_object('email', v_clean_auth_email),
        updated_at = now()
    WHERE user_id = v_existing_user_id AND provider = 'email';

    UPDATE public.employee_profiles
    SET email = v_clean_display_email,
        name = v_clean_name,
        is_approved = true,
        nda_signed_at = coalesce(nda_signed_at, now())
    WHERE id = v_existing_user_id;

    UPDATE public.accounts
    SET portal_email = v_clean_display_email,
        updated_at = now()
    WHERE id = p_account_id;

    RETURN jsonb_build_object(
      'user_id', v_existing_user_id,
      'portal_email', v_clean_display_email,
      'auth_email', v_clean_auth_email,
      'mode', 'updated'
    );
  END IF;

  -- Mode CREATE baru
  IF length(v_clean_pw) < 6 THEN
    RAISE EXCEPTION 'Password awal minimal 6 karakter wajib diisi.';
  END IF;

  SELECT id INTO v_conflict_user_id FROM auth.users WHERE lower(email) = v_clean_auth_email LIMIT 1;
  IF v_conflict_user_id IS NOT NULL THEN
    RAISE EXCEPTION 'Email portal klien (%) sudah terdaftar.', v_clean_display_email;
  END IF;

  v_user_id := gen_random_uuid();
  v_encrypted_pw := crypt(v_clean_pw, gen_salt('bf'));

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
    jsonb_build_object('name', v_clean_name, 'app_role', 'client'),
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
    nda_signed_at
  ) VALUES (
    v_user_id,
    v_clean_display_email,
    v_clean_name,
    'client',
    p_account_id,
    true,
    now()
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    name = EXCLUDED.name,
    app_role = 'client',
    account_id = p_account_id,
    is_approved = true,
    nda_signed_at = coalesce(public.employee_profiles.nda_signed_at, now());

  UPDATE public.accounts
  SET portal_email = v_clean_display_email,
      updated_at = now()
  WHERE id = p_account_id;

  RETURN jsonb_build_object(
    'user_id', v_user_id,
    'portal_email', v_clean_display_email,
    'auth_email', v_clean_auth_email,
    'mode', 'created'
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
