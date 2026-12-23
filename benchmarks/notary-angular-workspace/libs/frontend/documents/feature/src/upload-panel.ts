import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  inject,
  input,
  output,
} from '@angular/core';

export type Upload = (file: File, onProgress: (percent: number) => void) => Promise<string>;

export const MAX_SIZE = 1_000;

@Component({
  selector: 'nt-upload-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <label>Fichier <input type="file" accept=".pdf" (change)="onChange($event)" /></label>
    @if (progress !== null) {
      <progress max="100" [value]="progress"></progress>
    }
    @if (error) {
      <p role="alert">{{ error }}</p>
    }
  `,
})
export class UploadPanel {
  readonly upload = input.required<Upload>();
  readonly uploaded = output<string>();

  protected error = '';
  protected progress: number | null = null;
  private readonly changeDetectorRef = inject(ChangeDetectorRef);

  protected async onChange(event: Event) {
    const file = (event.target as HTMLInputElement).files?.[0];
    this.error = '';
    if (!file) {
      return;
    }
    if (file.size > MAX_SIZE) {
      this.error = 'Fichier trop lourd';
      return;
    }
    this.progress = 0;
    try {
      const id = await this.upload()(file, (percent) => {
        this.progress = percent;
        this.changeDetectorRef.markForCheck();
      });
      this.uploaded.emit(id);
    } catch {
      this.error = "L'envoi a échoué";
    }
    this.progress = null;
    this.changeDetectorRef.markForCheck();
  }
}
