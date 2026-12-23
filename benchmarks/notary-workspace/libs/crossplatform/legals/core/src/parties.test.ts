import { formatParties, Party, validateShares } from './parties';

const ada: Party = { firstName: 'Ada', lastName: 'Lovelace', role: 'seller', share: 60 };
const alan: Party = { firstName: 'Alan', lastName: 'Turing', role: 'seller', share: 40 };
const grace: Party = { firstName: 'Grace', lastName: 'Hopper', role: 'buyer', share: 100 };

describe('parties', () => {
  it.each([
    { parties: [], expected: '' },
    { parties: [ada], expected: 'Ada LOVELACE' },
    { parties: [ada, alan], expected: 'Ada LOVELACE et Alan TURING' },
    { parties: [ada, alan, grace], expected: 'Ada LOVELACE, Alan TURING et Grace HOPPER' },
  ])('formats $parties.length parties', ({ parties, expected }) => {
    expect(formatParties(parties)).toBe(expected);
  });

  it('accepts shares that make 100%', () => {
    expect(validateShares([ada, alan, grace])).toEqual([]);
  });

  it('reports the roles whose shares are wrong', () => {
    expect(validateShares([ada, grace])).toEqual(['seller: 60%']);
  });
});
