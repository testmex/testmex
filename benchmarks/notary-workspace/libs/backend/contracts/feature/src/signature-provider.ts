import { retry } from '@notary/shared-util';

export interface SignatureClient {
  createRequest(args: { title: string; signers: string[] }): Promise<{ requestId: string }>;
}

export class SignatureUnavailableError extends Error {}

export async function requestSignature(client: SignatureClient, args: { title: string; signers: string[] }) {
  if (args.signers.length === 0) {
    throw new Error('At least one signer is required');
  }
  try {
    return await retry(() => client.createRequest(args), { attempts: 3, delay: 1 });
  } catch (error) {
    throw new SignatureUnavailableError('Signature provider is down', { cause: error });
  }
}
