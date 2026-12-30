-- How far and how long people read, what they press next, and phone or computer,
-- for /admin/analytics/insights. Run once in Supabase → SQL Editor; safe to run
-- again. Views counted before this keep empty values: it was never recorded.
begin;

alter table public.blog_views
  add column if not exists view_key     uuid,      -- random, made by the page for this one visit
  add column if not exists device       text check (device in ('mobile', 'tablet', 'desktop')),
  add column if not exists read_percent smallint check (read_percent between 0 and 100),
  add column if not exists read_seconds integer check (read_seconds >= 0);
create unique index if not exists blog_views_key_idx on public.blog_views (view_key);

-- One row for each kind of place a visit went on to, such as YouTube or the shop.
create table if not exists public.blog_clicks (
  id         bigint generated always as identity primary key,
  view_id    bigint not null references public.blog_views (id) on delete cascade,
  target     text not null,
  clicked_at timestamptz not null default now(),
  unique (view_id, target)
);
create index if not exists blog_clicks_time_idx on public.blog_clicks (clicked_at);

-- Only the site's server reads or writes it: no policies, and no rights for visitors.
alter table public.blog_clicks enable row level security;
revoke all on public.blog_clicks from public, anon, authenticated;
grant all on public.blog_clicks to service_role;

commit;
notify pgrst, 'reload schema';
