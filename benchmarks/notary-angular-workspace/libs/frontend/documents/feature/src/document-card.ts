import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import type { NotaryDocument } from './documents.service';

@Component({
  selector: 'nt-document-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article [attr.aria-label]="document.title" [class.signed]="document.status === 'signed'">
      <h3>{{ document.title }}</h3>
      <p>{{ statusLabels[document.status] }}</p>
      <button [disabled]="document.status !== 'draft'" (click)="send.emit(document.id)">
        Envoyer
      </button>
    </article>
  `,
})
export class DocumentCard {
  @Input({ required: true }) document!: NotaryDocument;
  @Output() readonly send = new EventEmitter<string>();

  protected readonly statusLabels = { draft: 'Brouillon', sent: 'Envoyé', signed: 'Signé' };
}
