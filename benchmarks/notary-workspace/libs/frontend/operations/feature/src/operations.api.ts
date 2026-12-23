export interface Operation {
  id: string;
  title: string;
  type: 'sale' | 'rental';
  price: number;
  status: 'open' | 'closed';
}

export async function fetchOperations(): Promise<Operation[]> {
  const response = await fetch('/api/operations');
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  return response.json();
}

export async function createOperation(operation: Omit<Operation, 'id' | 'status'>): Promise<Operation> {
  const response = await fetch('/api/operations', { method: 'POST', body: JSON.stringify(operation) });
  return response.json();
}

export async function archiveOperation(id: string): Promise<void> {
  await fetch(`/api/operations/${id}`, { method: 'DELETE' });
}
