import { act, renderHook } from '@testing-library/react';
import { useSelection } from './use-selection';

const IDS = ['a', 'b', 'c'];

describe('useSelection', () => {
  it('toggles', () => {
    const { result } = renderHook(() => useSelection(IDS));

    act(() => result.current.toggle('b'));
    act(() => result.current.toggle('a'));
    expect(result.current.selected).toEqual(['a', 'b']);

    act(() => result.current.toggle('b'));
    expect(result.current.selected).toEqual(['a']);
  });

  it('toggles all', () => {
    const { result } = renderHook(() => useSelection(IDS));

    act(() => result.current.toggleAll());
    expect(result.current.selected).toEqual(IDS);
    act(() => result.current.toggleAll());
    expect(result.current.selected).toEqual([]);
  });

  it('has a limit', () => {
    const { result } = renderHook(() => useSelection(IDS, { max: 1 }));

    act(() => {
      result.current.toggle('a');
      result.current.toggle('b');
    });

    expect(result.current.selected).toEqual(['a']);
  });

  it('forgets ids that are gone', () => {
    const { rerender, result } = renderHook(({ ids }) => useSelection(ids), { initialProps: { ids: IDS } });
    act(() => result.current.toggle('c'));

    rerender({ ids: ['a', 'b'] });

    expect(result.current.selected).toHaveLength(0);
  });

  it('has stable callbacks', () => {
    const { rerender, result } = renderHook(() => useSelection(IDS));
    const { toggle } = result.current;

    rerender();

    expect(result.current.toggle).toBe(toggle);
  });
});
