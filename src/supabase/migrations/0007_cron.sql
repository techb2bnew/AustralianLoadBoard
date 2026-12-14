-- =====================================================================
-- 0007: run daily_expiry_check() every day (suspends drivers whose licence has expired).
-- Runs at 16:00 UTC = 02:00 Sydney (AEDT) / 03:00 (AEST). Safe to run more than once.
-- If this fails with "extension pg_cron is not available": Dashboard → Database → Extensions → enable pg_cron, run again.
-- =====================================================================
create extension if not exists pg_cron;

do $$ begin
  perform cron.unschedule('daily-expiry-check') where exists (select 1 from cron.job where jobname = 'daily-expiry-check');
end $$;

select cron.schedule('daily-expiry-check', '0 16 * * *', $$select public.daily_expiry_check()$$);

-- Check later with:  select jobname, schedule, active from cron.job;
--                    select status, start_time, return_message from cron.job_run_details order by start_time desc limit 5;
