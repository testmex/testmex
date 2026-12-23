export type Listener<T> = (event: T) => void;

export class EventBus<EVENTS extends object> {
  private readonly _listeners = new Map<keyof EVENTS, Set<Listener<never>>>();

  on<K extends keyof EVENTS>(type: K, listener: Listener<EVENTS[K]>): () => void {
    const listeners = this._listeners.get(type) ?? new Set();
    listeners.add(listener);
    this._listeners.set(type, listeners);
    return () => listeners.delete(listener);
  }

  /** Listeners are called asynchronously and can't break each other. */
  emit<K extends keyof EVENTS>(type: K, event: EVENTS[K]): void {
    for (const listener of this._listeners.get(type) ?? []) {
      queueMicrotask(() => {
        try {
          (listener as Listener<EVENTS[K]>)(event);
        } catch (error) {
          console.error('listener failed', error);
        }
      });
    }
  }
}
