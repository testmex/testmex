import { EventBus } from './event-bus';

describe('EventBus', () => {
  it('notifies listeners', (done) => {
    const bus = setup();

    bus.on('signed', (event) => {
      expect(event).toEqual({ contractId: 'c1' });
      done();
    });

    bus.emit('signed', { contractId: 'c1' });
  });

  it('does not notify listeners of other events', (done) => {
    const bus = setup();
    const listener = jest.fn();

    bus.on('archived', listener);
    bus.on('signed', () => {
      expect(listener).not.toHaveBeenCalled();
      done();
    });

    bus.emit('signed', { contractId: 'c1' });
  });

  it('stops notifying after unsubscribing', async () => {
    const bus = setup();
    const listener = jest.fn();
    const unsubscribe = bus.on('signed', listener);

    unsubscribe();
    bus.emit('signed', { contractId: 'c1' });
    await Promise.resolve();

    expect(listener).not.toHaveBeenCalled();
  });

  it('isolates a listener that throws', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    const bus = setup();
    const listener = jest.fn();
    bus.on('signed', () => {
      throw new Error('oups');
    });
    bus.on('signed', listener);

    bus.emit('signed', { contractId: 'c1' });
    await Promise.resolve();

    expect(listener).toHaveBeenCalledTimes(1);
    expect(consoleError).toHaveBeenCalledWith('listener failed', expect.any(Error));
    consoleError.mockRestore();
  });

  function setup() {
    return new EventBus<{ signed: { contractId: string }; archived: { contractId: string } }>();
  }
});
