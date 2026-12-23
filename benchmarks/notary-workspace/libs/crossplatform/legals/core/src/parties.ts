export interface Party {
  firstName: string;
  lastName: string;
  role: 'seller' | 'buyer';
  share?: number;
}

export function formatParties(parties: Party[]): string {
  const names = parties.map(({ firstName, lastName }) => `${firstName} ${lastName.toUpperCase()}`);
  return names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} et ${names.at(-1)}`;
}

export function validateShares(parties: Party[]): string[] {
  const errors: string[] = [];
  for (const role of ['seller', 'buyer'] as const) {
    const shares = parties.filter((party) => party.role === role).map(({ share = 0 }) => share);
    const total = shares.reduce((sum, share) => sum + share, 0);
    if (shares.length > 0 && total !== 100) {
      errors.push(`${role}: ${total}%`);
    }
  }
  return errors;
}
