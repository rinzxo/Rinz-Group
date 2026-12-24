-- ============================================================================
-- RINZ GROUP - NATIVE PUSH NOTIFICATION TOKEN (FCM ANDROID / IOS)
-- Aman dijalankan berulang kali (idempotent).
-- ============================================================================

ALTER TABLE public.employee_profiles
ADD COLUMN IF NOT EXISTS fcm_token text;

CREATE INDEX IF NOT EXISTS idx_employee_profiles_fcm_token
ON public.employee_profiles (fcm_token)
WHERE fcm_token IS NOT NULL;
