-- Public, column-whitelisted read view for the QR-code /items/:sku lookup page.
-- Consumed by anon (logged-out scanners: staff in a fresh tab, or customers) and by
-- authenticated (who could use it too, though staff actually use the richer
-- inventory_item query via useInventoryItemBySku instead).
--
-- Security model: this view is owned by the migration-runner role, and Postgres views
-- default to security_invoker = false (explicit below) -- the view runs with the OWNER's
-- privileges, not the caller's, so it bypasses RLS on the base tables entirely. anon/
-- authenticated are granted SELECT on this view ONLY, never on inventory_item,
-- part_catalog, donor_vehicle, or vehicle_application directly. The column list below is
-- the entire security boundary for what an anonymous scanner can see -- do not widen it
-- without going back through the same review as this migration.
--
-- Deliberately excluded, and why:
--   inventory_item.shelf_location   -- internal warehouse location, not for walk-in public
--   inventory_item.test_notes       -- internal staff notes
--   inventory_item.paired_set_ref   -- internal cross-reference
--   inventory_item.created_by       -- internal staff identity
--   inventory_item.id / part_catalog_id / donor_vehicle_id  -- internal PKs/FKs, not needed
--     by the public page (it looks up by sku)
--   donor_vehicle.*  (entirely) -- vin, rc_number, purchase_price, purchase_date,
--     scrap_cert_ref, odometer, scrap_value, source, photos (car-photos bucket),
--     created_by, tag_code -- all internal-only; only vehicle_application (fitment) passes
--     through, via a join used purely to reach vehicle_application, never selected itself
create or replace view public.public_item_lookup
with (security_invoker = false)
as
select
  ii.sku,
  ii.item_name,
  ii.part_number,
  ii.condition_grade,
  ii.tested,
  ii.price,
  ii.status,
  ii.quantity,
  ii.photos,
  pc.part_type,
  pc.category,
  pc.primary_oem_number,
  pc.description  as part_description,
  pc.side,
  va.make,
  va.model,
  va.variant,
  va.generation_code,
  va.year_from,
  va.year_to,
  va.body_style
from public.inventory_item ii
left join public.part_catalog pc on pc.id = ii.part_catalog_id
left join public.donor_vehicle dv on dv.id = ii.donor_vehicle_id
left join public.vehicle_application va on va.id = dv.vehicle_application_id;

comment on view public.public_item_lookup is
  'Public, column-whitelisted read view backing the unauthenticated /items/:sku QR-scan page. '
  'Owned by the migration-runner role; security_invoker=false means it runs with the owner''s '
  'privileges and bypasses RLS on inventory_item/part_catalog/donor_vehicle/vehicle_application. '
  'anon and authenticated are granted SELECT on this view only -- never on the base tables. '
  'Column list is the full security boundary for anonymous viewers: do not add donor_vehicle '
  'columns (vin, rc_number, purchase_price, purchase_date, scrap_cert_ref, odometer, '
  'scrap_value, source, photos, created_by, tag_code) or inventory_item.shelf_location / '
  'test_notes / paired_set_ref / created_by without a fresh security review.';

-- Supabase projects normally already grant USAGE on public to anon at project creation;
-- this is idempotent (no error if already granted) and defensive against that not being
-- the case in this particular project.
grant usage on schema public to anon;

grant select on public.public_item_lookup to anon, authenticated;
