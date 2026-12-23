import { config } from './config';

export function getStorageUrl(name: string): string {
  const protocol = config.bucket.endsWith('-dev') ? 'file' : 'gs';
  return `${protocol}://${config.bucket}/${name}`;
}
