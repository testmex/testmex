import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { config } from './config';

export class FileTooLargeError extends Error {}

export class FileStorage {
  constructor(private readonly _root: string) {}

  async save(name: string, content: string): Promise<string> {
    if (content.length > config.maxSize) {
      throw new FileTooLargeError(`${name} is larger than ${config.maxSize}`);
    }
    const path = join(this._root, config.bucket, name);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, content);
    return path;
  }

  async read(name: string): Promise<string | null> {
    try {
      return await readFile(join(this._root, config.bucket, name), 'utf8');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        return null;
      }
      throw error;
    }
  }
}
