import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { SlotPicker } from './slot-picker';
import { type Slot, bookSlot, fetchSlots } from './slots.api';

jest.mock('./slots.api', () => ({
  bookSlot: jest.fn(),
  fetchSlots: jest.fn(),
}));

const bookSlotMock = bookSlot as jest.MockedFunction<typeof bookSlot>;
const fetchSlotsMock = jest.mocked(fetchSlots);

describe('SlotPicker', () => {
  beforeEach(() => {
    bookSlotMock.mockReset().mockResolvedValue(undefined);
    fetchSlotsMock.mockReset().mockResolvedValue([
      { id: 'slot-1', time: '10:00' },
      { id: 'slot-2', time: '11:00' },
    ]);
  });

  it('shows the slots of the day', async () => {
    const fixture = await setup();

    expect(fetchSlotsMock.mock.calls).toEqual([['2025-03-14']]);
    expect(getTimes(fixture)).toEqual(['10:00', '11:00']);
  });

  it('ignores the slots of the previous day', async () => {
    let resolve!: (slots: Slot[]) => void;
    fetchSlotsMock.mockReturnValueOnce(new Promise((_resolve) => (resolve = _resolve)));
    const fixture = await setup();

    fixture.componentRef.setInput('day', '2025-03-15');
    await settle(fixture);
    resolve([{ id: 'slot-0', time: '08:00' }]);
    await settle(fixture);

    expect(getTimes(fixture)).toEqual(['10:00', '11:00']);
  });

  it('books a slot', async () => {
    let resolve!: () => void;
    bookSlotMock.mockReturnValue(new Promise((_resolve) => (resolve = _resolve)));
    const fixture = await setup();
    const booked = jest.fn();
    fixture.componentInstance.booked.subscribe(booked);

    getButtons(fixture)[1].click();
    await settle(fixture);
    expect(getButtons(fixture).every((button) => button.disabled)).toBe(true);
    expect(booked).not.toHaveBeenCalled();

    resolve();
    await settle(fixture);
    expect(bookSlotMock).toHaveBeenCalledWith('slot-2');
    expect(booked.mock.calls).toEqual([[{ id: 'slot-2', time: '11:00' }]]);
    expect(getButtons(fixture).some((button) => button.disabled)).toBe(false);
  });

  it('removes slots that are not available anymore', async () => {
    bookSlotMock.mockRejectedValue(new Error('💥'));
    const fixture = await setup();

    getButtons(fixture)[0].click();
    await settle(fixture);

    expect(getTimes(fixture)).toEqual(['11:00']);
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toBe(
      "Ce créneau n'est plus disponible",
    );
  });

  async function setup() {
    const fixture = TestBed.createComponent(SlotPicker);
    fixture.componentRef.setInput('day', '2025-03-14');
    fixture.autoDetectChanges();
    await settle(fixture);
    return fixture;
  }

  /** Waits for promises, then for the refresh that they schedule. */
  async function settle(fixture: ComponentFixture<unknown>) {
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
  }

  function getButtons(fixture: ComponentFixture<unknown>): HTMLButtonElement[] {
    return Array.from(fixture.nativeElement.querySelectorAll('button'));
  }

  function getTimes(fixture: ComponentFixture<unknown>) {
    return getButtons(fixture).map((button) => button.textContent);
  }
});
