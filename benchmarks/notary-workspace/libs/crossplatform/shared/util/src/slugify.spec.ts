import { slugify } from './slugify';

describe('slugify', () => {
  it.each`
    text                          | expected
    ${'Compromis de vente'}       | ${'compromis-de-vente'}
    ${'Procès-verbal  d’état'}    | ${'proces-verbal-d-etat'}
    ${' Été à Nîmes ! '}          | ${'ete-a-nimes'}
    ${'---'}                      | ${''}
  `('turns "$text" into "$expected"', ({ text, expected }) => {
    expect(slugify(text)).toBe(expected);
  });
});
