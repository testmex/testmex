import { checksum } from './checksum';
import { getFileName } from './file-namer';

jest.mock('./checksum');

describe('getFileName', () => {
  it('is made of the title and the checksum', () => {
    expect(getFileName({ title: 'Procès-verbal', content: 'hello' })).toBe('proces-verbal-abc.pdf');
    expect(checksum).toHaveBeenCalledWith('hello');
  });

  it('changes with the content', () => {
    const { checksum: actualChecksum } = jest.requireActual<typeof import('./checksum')>('./checksum');
    jest.mocked(checksum).mockImplementation(actualChecksum);

    expect(getFileName({ title: 'a', content: 'hello' })).toBe('a-2cf24dba5fb0.pdf');
    expect(getFileName({ title: 'a', content: 'world' })).not.toBe('a-2cf24dba5fb0.pdf');
  });
});
