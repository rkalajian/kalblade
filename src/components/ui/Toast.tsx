import { useEffect } from 'react';

/** A brief confirmation. The live region stays mounted so screen readers announce it. */
export function Toast({ message, onDone }: { message: string; onDone: () => void }) {
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(onDone, 4000);
    return () => clearTimeout(timer);
  }, [message, onDone]);

  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-4 flex justify-center px-4">
      {message && (
        <p className="rounded-lg border border-l-4 border-line border-l-steel bg-panel px-4 py-3 font-semibold shadow-lg motion-safe:animate-rise">
          {message}
        </p>
      )}
    </div>
  );
}
