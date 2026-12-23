import { slugify } from '@notary/shared-util';
import { checksum } from './checksum';

export function getFileName({ content, title }: { content: string; title: string }): string {
  return `${slugify(title)}-${checksum(content)}.pdf`;
}
