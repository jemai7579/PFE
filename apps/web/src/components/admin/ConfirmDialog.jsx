export function ConfirmDialog({ open, title, message, confirmLabel = "Confirm", busy, onCancel, onConfirm }) {
  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/35 px-4 backdrop-blur-sm">
      <section className="w-full max-w-md rounded-[26px] border border-white/80 bg-white p-5 shadow-[0_28px_70px_rgba(15,23,42,0.2)]">
        <h2 className="text-xl font-semibold tracking-tight text-slate-950">{title}</h2>
        <p className="mt-2 text-sm leading-6 text-slate-500">{message}</p>
        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:justify-end">
          <button className="app-btn-ghost h-11 px-4 text-sm" disabled={busy} onClick={onCancel} type="button">
            Cancel
          </button>
          <button className="app-btn-danger h-11 px-4 text-sm" disabled={busy} onClick={onConfirm} type="button">
            {busy ? "Working..." : confirmLabel}
          </button>
        </div>
      </section>
    </div>
  );
}
