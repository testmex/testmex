describe('getStorageUrl', () => {
  beforeEach(() => {
    jest.resetModules();
  });

  test('development', async () => {
    jest.doMock('./config', () => ({ config: { bucket: 'files-dev' } }));
    const { getStorageUrl } = await import('./storage-factory');

    expect(getStorageUrl('a.pdf')).toBe('file://files-dev/a.pdf');
  });

  test('production', async () => {
    jest.doMock('./config', () => ({ config: { bucket: 'files-prod' } }));
    const { getStorageUrl } = await import('./storage-factory');

    expect(getStorageUrl('a.pdf')).toBe('gs://files-prod/a.pdf');
  });
});
