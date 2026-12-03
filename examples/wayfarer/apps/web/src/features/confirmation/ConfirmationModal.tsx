import { useAtomValue } from "jotai";
import { ShieldAlert } from "lucide-react";
import { confirmationPort } from "../../bootstrap.js";
import { pendingConfirmationAtom } from "../../state/confirmationAtoms.js";

export function ConfirmationModal() {
  const pending = useAtomValue(pendingConfirmationAtom);
  if (pending === null) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1A17]/45 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-3xl border border-[#E7DDD0] bg-white p-6 shadow-2xl">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 border border-rose-100">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div>
            <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-rose-600 mb-0.5">
              Booking Protection
            </span>
            <h2 className="font-editorial text-lg font-semibold text-[#1F1A17]">{pending.title}</h2>
            <p className="mt-1.5 text-sm text-[#5C5149] leading-relaxed">{pending.message}</p>
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={() => confirmationPort.resolveCurrent(false)}
            className="rounded-xl border border-[#DFD5C7] bg-[#FAF6F0] px-4 py-2 text-xs font-semibold text-[#4A4038] hover:bg-[#F2EAE0] cursor-pointer"
          >
            {pending.cancelLabel}
          </button>
          <button
            type="button"
            onClick={() => confirmationPort.resolveCurrent(true)}
            className={`rounded-xl px-4 py-2 text-xs font-semibold text-white cursor-pointer shadow-xs ${
              pending.tone === "danger"
                ? "bg-rose-600 hover:bg-rose-700"
                : "bg-[#D95D39] hover:bg-[#C24E2D]"
            }`}
          >
            {pending.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
