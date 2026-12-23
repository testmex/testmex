export class PdfRenderer {
  constructor(private readonly _options: { format: 'A4' | 'A3' }) {}

  async render(html: string): Promise<Uint8Array> {
    throw new Error(`No browser to render ${html.length} characters in ${this._options.format}`);
  }

  async close(): Promise<void> {
    throw new Error('No browser to close');
  }
}
