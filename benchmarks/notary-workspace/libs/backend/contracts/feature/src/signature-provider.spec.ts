import * as util from '@notary/shared-util';
import { requestSignature, SignatureUnavailableError, type SignatureClient } from './signature-provider';

jest.mock('@notary/shared-util', () => {
  const actual = jest.requireActual('@notary/shared-util');
  return { ...actual, retry: jest.fn(actual.retry) };
});

describe('requestSignature', () => {
  let client: jest.Mocked<SignatureClient>;

  beforeEach(() => {
    client = { createRequest: jest.fn() };
  });

  test('retries', async () => {
    client.createRequest.mockRejectedValueOnce(new Error('timeout')).mockResolvedValueOnce({ requestId: 'r1' });

    expect(await requestSignature(client, { title: 'Vente', signers: ['ada'] })).toEqual({ requestId: 'r1' });
    expect(client.createRequest).toHaveBeenCalledTimes(2);
    expect(util.retry).toHaveBeenCalledWith(expect.any(Function), { attempts: 3, delay: 1 });
  });

  test('wraps the last error', async () => {
    const cause = new Error('timeout');
    client.createRequest.mockRejectedValue(cause);

    const error = await requestSignature(client, { title: 'Vente', signers: ['ada'] }).catch((e) => e);

    expect(error).toBeInstanceOf(SignatureUnavailableError);
    expect(error.cause).toBe(cause);
  });

  test('requires a signer', async () => {
    await expect(requestSignature(client, { title: 'Vente', signers: [] })).rejects.toThrow('At least one signer');
    expect(client.createRequest).not.toHaveBeenCalled();
  });
});
