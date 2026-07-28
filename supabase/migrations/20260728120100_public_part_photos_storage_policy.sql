-- Lets anon (unauthenticated) read part photos referenced from the public item-lookup
-- page (usePublicItemBySku -> public_item_lookup.photos -> getSignedPhotoUrls('part-photos', ...)).
-- Scoped strictly to the part-photos bucket -- car-photos (donor vehicle photos) and every
-- other bucket/table stay exactly as private as they are today. storage.objects already
-- has RLS enabled by default in every Supabase project (Storage requires it); this only
-- adds one new policy, it does not touch or replace any existing authenticated policy on
-- this table.
create policy "anon read part-photos objects"
on storage.objects
for select
to anon
using (bucket_id = 'part-photos');
