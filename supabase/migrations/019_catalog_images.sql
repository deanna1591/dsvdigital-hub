-- =====================================================
-- Migration 019: Reward photos
--
-- Catalog items only had an emoji. Admins want to show the actual
-- product, so this adds an optional image_url plus a public bucket
-- to hold the uploads.
--
-- image_url is nullable and the emoji column stays: items without a
-- photo keep rendering their emoji, so nothing breaks and admins can
-- add photos gradually.
-- =====================================================

alter table public.catalog_items
  add column if not exists image_url text;

comment on column public.catalog_items.image_url is
  'Optional product photo. When set, the catalog shows this instead of the emoji. Emoji stays as the fallback.';


-- =====================================================
-- Storage bucket for reward photos
-- =====================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'catalog-images',
  'catalog-images',
  true,                                    -- public read: employees browse the catalog
  3145728,                                 -- 3 MB
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update set
  public             = excluded.public,
  file_size_limit    = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;


-- Anyone signed in can view reward photos
drop policy if exists "catalog images are readable" on storage.objects;
create policy "catalog images are readable"
  on storage.objects for select
  using (bucket_id = 'catalog-images');

-- Only admins can add, replace, or remove them
drop policy if exists "admins upload catalog images" on storage.objects;
create policy "admins upload catalog images"
  on storage.objects for insert
  with check (bucket_id = 'catalog-images' and public.is_admin());

drop policy if exists "admins update catalog images" on storage.objects;
create policy "admins update catalog images"
  on storage.objects for update
  using (bucket_id = 'catalog-images' and public.is_admin());

drop policy if exists "admins delete catalog images" on storage.objects;
create policy "admins delete catalog images"
  on storage.objects for delete
  using (bucket_id = 'catalog-images' and public.is_admin());
