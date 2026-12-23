import type { Contract } from './contract';
import { PdfRenderer } from './pdf-renderer';

export class ContractExporter {
  async export(contract: Contract): Promise<{ fileName: string; content: Uint8Array }> {
    const renderer = new PdfRenderer({ format: 'A4' });
    try {
      const watermark = contract.status === 'signed' ? '' : '<div class="watermark">PROJET</div>';
      const content = await renderer.render(`${watermark}<h1>${contract.title}</h1>`);
      return { fileName: `${contract.id}.pdf`, content };
    } finally {
      await renderer.close();
    }
  }
}
