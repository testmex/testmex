import type { NotaryDocument } from '../documents.service';

export function createDocument(overrides: Partial<NotaryDocument> = {}): NotaryDocument {
  return { id: 'doc-1', title: 'Compromis', status: 'draft', pageCount: 12, ...overrides };
}
