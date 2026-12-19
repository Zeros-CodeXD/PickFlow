interface ToastProps {
  message: string | null;
}

export function Toast({ message }: ToastProps) {
  const visible = message !== null && message.length > 0;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`pf-toast pointer-events-none fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full border border-slate-600/80 bg-[#1a2232]/95 px-4 py-2.5 text-sm font-medium text-slate-100 shadow-lg ${
        visible ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0'
      }`}
    >
      {message ?? ''}
    </div>
  );
}
