import { useEffect, useEffectEvent, useState } from "react";
import { errorMessage } from "@/features/player/format";

export type AsyncResource<T> =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; data: T };

type Result<T> = { key: string; version: number; value: AsyncResource<T> };

/**
 * key가 바뀔 때마다 load로 데이터를 불러옵니다. key가 null이면 불러오지 않습니다.
 * reload를 부르면 다시 불러오고, 그동안 이전 데이터를 그대로 보여 줍니다(버튼을 누른 뒤 깜빡이지 않게).
 */
export function useAsyncResource<T>(
  key: string | null,
  load: () => Promise<T>,
): [AsyncResource<T>, () => void] {
  const [result, setResult] = useState<Result<T> | null>(null);
  const [version, setVersion] = useState(0);
  const runLoad = useEffectEvent(load);

  useEffect(() => {
    if (key === null) return;
    let ignore = false;
    runLoad().then(
      (data) => {
        if (!ignore) {
          setResult({ key, version, value: { status: "ready", data } });
        }
      },
      (error: unknown) => {
        if (!ignore) {
          setResult({
            key,
            version,
            value: { status: "error", message: errorMessage(error) },
          });
        }
      },
    );
    return () => {
      ignore = true;
    };
  }, [key, version]);

  const resource: AsyncResource<T> =
    result && result.key === key ? result.value : { status: "loading" };

  return [resource, () => setVersion((current) => current + 1)];
}
