export interface RetryOptions {
  attempts: number;
  delay: number;
  shouldRetry?: (error: unknown) => boolean;
}

export async function retry<T>(
  fn: (attempt: number) => Promise<T>,
  { attempts, delay, shouldRetry = () => true }: RetryOptions,
): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fn(attempt);
    } catch (error) {
      if (attempt >= attempts || !shouldRetry(error)) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, delay * 2 ** (attempt - 1)));
    }
  }
}
