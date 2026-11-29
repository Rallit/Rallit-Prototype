-- pg_cron 실행 기록 정리 작업입니다.
-- pg_cron은 실행 기록(cron.job_run_details)을 자동으로 지우지 않아, 5분마다 도는 rallit-mock-bot이 생기면
-- 하루 300건 남짓 쌓입니다. 매일 04:10 UTC(서울 13:10)에 7일보다 오래된 실행 기록만 지웁니다.
-- 지우는 대상은 pg_cron 실행 기록뿐이고 사용자 데이터는 지우지 않습니다.
-- 끄는 방법: select cron.unschedule('rallit-cron-log-cleanup');
select cron.schedule(
  'rallit-cron-log-cleanup',
  '10 4 * * *',
  $job$delete from cron.job_run_details where end_time < now() - interval '7 days'$job$
);
