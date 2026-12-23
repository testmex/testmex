import { type ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from './auth.guard';

describe('AuthGuard', () => {
  it('attaches the user to the request', () => {
    const request = { headers: { 'x-user-id': 'ada' } };

    expect(new AuthGuard().canActivate(createContext(request))).toBe(true);
    expect(request).toHaveProperty('userId', 'ada');
  });

  it('refuses anonymous users', () => {
    expect(() => new AuthGuard().canActivate(createContext({ headers: {} }))).toThrow(UnauthorizedException);
  });

  function createContext(request: object) {
    return { switchToHttp: () => ({ getRequest: () => request }) } as unknown as ExecutionContext;
  }
});
