import { UploadQueue } from './upload-queue';

describe('UploadQueue', () => {
  it('reports progress until it is done', (done) => {
    const progress: number[] = [];
    const queue = new UploadQueue(async () => {});

    queue.on('progress', (value) => progress.push(value));
    queue.on('done', () => {
      try {
        expect(progress).toEqual([33, 67, 100]);
        done();
      } catch (error) {
        done(error);
      }
    });

    void queue.process(['a', 'b', 'c']);
  });

  it('stops at the first failure', (done) => {
    const upload = jest.fn(async (file: string) => {
      if (file === 'b') {
        throw new Error('network');
      }
    });
    const queue = new UploadQueue(upload);

    queue.once('failed', (error) => {
      expect(error.message).toBe('network');
      expect(upload.mock.calls).toEqual([['a'], ['b']]);
      done();
    });

    void queue.process(['a', 'b', 'c']);
  });
});
