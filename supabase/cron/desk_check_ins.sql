-- Trading Desk WORK-9 check-ins (docs/desk/ARCHITECTURE.md §1). Moved here from
-- blackout-clock's supabase/cron/deskhq_check_ins.sql on 2026-12-15, when the desk
-- moved into this site. The desk_* tables and functions were created by blackout-clock's
-- migrations (2026111*_deskhq*.sql) in the same Supabase project and stay there.
--
-- NOT a migration: run by hand against the live project after substituting
-- <FT_HOST> (prop-firm-newsletter.vercel.app) and <DESK_JOB_SECRET_VALUE> (DESK_JOB_SECRET
-- in Vercel / site/.env.local). Never commit the value.
--
-- Ticks every minute, but only calls the route while some open session's check-in
-- is due, so a quiet floor costs one SQL check a minute and no function invocations.
-- The job name stays deskhq-check-ins-tick so re-running replaces the old job.
select cron.unschedule('deskhq-check-ins-tick') where exists (select 1 from cron.job where jobname = 'deskhq-check-ins-tick');
select cron.schedule('deskhq-check-ins-tick', '* * * * *', $cmd$
  select net.http_post(
    url := 'https://<FT_HOST>/api/desk/check-ins',
    headers := jsonb_build_object('x-job-secret', '<DESK_JOB_SECRET_VALUE>', 'Content-Type', 'application/json'),
    timeout_milliseconds := 30000
  )
  where exists (select 1 from public.desk_session where stopped_at is null and next_check_at <= now());
$cmd$);
