export default function auditLog(action: string, payload: object): void {
  throw new Error(`No audit server for ${action} ${JSON.stringify(payload)}`);
}
