import { useEffect, useState } from 'react';

export function useDraft(key: string) {
  const [value, setValue] = useState(() => localStorage.getItem(`draft:${key}`) ?? '');

  useEffect(() => {
    try {
      if (value === '') {
        localStorage.removeItem(`draft:${key}`);
      } else {
        localStorage.setItem(`draft:${key}`, value);
      }
    } catch (error) {
      console.warn('draft not saved', error);
    }
  }, [key, value]);

  return [value, setValue] as const;
}
