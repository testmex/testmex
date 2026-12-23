import type { RelativePath } from '../models/relative-path';

export interface ScanDirectoryOptions {
  root?: RelativePath;
  pattern?: string;
}

export interface FileSystem {
  /** Epoch in milliseconds, or null if the file is not found. */
  maybeGetModifiedTime(path: RelativePath): Promise<number | null>;
  maybeReadFile(path: RelativePath): Promise<string | null>;
  scanDirectory(options?: ScanDirectoryOptions): AsyncIterable<RelativePath>;
  writeFile(path: RelativePath, content: string): Promise<void>;
  deleteFile(path: RelativePath): Promise<void>;
}
