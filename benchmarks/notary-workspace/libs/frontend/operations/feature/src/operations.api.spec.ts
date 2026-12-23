import { archiveOperation, createOperation, fetchOperations } from './operations.api';

describe('operations api', () => {
  const fetchMock = jest.fn();
  const originalFetch = global.fetch;

  beforeEach(() => {
    global.fetch = fetchMock;
  });

  afterEach(() => {
    global.fetch = originalFetch;
    fetchMock.mockReset();
  });

  it('fetches operations', async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => [{ id: 'op-1' }] });

    await expect(fetchOperations()).resolves.toEqual([{ id: 'op-1' }]);
    expect(fetchMock).toHaveBeenCalledWith('/api/operations');
  });

  it('fails when the server fails', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 503 });

    await expect(fetchOperations()).rejects.toThrow('HTTP 503');
  });

  it('creates and archives', async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ id: 'op-9' }) });

    const { id } = await createOperation({ title: 'Maison', type: 'sale', price: 1 });
    await archiveOperation(id);

    expect(fetchMock.mock.calls).toEqual([
      ['/api/operations', { method: 'POST', body: '{"title":"Maison","type":"sale","price":1}' }],
      ['/api/operations/op-9', { method: 'DELETE' }],
    ]);
  });
});
