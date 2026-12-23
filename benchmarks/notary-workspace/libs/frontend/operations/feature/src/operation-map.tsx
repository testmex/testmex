export function OperationMap({ address }: { address: string }): never {
  throw new Error(`Can't load the map of ${address} without network`);
}
