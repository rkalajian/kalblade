import { useEffect, useId, useRef, type ReactNode } from 'react';

type Props = { title: string; onClose: () => void; children: ReactNode };

/** A native modal dialog: focus trapping, Escape and focus return come from the browser. */
export function Dialog({ title, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current!;
    const opener = document.activeElement as HTMLElement | null;
    dialog.showModal();
    return () => {
      dialog.close();
      opener?.focus();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="m-auto max-h-[90vh] w-[min(40rem,calc(100vw-1.5rem))] rounded-xl border border-line bg-bg p-5 text-ink backdrop:bg-black/60 motion-safe:animate-rise"
    >
      <h2 id={titleId} className="text-2xl font-bold">{title}</h2>
      {children}
    </dialog>
  );
}
