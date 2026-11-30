-- Migration: Add rejection_reason and admin_notes to delivery_partners, and update set_delivery_partner_status RPC
ALTER TABLE public.delivery_partners 
ADD COLUMN IF NOT EXISTS rejection_reason TEXT,
ADD COLUMN IF NOT EXISTS admin_notes TEXT;

CREATE OR REPLACE FUNCTION public.set_delivery_partner_status(
  p_partner_id UUID,
  p_status public.delivery_partner_status,
  p_rejection_reason TEXT
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF (public.current_user_role() <> 'admin'::public.app_role) AND (auth.role() <> 'service_role') THEN
    RAISE EXCEPTION 'Only admins can approve or reject delivery partners';
  END IF;

  -- Authorize profile status / role changes
  PERFORM set_config('app.allow_sensitive_profile_update', 'true', true);

  UPDATE public.delivery_partners
  SET status = p_status,
      rejection_reason = CASE 
        WHEN p_status = 'rejected' THEN COALESCE(p_rejection_reason, rejection_reason)
        WHEN p_status = 'approved' THEN NULL
        ELSE rejection_reason 
      END,
      updated_at = NOW()
  WHERE id = p_partner_id;

  IF p_status = 'approved' THEN
    UPDATE public.profiles
    SET role = 'delivery'::public.app_role, is_active = TRUE
    WHERE id = p_partner_id;
  ELSIF p_status = 'rejected' OR p_status = 'suspended' THEN
    UPDATE public.profiles
    SET is_active = FALSE
    WHERE id = p_partner_id;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.set_delivery_partner_status(
  p_partner_id UUID,
  p_status public.delivery_partner_status
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  PERFORM public.set_delivery_partner_status(p_partner_id, p_status, NULL::TEXT);
END;
$$;
