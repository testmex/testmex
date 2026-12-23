import { scan } from './antivirus-client';

describe('antivirus client', () => {
  let fetchSpy: jest.SpyInstance;

  beforeEach(() => {
    fetchSpy = jest.spyOn(global, 'fetch');
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('posts the url', async () => {
    fetchSpy.mockResolvedValue(new Response('{}'));

    await expect(scan('gs://a')).resolves.toEqual({ isClean: true, threats: [] });
    expect(fetchSpy).toHaveBeenCalledWith(
      'https://antivirus.test/scan',
      expect.objectContaining({ method: 'POST', body: '{"url":"gs://a"}' }),
    );
  });

  it('reports threats', async () => {
    fetchSpy.mockResolvedValue(Response.json({ threats: ['eicar'] }));

    expect(await scan('gs://a')).toMatchObject({ isClean: false, threats: ['eicar'] });
  });

  it.each([400, 500, 503])('fails on %d', async (status) => {
    fetchSpy.mockResolvedValue(new Response('', { status }));

    await expect(scan('gs://a')).rejects.toThrow(`Antivirus answered ${status}`);
  });
});
