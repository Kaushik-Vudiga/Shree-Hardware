// Time out even if a future transport ignores cancellation. A late response has
// no path back to settlement. Only a subsequent authenticated lookup may finish.
export async function providerCall<T>(
  run: (signal: AbortSignal) => Promise<T>,
  limit = 10000,
): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new Error('Provider deadline exceeded'));
    }, limit);
  });
  try {
    return await Promise.race([run(controller.signal), deadline]);
  } finally {
    clearTimeout(timer);
  }
}
