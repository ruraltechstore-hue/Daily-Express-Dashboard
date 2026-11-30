-- Migration: Grant EXECUTE permissions on admin and client RPCs
-- Date: 2026-11-30

-- 1. Delivery Withdrawal Processing & Cash Remittance
GRANT EXECUTE ON FUNCTION public.admin_process_delivery_withdrawal(uuid, text, text, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_remit_rider_cash(uuid, numeric, text) TO authenticated, service_role;

-- 2. Delivery Partner Status Approval / Rejection
GRANT EXECUTE ON FUNCTION public.set_delivery_partner_status(uuid, delivery_partner_status) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.set_delivery_partner_status(uuid, delivery_partner_status, text) TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.set_delivery_partner_status(uuid, delivery_partner_status, text) FROM anon;

-- 3. Subscription Orders Generation
GRANT EXECUTE ON FUNCTION public.admin_generate_subscription_orders(date) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.generate_subscription_orders(date) TO authenticated, service_role;

-- 4. User and Wallet Management
GRANT EXECUTE ON FUNCTION public.create_delivery_user(text, text, text, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.add_wallet_balance(uuid, numeric, text, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.deduct_wallet_balance(uuid, numeric, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.update_user_role(text) TO authenticated, service_role;
