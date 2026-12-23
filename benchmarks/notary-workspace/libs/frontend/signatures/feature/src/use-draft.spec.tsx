import { fireEvent, render, screen } from '@testing-library/react';
import { useDraft } from './use-draft';

describe('useDraft', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('saves the draft', () => {
    render(<Note />);

    fireEvent.change(screen.getByLabelText('Note'), { target: { value: 'à relire' } });

    expect(localStorage.getItem('draft:note')).toBe('à relire');
  });

  it('restores the draft', () => {
    localStorage.setItem('draft:note', 'à relire');

    render(<Note />);

    expect(screen.getByLabelText('Note')).toHaveValue('à relire');
  });

  it('removes an empty draft', () => {
    localStorage.setItem('draft:note', 'à relire');
    render(<Note />);

    fireEvent.change(screen.getByLabelText('Note'), { target: { value: '' } });

    expect(localStorage).toHaveLength(0);
  });

  it('survives a full storage', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    render(<Note />);

    fireEvent.change(screen.getByLabelText('Note'), { target: { value: 'a' } });

    expect(screen.getByLabelText('Note')).toHaveValue('a');
    expect(warn).toHaveBeenCalledWith('draft not saved', expect.any(Error));
  });
});

function Note() {
  const [value, setValue] = useDraft('note');
  return (
    <label>
      Note
      <textarea value={value} onChange={(event) => setValue(event.target.value)} />
    </label>
  );
}
