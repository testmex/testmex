import { EventEmitter } from 'node:events';

export class UploadQueue extends EventEmitter<{ progress: [number]; done: []; failed: [Error] }> {
  constructor(private readonly _upload: (file: string) => Promise<void>) {
    super();
  }

  async process(files: string[]): Promise<void> {
    for (const [index, file] of files.entries()) {
      try {
        await this._upload(file);
        this.emit('progress', Math.round(((index + 1) / files.length) * 100));
      } catch (error) {
        this.emit('failed', error as Error);
        return;
      }
    }
    this.emit('done');
  }
}
