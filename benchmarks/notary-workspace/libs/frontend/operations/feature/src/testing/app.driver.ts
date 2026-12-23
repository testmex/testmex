import { fireEvent, screen, waitFor, within } from '@testing-library/react';

/** Shared by the tests of the feature so that they don't depend on the markup. */
export class AppDriver {
  async waitUntilLoaded() {
    await waitFor(() => expect(screen.queryByText('Chargement…')).toBeNull());
  }

  click(name: string) {
    fireEvent.click(screen.getByRole('button', { name }));
  }

  fill(label: string, value: string) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
    fireEvent.blur(screen.getByLabelText(label));
  }

  select(label: string, value: string) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }

  getTitles() {
    return screen.queryAllByRole('listitem').map((item) => within(item).getByRole('heading').textContent);
  }

  clickOn(name: string, { title }: { title: string }) {
    const item = screen.getByText(title).closest('li')!;
    fireEvent.click(within(item).getByRole('button', { name }));
  }

  expectError(message: string) {
    expect(screen.getByRole('alert')).toHaveTextContent(message);
  }
}
