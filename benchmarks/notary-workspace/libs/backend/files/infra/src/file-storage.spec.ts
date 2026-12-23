import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { FileStorage, FileTooLargeError } from './file-storage';

jest.mock('node:fs/promises');
jest.mock('./config', () => ({ config: { bucket: 'test', maxSize: 10 } }));

const readFileMock = jest.mocked(readFile);

describe('FileStorage', () => {
  beforeEach(() => {
    jest.resetAllMocks();
  });

  it('creates the folder then writes the file', async () => {
    const path = await new FileStorage('/data').save('a/b.txt', 'hello');

    expect(path).toBe('/data/test/a/b.txt');
    expect(mkdir).toHaveBeenCalledWith('/data/test/a', { recursive: true });
    expect(writeFile).toHaveBeenCalledWith('/data/test/a/b.txt', 'hello');
    expect(jest.mocked(mkdir).mock.invocationCallOrder[0]).toBeLessThan(
      jest.mocked(writeFile).mock.invocationCallOrder[0],
    );
  });

  it('refuses large files', async () => {
    await expect(new FileStorage('/data').save('b.txt', 'x'.repeat(11))).rejects.toBeInstanceOf(FileTooLargeError);
    expect(writeFile).not.toHaveBeenCalled();
  });

  it('reads files', async () => {
    readFileMock.mockResolvedValue('hello');

    expect(await new FileStorage('/data').read('b.txt')).toBe('hello');
    expect(readFileMock).toHaveBeenCalledWith('/data/test/b.txt', 'utf8');
  });

  it('returns null when the file does not exist', async () => {
    readFileMock.mockRejectedValue(Object.assign(new Error('nope'), { code: 'ENOENT' }));

    expect(await new FileStorage('/data').read('b.txt')).toBeNull();
  });

  it('rethrows other errors', async () => {
    readFileMock.mockRejectedValue(Object.assign(new Error('denied'), { code: 'EACCES' }));

    await expect(new FileStorage('/data').read('b.txt')).rejects.toThrow('denied');
  });
});
