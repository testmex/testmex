import micromatch from 'micromatch';
import type { RelativePath } from '../models/relative-path';
import type { FileSystem, ScanDirectoryOptions } from './file-system';

export class FileSystemFake implements FileSystem {
  private readonly _files = new Map<RelativePath, string>();
  private readonly _modifiedTimes = new Map<RelativePath, number>();

  configure(entries: Record<RelativePath, string>): void {
    this._files.clear();
    for (const [path, content] of Object.entries(entries)) {
      this._files.set(path as RelativePath, content);
    }
  }

  setModifiedTime(path: RelativePath, time: number): void {
    this._modifiedTimes.set(path, time);
  }

  async maybeGetModifiedTime(path: RelativePath): Promise<number | null> {
    return this._files.has(path) ? (this._modifiedTimes.get(path) ?? 0) : null;
  }

  async maybeReadFile(path: RelativePath): Promise<string | null> {
    return this._files.get(path) ?? null;
  }

  async *scanDirectory(
    options?: ScanDirectoryOptions,
  ): AsyncIterable<RelativePath> {
    const root = options?.root;
    const pattern = options?.pattern ?? '**/*';

    for (const file of this._files.keys()) {
      if (root && !file.startsWith(`${root}/`)) {
        continue;
      }

      const pathToMatch = root ? file.slice(root.length + 1) : file;

      if (!micromatch.isMatch(pathToMatch, pattern)) {
        continue;
      }

      yield file;
    }
  }

  async writeFile(path: RelativePath, content: string): Promise<void> {
    this._files.set(path, content);
  }

  async deleteFile(path: RelativePath): Promise<void> {
    this._files.delete(path);
  }
}
