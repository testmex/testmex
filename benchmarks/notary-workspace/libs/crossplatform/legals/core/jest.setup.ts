import { isEuros } from './src/testing/matchers';

expect.extend({ isEuros });

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace jest {
    interface Matchers<R> {
      isEuros(amount: number): R;
    }
  }
}
