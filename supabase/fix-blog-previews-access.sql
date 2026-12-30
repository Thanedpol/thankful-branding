-- Closes the "Security Definer View" alert on public.blog_previews.
--
-- The old view ran with its owner's rights and visitors held write permission on
-- it, so anyone with the site's public key could change or delete posts through
-- it. Now the view runs with the visitor's own rights and reads from a function,
-- which cannot be written through. The function lives in a schema the API does not
-- serve and returns only the preview columns of posts that are already out, so a
-- members-only post still shows its title and excerpt but never its body.
--
-- All or nothing, and safe to run again.
begin;

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated, service_role;

create or replace function private.blog_preview_rows()
returns table (
  id uuid, slug text, title text, excerpt text, cover_image_url text, tags text[],
  is_public boolean, published_at timestamptz, created_at timestamptz
)
language sql stable security definer set search_path = '' as $$
  select p.id, p.slug, p.title, p.excerpt, p.cover_image_url, p.tags,
         p.is_public, p.published_at, p.created_at
  from public.blog_posts p
  where p.status = 'published' and (p.published_at is null or p.published_at <= now());
$$;
revoke all on function private.blog_preview_rows() from public;
grant execute on function private.blog_preview_rows() to anon, authenticated, service_role;

drop view if exists public.blog_previews;
create view public.blog_previews with (security_invoker = true) as
  select * from private.blog_preview_rows();
revoke all on public.blog_previews from public, anon, authenticated;
grant select on public.blog_previews to anon, authenticated, service_role;

commit;
notify pgrst, 'reload schema';
