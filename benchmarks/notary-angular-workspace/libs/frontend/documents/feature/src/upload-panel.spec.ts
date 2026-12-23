import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { MAX_SIZE, UploadPanel, type Upload } from './upload-panel';

describe('UploadPanel', () => {
  it('shows the progress', async () => {
    const { finish, fixture, progress, uploaded, uploadFile } = await setup();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();

    await uploadFile();
    expect(screen.getByRole('progressbar')).toHaveAttribute('value', '0');

    progress(40);
    fixture.detectChanges();
    expect(screen.getByRole('progressbar')).toHaveAttribute('value', '40');
    expect(uploaded).not.toHaveBeenCalled();

    await finish.resolve('file-1');
    fixture.detectChanges();
    expect(uploaded).toHaveBeenCalledWith('file-1');
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  });

  it('tells when the upload fails', async () => {
    const { finish, fixture, uploaded, uploadFile } = await setup();
    await uploadFile();

    await finish.reject(new Error('💥'));
    fixture.detectChanges();

    expect(screen.getByRole('alert')).toHaveTextContent("L'envoi a échoué");
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    expect(uploaded).not.toHaveBeenCalled();
  });

  it('refuses big files', async () => {
    const { upload, uploadFile } = await setup();

    await uploadFile({ size: MAX_SIZE + 1 });

    expect(screen.getByRole('alert')).toHaveTextContent('Fichier trop lourd');
    expect(upload).not.toHaveBeenCalled();
  });

  it('accepts files up to the maximum size', async () => {
    const { upload, uploadFile } = await setup();

    await uploadFile({ size: MAX_SIZE });

    expect(upload).toHaveBeenCalledWith(expect.any(File), expect.any(Function));
  });

  async function setup() {
    let resolve!: (id: string) => void;
    let reject!: (error: Error) => void;
    const response = new Promise<string>((_resolve, _reject) => {
      resolve = _resolve;
      reject = _reject;
    });
    const upload = jest.fn<ReturnType<Upload>, Parameters<Upload>>(() => response);
    const uploaded = jest.fn();
    const { fixture } = await render(UploadPanel, { inputs: { upload }, on: { uploaded } });
    const user = userEvent.setup();
    const settle = () => new Promise((_resolve) => setTimeout(_resolve));
    return {
      finish: {
        resolve: async (id: string) => (resolve(id), await settle()),
        reject: async (error: Error) => (reject(error), await settle()),
      },
      fixture,
      progress: (percent: number) => upload.mock.calls[0][1](percent),
      upload,
      uploaded,
      uploadFile: ({ size = 10 } = {}) =>
        user.upload(
          screen.getByLabelText('Fichier'),
          new File(['x'.repeat(size)], 'acte.pdf', { type: 'application/pdf' }),
        ),
    };
  }
});
