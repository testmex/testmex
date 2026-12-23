export interface Slot {
  id: string;
  time: string;
}

export async function fetchSlots(day: string): Promise<Slot[]> {
  const response = await fetch(`/api/slots?day=${day}`);
  return response.json();
}

export async function bookSlot(id: string): Promise<void> {
  const response = await fetch(`/api/slots/${id}/book`, { method: 'POST' });
  if (!response.ok) {
    throw new Error('Slot is not available');
  }
}
