export class HttpError extends Error {
  status: number;
  constructor(status: number) {
    super(`HTTP ${status}`);
    this.status = status;
  }
}

/** fetch + JSON with a timeout, cancelled early if the caller's signal aborts */
export async function getJson<T>(url: string, signal?: AbortSignal, timeout = 9000): Promise<T> {
  const ctrl = new AbortController();
  const abort = () => ctrl.abort();
  if (signal?.aborted) abort();
  signal?.addEventListener("abort", abort, { once: true });
  const timer = window.setTimeout(abort, timeout);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new HttpError(res.status);
    return (await res.json()) as T;
  } finally {
    window.clearTimeout(timer);
    signal?.removeEventListener("abort", abort);
  }
}

/**
 * Ask the usual server first. If it fails, or takes longer than `after` ms,
 * bring in the others and use whichever answers.
 */
export function hedge<T>(first: () => Promise<T>, others: () => Promise<T>, after: number): Promise<T> {
  return new Promise((resolve, reject) => {
    let failures = 0;
    let started = false;
    const fail = (err: unknown) => {
      failures += 1;
      if (failures === 2) reject(err);
    };
    const startOthers = () => {
      if (started) return;
      started = true;
      others().then(resolve, fail);
    };
    const timer = window.setTimeout(startOthers, after);
    first().then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        window.clearTimeout(timer);
        startOthers();
        fail(err);
      },
    );
  });
}
