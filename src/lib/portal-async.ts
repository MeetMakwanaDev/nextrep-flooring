const DEFAULT_PORTAL_DATA_TIMEOUT_MS = 10000;
const PORTAL_DATA_TIMEOUT = Symbol("portal_data_timeout");

export function getPortalAsyncErrorMessage(error: unknown, fallback: string) {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "string" && error.trim()) return error.trim();
  return fallback;
}

export async function withPortalDataTimeout<T>(
  promise: PromiseLike<T>,
  label: string,
  timeoutMs = DEFAULT_PORTAL_DATA_TIMEOUT_MS
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | null = null;

  try {
    const result = await Promise.race<T | typeof PORTAL_DATA_TIMEOUT>([
      Promise.resolve(promise),
      new Promise<typeof PORTAL_DATA_TIMEOUT>((resolve) => {
        timer = setTimeout(() => resolve(PORTAL_DATA_TIMEOUT), timeoutMs);
      }),
    ]);

    if (result === PORTAL_DATA_TIMEOUT) {
      throw new Error(`${label} took too long to respond. Try refreshing the page.`);
    }

    return result;
  } finally {
    if (timer !== null) clearTimeout(timer);
  }
}
