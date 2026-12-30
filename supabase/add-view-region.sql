-- Adds the reader's approximate province (Thailand only) to the view log, for
-- the globe on /admin/analytics/insights. Two-digit ISO 3166-2:TH code, e.g.
-- 10 = Bangkok, 50 = Chiang Mai. Safe to run again. Views counted before this
-- keep an empty value: the province was never recorded for them.
alter table public.blog_views add column if not exists region text;
notify pgrst, 'reload schema';
