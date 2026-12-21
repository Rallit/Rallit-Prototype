-- 온보딩 기본프로필(Figma ONB-02)의 닉네임 규칙을 맞춥니다.
-- 1. 기본 닉네임: 미리 정해 둔 꾸밈말과 이름을 조합하고 뒤에 숫자 3자리를 붙입니다. 예: 너그러운테니스공123
--    가장 긴 조합도 12자 이하라 profiles.nickname 검사(한글·영문·숫자 2~12자)를 통과합니다.
-- 2. 중복 확인: 영문 대소문자를 구분하지 않습니다.
-- 함수 내용만 바꾸므로 지금 있는 행과 화면에는 영향이 없습니다.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  adjectives text[] := array[
    '너그러운', '씩씩한', '상냥한', '날쌘', '용감한', '느긋한',
    '반짝이는', '즐거운', '단단한', '부지런한', '유쾌한', '다정한'
  ];
  nouns text[] := array[
    '테니스공', '테니스곰', '라켓', '랠리왕', '스매시', '발리', '서브왕', '코트'
  ];
  candidate text;
  attempt int := 0;
begin
  loop
    attempt := attempt + 1;
    if attempt <= 5 then
      candidate := adjectives[1 + floor(random() * cardinality(adjectives))::int]
        || nouns[1 + floor(random() * cardinality(nouns))::int]
        || floor(random() * 900 + 100)::int;
    else
      candidate := '테니스곰' || substr(replace(new.id::text, '-', ''), 1, 8);
    end if;

    begin
      insert into public.profiles (id, nickname, social_display_name)
      values (
        new.id,
        candidate,
        coalesce(
          new.raw_user_meta_data ->> 'full_name',
          new.raw_user_meta_data ->> 'name',
          new.raw_user_meta_data ->> 'nickname'
        )
      );
      return new;
    exception when unique_violation then
      -- 닉네임이 겹치면 다른 조합으로 다시 시도합니다.
      if attempt > 5 then
        raise;
      end if;
    end;
  end loop;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- 닉네임 중복 확인. 본인이 지금 쓰는 닉네임은 사용 가능으로 봅니다.
-- 사용 가능 여부(true/false)만 돌려줍니다.
create or replace function public.is_nickname_available(nickname text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (
    select 1
    from public.profiles p
    where lower(p.nickname) = lower(is_nickname_available.nickname)
      and p.id <> (select auth.uid())
  );
$$;

revoke execute on function public.is_nickname_available(text) from public, anon;
grant execute on function public.is_nickname_available(text) to authenticated;

-- 대소문자를 무시한 중복 확인이 빠르도록 둔 색인입니다. 중복을 막는 제약은 아닙니다.
create index if not exists profiles_nickname_lower_idx
  on public.profiles (lower(nickname));
