-- 매일 정리 작업(rallit-cron-log-cleanup)이 봇 기록도 함께 지우게 합니다.
-- 지우는 대상은 7일보다 오래된 pg_cron 실행 기록(cron.job_run_details)과 시드 플레이어 봇의 기록
-- (private.bot_failures, private.bot_offer_skips)뿐이고, 사용자 데이터는 지우지 않습니다.
-- 끄는 방법: select cron.unschedule('rallit-cron-log-cleanup');

create function private.cleanup_logs()
returns jsonb
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_cron_runs integer;
  v_bot_failures integer;
  v_offer_skips integer;
begin
  delete from cron.job_run_details where end_time < now() - interval '7 days';
  get diagnostics v_cron_runs = row_count;
  delete from private.bot_failures where failed_at < now() - interval '7 days';
  get diagnostics v_bot_failures = row_count;
  delete from private.bot_offer_skips where day < (now() at time zone 'Asia/Seoul')::date - 7;
  get diagnostics v_offer_skips = row_count;
  return jsonb_build_object(
    'cron_runs', v_cron_runs,
    'bot_failures', v_bot_failures,
    'offer_skips', v_offer_skips
  );
end;
$$;

revoke execute on function private.cleanup_logs() from public, anon, authenticated;

-- 매일 04:10 UTC(서울 13:10). 같은 이름의 작업을 다시 등록하면 명령만 바뀌고 하나만 남습니다.
select cron.schedule(
  'rallit-cron-log-cleanup',
  '10 4 * * *',
  'select private.cleanup_logs()'
);
