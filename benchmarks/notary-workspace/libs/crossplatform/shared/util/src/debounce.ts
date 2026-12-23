export function debounce<ARGS extends unknown[]>(fn: (...args: ARGS) => void, delay: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;

  const debounced = (...args: ARGS) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
  debounced.cancel = () => clearTimeout(timer);

  return debounced;
}
