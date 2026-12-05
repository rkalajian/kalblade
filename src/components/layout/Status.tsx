export const Status = ({ children }: { children: string }) => (
  <p role="status" className="mt-3 font-semibold text-accent empty:hidden">{children}</p>
);
