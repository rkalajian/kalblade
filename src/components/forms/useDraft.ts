import { useState } from 'react';

/** Form state as one object, with a binding per text field. */
export function useDraft<T extends object>(initial: () => T) {
  const [draft, setDraft] = useState(initial);
  const bind = <K extends keyof T>(key: K) => ({
    value: draft[key] as string,
    onChange: (event: { target: { value: string } }) => setDraft((d) => ({ ...d, [key]: event.target.value })),
  });
  return { draft, setDraft, bind };
}
