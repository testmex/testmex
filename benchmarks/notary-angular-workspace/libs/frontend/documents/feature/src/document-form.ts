import { ChangeDetectionStrategy, Component, inject, output } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { DocumentsService, type NotaryDocument } from './documents.service';

@Component({
  selector: 'nt-document-form',
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <form [formGroup]="form" (ngSubmit)="save()">
      <label>Titre <input formControlName="title" /></label>
      @if (form.controls.title.touched && form.controls.title.hasError('required')) {
        <p role="alert">Le titre est obligatoire</p>
      }
      <label>Pages <input formControlName="pageCount" type="number" /></label>
      @if (form.controls.pageCount.dirty && form.controls.pageCount.invalid) {
        <p role="alert">Entre 1 et 500 pages</p>
      }
      <button [disabled]="isSaving">{{ isSaving ? 'Enregistrement…' : 'Enregistrer' }}</button>
    </form>
  `,
})
export class DocumentForm {
  readonly saved = output<NotaryDocument>();

  protected readonly form = inject(FormBuilder).nonNullable.group({
    title: ['', Validators.required],
    pageCount: [1, [Validators.required, Validators.min(1), Validators.max(500)]],
  });
  protected isSaving = false;
  private readonly service = inject(DocumentsService);

  protected save() {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.isSaving) {
      return;
    }
    this.isSaving = true;
    this.service
      .create(this.form.getRawValue())
      .pipe(finalize(() => (this.isSaving = false)))
      .subscribe((document) => {
        this.form.reset();
        this.saved.emit(document);
      });
  }
}
