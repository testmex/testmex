import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { DocumentCard } from './document-card';
import { createDocument } from './testing/documents.mother';

@Component({
  imports: [DocumentCard],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `<nt-document-card [document]="document" (send)="sentId = $event" />`,
})
class Host {
  document = createDocument();
  sentId?: string;
}

describe('DocumentCard', () => {
  it.each([
    { status: 'draft', label: 'Brouillon' },
    { status: 'sent', label: 'Envoyé' },
    { status: 'signed', label: 'Signé' },
  ] as const)('shows "$label" when the status is $status', ({ label, status }) => {
    const { getStatus } = setup({ status });

    expect(getStatus()).toBe(label);
  });

  it('refreshes when the document is replaced', () => {
    const { fixture, getStatus } = setup();

    fixture.componentInstance.document = createDocument({ status: 'signed' });
    fixture.detectChanges();

    expect(getStatus()).toBe('Signé');
    expect(fixture.debugElement.query(By.css('.signed'))).not.toBeNull();
  });

  it('does not refresh when the document is mutated', () => {
    const { fixture, getStatus } = setup();

    fixture.componentInstance.document.status = 'signed';
    fixture.detectChanges();

    expect(getStatus()).toBe('Brouillon');
  });

  it('asks to send the document', () => {
    const { button, fixture } = setup();

    button.triggerEventHandler('click');

    expect(fixture.componentInstance.sentId).toBe('doc-1');
  });

  it('can only send drafts', () => {
    const { button } = setup({ status: 'sent' });

    expect(button.nativeElement.disabled).toBe(true);
  });

  function setup(overrides?: Parameters<typeof createDocument>[0]) {
    const fixture = TestBed.createComponent(Host);
    fixture.componentInstance.document = createDocument(overrides);
    fixture.detectChanges();
    return {
      button: fixture.debugElement.query(By.css('button')),
      fixture,
      getStatus: () => fixture.debugElement.query(By.css('p')).nativeElement.textContent,
    };
  }
});
