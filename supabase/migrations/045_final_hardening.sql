-- ============================================================
-- Migration 045 — Final hardening: FK constraints, indexes, policies
-- ============================================================

-- 1. FIX DEALS FOREIGN KEYS — add ON DELETE behavior
-- stage_id: RESTRICT (cannot delete stage with deals)
-- contact_id: SET NULL (preserve order history)
DROP POLICY IF EXISTS deals_super_admin_all ON public.deals;
ALTER TABLE public.deals DROP CONSTRAINT IF EXISTS deals_stage_id_fkey;
ALTER TABLE public.deals DROP CONSTRAINT IF EXISTS deals_contact_id_fkey;
ALTER TABLE public.deals ADD CONSTRAINT deals_stage_id_fkey
  FOREIGN KEY (stage_id) REFERENCES public.pipeline_stages(id) ON DELETE RESTRICT;
ALTER TABLE public.deals ADD CONSTRAINT deals_contact_id_fkey
  FOREIGN KEY (contact_id) REFERENCES public.contacts(id) ON DELETE SET NULL;
-- Make contact_id nullable to match full_schema_and_seed
ALTER TABLE public.deals ALTER COLUMN contact_id DROP NOT NULL;

-- 2. ADD MISSING FOREIGN KEY INDEXES
-- contact_custom_values
CREATE INDEX IF NOT EXISTS idx_contact_custom_values_contact ON public.contact_custom_values(contact_id);
CREATE INDEX IF NOT EXISTS idx_contact_custom_values_field ON public.contact_custom_values(custom_field_id);
-- contact_notes
CREATE INDEX IF NOT EXISTS idx_contact_notes_contact ON public.contact_notes(contact_id);
CREATE INDEX IF NOT EXISTS idx_contact_notes_user ON public.contact_notes(user_id);
-- deals (additional)
CREATE INDEX IF NOT EXISTS idx_deals_stage ON public.deals(stage_id);
CREATE INDEX IF NOT EXISTS idx_deals_contact ON public.deals(contact_id);
CREATE INDEX IF NOT EXISTS idx_deals_conversation ON public.deals(conversation_id);
-- broadcast_recipients
CREATE INDEX IF NOT EXISTS idx_broadcast_recipients_contact ON public.broadcast_recipients(contact_id);
-- flow_runs
CREATE INDEX IF NOT EXISTS idx_flow_runs_contact ON public.flow_runs(contact_id);
CREATE INDEX IF NOT EXISTS idx_flow_runs_conversation ON public.flow_runs(conversation_id);
-- notifications
CREATE INDEX IF NOT EXISTS idx_notifications_conversation ON public.notifications(conversation_id);
CREATE INDEX IF NOT EXISTS idx_notifications_contact ON public.notifications(contact_id);
CREATE INDEX IF NOT EXISTS idx_notifications_actor ON public.notifications(actor_user_id);
-- order_items
CREATE INDEX IF NOT EXISTS idx_order_items_menu_item ON public.order_items(menu_item_id);
-- whatsapp_processed_messages
CREATE INDEX IF NOT EXISTS idx_whatsapp_processed_account ON public.whatsapp_processed_messages(account_id);

-- 3. SUPER ADMIN BYPASS POLICIES
-- quick_replies
DROP POLICY IF EXISTS quick_replies_super_admin_all ON public.quick_replies;
CREATE POLICY quick_replies_super_admin_all ON public.quick_replies FOR ALL
  USING (public.is_super_admin());
-- account_branding (already defined in 040, just ensuring)
DROP POLICY IF EXISTS account_branding_super_admin_all ON public.account_branding;
CREATE POLICY account_branding_super_admin_all ON public.account_branding FOR ALL
  USING (public.is_super_admin());
-- api_keys
DROP POLICY IF EXISTS api_keys_super_admin_all ON public.api_keys;
CREATE POLICY api_keys_super_admin_all ON public.api_keys FOR ALL
  USING (public.is_super_admin());
-- webhook_endpoints
DROP POLICY IF EXISTS webhook_endpoints_super_admin_all ON public.webhook_endpoints;
CREATE POLICY webhook_endpoints_super_admin_all ON public.webhook_endpoints FOR ALL
  USING (public.is_super_admin());
-- notifications
DROP POLICY IF EXISTS notifications_super_admin_all ON public.notifications;
CREATE POLICY notifications_super_admin_all ON public.notifications FOR ALL
  USING (public.is_super_admin());

-- 4. ADD missing updated_at triggers (existing function is defined in 001)
DROP TRIGGER IF EXISTS set_updated_at ON public.delivery_areas;
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.delivery_areas
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS set_updated_at ON public.business_hours;
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.business_hours
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS set_updated_at ON public.quick_replies;
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.quick_replies
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();