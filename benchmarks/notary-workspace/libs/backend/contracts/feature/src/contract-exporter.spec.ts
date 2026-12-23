import { ContractExporter } from './contract-exporter';
import { PdfRenderer } from './pdf-renderer';
import { createContract } from './testing/contracts.repository.fake';

jest.mock('./pdf-renderer');

const PdfRendererMock = PdfRenderer as jest.MockedClass<typeof PdfRenderer>;

describe('ContractExporter', () => {
  const render = jest.fn();
  const close = jest.fn();

  beforeEach(() => {
    render.mockReset().mockResolvedValue(new Uint8Array([1, 2]));
    close.mockReset().mockResolvedValue(undefined);
    PdfRendererMock.mockClear();
    PdfRendererMock.mockImplementation(() => ({ render, close }) as unknown as PdfRenderer);
  });

  it('exports in A4', async () => {
    const result = await new ContractExporter().export(createContract());

    expect(PdfRendererMock).toHaveBeenCalledWith({ format: 'A4' });
    expect(result).toEqual({ fileName: 'c1.pdf', content: new Uint8Array([1, 2]) });
  });

  it('adds a watermark to drafts', async () => {
    await new ContractExporter().export(createContract({ status: 'draft' }));

    expect(render).toHaveBeenCalledWith(expect.stringContaining('PROJET'));
  });

  it('does not add a watermark to signed contracts', async () => {
    await new ContractExporter().export(createContract({ status: 'signed' }));

    expect(render).toHaveBeenCalledWith(expect.not.stringContaining('PROJET'));
  });

  it('closes the renderer even on failure', async () => {
    render.mockRejectedValue(new Error('crash'));

    await expect(new ContractExporter().export(createContract())).rejects.toThrow('crash');
    expect(close).toHaveBeenCalledTimes(1);
  });
});
