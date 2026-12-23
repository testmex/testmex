import { createEvent, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FileDrop } from './file-drop';

const pdf = new File(['pdf'], 'acte.pdf', { type: 'application/pdf' });
const image = new File(['png'], 'photo.png', { type: 'image/png' });

describe('FileDrop', () => {
  it('adds files with the input', async () => {
    const { onFiles } = setup();

    await userEvent.upload(screen.getByLabelText('Ajouter des fichiers'), [pdf]);

    expect(onFiles.mock.calls[0][0].map((file: File) => file.name)).toEqual(['acte.pdf']);
  });

  it('highlights the zone while dragging', () => {
    setup();
    const zone = screen.getByTestId('drop-zone');

    fireEvent.dragOver(zone);
    expect(zone).toHaveClass('dragging');
    fireEvent.dragLeave(zone);
    expect(zone).not.toHaveClass('dragging');
  });

  it('only accepts the expected type', () => {
    const { onFiles } = setup();
    const zone = screen.getByTestId('drop-zone');
    const drop = createEvent.drop(zone);
    Object.defineProperty(drop, 'dataTransfer', { value: { files: [pdf, image] } });

    fireEvent(zone, drop);

    expect(onFiles).toHaveBeenCalledWith([pdf]);
    expect(screen.getByRole('alert')).toHaveTextContent('Refusés : photo.png');
  });

  function setup() {
    const onFiles = jest.fn();
    render(<FileDrop accept=".pdf" onFiles={onFiles} />);
    return { onFiles };
  }
});
