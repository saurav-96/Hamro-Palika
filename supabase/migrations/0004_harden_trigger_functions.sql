-- 0004_harden_trigger_functions.sql
-- Revoke direct RPC execution on SECURITY DEFINER trigger functions from PUBLIC, anon, and authenticated.
-- Triggers continue to execute automatically without direct RPC grants.

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.prevent_profile_privilege_escalation() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.handle_complaint_before_insert() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.handle_complaint_after_insert() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.handle_complaint_response_after_insert() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.handle_announcement_after_write() FROM PUBLIC, anon, authenticated;
