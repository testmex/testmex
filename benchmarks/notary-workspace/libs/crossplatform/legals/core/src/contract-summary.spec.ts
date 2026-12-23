import { summarize } from './contract-summary';

describe('contract summary', () => {
  it('matches the snapshot', () => {
    expect(setup()).toMatchSnapshot();
  });

  it('matches the snapshot whatever the date', () => {
    expect(setup({ createdAt: new Date() })).toMatchSnapshot({ createdAt: expect.any(Date) });
  });

  it('renders html', () => {
    expect(setup().toHtml()).toMatchSnapshot('title');
  });

  function setup({ createdAt = new Date('2026-01-01') } = {}) {
    return summarize({
      title: 'Vente "Les Lilas"',
      price: 200_000,
      createdAt,
      parties: [
        { firstName: 'Ada', lastName: 'Lovelace', role: 'seller' },
        { firstName: 'Grace', lastName: 'Hopper', role: 'buyer' },
        { firstName: 'Alan', lastName: 'Turing', role: 'buyer' },
      ],
    });
  }
});
