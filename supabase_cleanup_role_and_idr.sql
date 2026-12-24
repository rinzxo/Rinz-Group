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
