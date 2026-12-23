import { ChangeDetectionStrategy, Component, type OnInit, inject } from '@angular/core';
import { DocumentCard } from './document-card';
import { DocumentsService, type NotaryDocument } from './documents.service';

@Component({
  selector: 'nt-document-list',
  imports: [DocumentCard],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    @if (hasFailed) {
      <p role="alert">Impossible de charger les documents</p>
      <button (click)="load()">Réessayer</button>
    } @else if (!documents) {
      <p role="status">Chargement…</p>
    } @else {
      @if (sendError) {
        <p role="alert">{{ sendError }}</p>
      }
      @for (document of documents; track document.id) {
        <nt-document-card [document]="document" (send)="send($event)" />
      } @empty {
        <p>Aucun document</p>
      }
    }
  `,
})
export class DocumentList implements OnInit {
  protected documents?: NotaryDocument[];
  protected hasFailed = false;
  protected sendError = '';
  private readonly service = inject(DocumentsService);

  ngOnInit() {
    this.load();
  }

  protected load() {
    this.hasFailed = false;
    this.documents = undefined;
    this.service.list().subscribe({
      next: (documents) => (this.documents = documents),
      error: () => (this.hasFailed = true),
    });
  }

  protected send(id: string) {
    this.sendError = '';
    this.service.send(id).subscribe({
      next: () => {
        this.documents = this.documents?.map((document) =>
          document.id === id ? { ...document, status: 'sent' } : document,
        );
      },
      error: () => (this.sendError = "L'envoi a échoué"),
    });
  }
}
