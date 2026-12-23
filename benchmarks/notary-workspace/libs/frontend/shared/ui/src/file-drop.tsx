import { useState, type DragEvent } from 'react';

export function FileDrop({ accept, onFiles }: { accept: string; onFiles: (files: File[]) => void }) {
  const [isDragging, setIsDragging] = useState(false);
  const [rejected, setRejected] = useState<string[]>([]);

  const add = (files: File[]) => {
    const accepted = files.filter((file) => file.name.endsWith(accept));
    setRejected(files.filter((file) => !accepted.includes(file)).map((file) => file.name));
    if (accepted.length > 0) {
      onFiles(accepted);
    }
  };

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setIsDragging(false);
    add([...event.dataTransfer.files]);
  };

  return (
    <div
      data-testid="drop-zone"
      className={isDragging ? 'dragging' : ''}
      onDragOver={(event) => {
        event.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={onDrop}
    >
      <label>
        Ajouter des fichiers
        <input type="file" multiple onChange={(event) => add([...(event.target.files ?? [])])} />
      </label>
      {rejected.length > 0 && <p role="alert">Refusés : {rejected.join(', ')}</p>}
    </div>
  );
}
