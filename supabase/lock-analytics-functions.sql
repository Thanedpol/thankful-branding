-- The analytics functions run with their owner's rights and Postgres lets everyone
-- call a new function, so visitors could read the blog's view counts through the API.
-- Only the site's own server (service_role) needs them. Safe to run again.
do $$
declare f regprocedure;
begin
  for f in
    select p.oid::regprocedure from pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.prosecdef
      and p.proname ~ '^(blog_view|blog_range_totals|blog_top_posts)'
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
