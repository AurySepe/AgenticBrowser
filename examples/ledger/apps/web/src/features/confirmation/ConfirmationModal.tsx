import { useAtomValue } from "jotai";
import { ShieldAlert } from "lucide-react";
import { confirmationPort } from "../../bootstrap.js";
import { pendingConfirmationAtom } from "../../state/budgetAtoms.js";

export function ConfirmationModal() {
  const pending = useAtomValue(pendingConfirmationAtom);
  if (pending === null) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 border border-rose-100">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-rose-600">
              Payment Protection
            </span>
            <h2 className="text-base font-bold text-slate-900">{pending.title}</h2>
            <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{pending.message}</p>
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => confirmationPort.resolveCurrent(false)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            {pending.cancelLabel}
          </button>
          <button
            type="button"
            onClick={() => confirmationPort.resolveCurrent(true)}
            className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
          >
            {pending.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
