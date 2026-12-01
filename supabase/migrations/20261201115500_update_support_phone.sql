-- Migration: Update default support_phone in app_settings
-- Date: 2026-12-01

INSERT INTO public.app_settings (setting_key, setting_value, updated_at)
VALUES ('support_phone', '+91 79953 79169', NOW())
ON CONFLICT (setting_key) DO UPDATE
SET setting_value = EXCLUDED.setting_value,
    updated_at = NOW()
WHERE public.app_settings.setting_value = '+91 98765 43210'
   OR public.app_settings.setting_value = '';
