export interface ScanResult {
  isClean: boolean;
  threats: string[];
}

export async function scan(url: string, { signal }: { signal?: AbortSignal } = {}): Promise<ScanResult> {
  const response = await fetch('https://antivirus.test/scan', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ url }),
    signal,
  });
  if (!response.ok) {
    throw new Error(`Antivirus answered ${response.status}`);
  }
  const { threats = [] } = (await response.json()) as { threats?: string[] };
  return { isClean: threats.length === 0, threats };
}
