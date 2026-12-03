import { AnimatePresence, motion } from "motion/react";
import { Check, Plus, Sparkles, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import type { TripDetailDto } from "../../api/client.js";
import { agentChatPort, tripBusinessPort } from "../../bootstrap.js";

interface PreTripChecklistProps {
  trip: TripDetailDto;
  chatAvailable: boolean;
}

export function PreTripChecklist({ trip, chatAvailable }: PreTripChecklistProps) {
  const [newCheckLabel, setNewCheckLabel] = useState("");
  const [newCheckCat, setNewCheckCat] = useState("To Book");

  const checklistDone = trip.checklist.filter((c) => c.checked).length;

  const handleAddChecklist = async (e: FormEvent) => {
    e.preventDefault();
    if (!newCheckLabel.trim()) return;
    await tripBusinessPort.addChecklistItem({
      tripId: trip.id,
      label: newCheckLabel.trim(),
      category: newCheckCat,
    });
    setNewCheckLabel("");
  };

  return (
    <div className="rounded-3xl border border-[#E8DFD3] bg-white p-5 shadow-[0_12px_35px_-20px_rgba(31,26,23,0.1)]">
      <div className="flex items-start justify-between gap-2 mb-3">
        <div>
          <h2 className="font-editorial text-lg font-semibold text-[#1F1A17]">Pre-Trip Prep</h2>
          <p className="text-[11px] text-[#8A7D72]">
            Things to book, buy, or arrange ahead ({checklistDone}/{trip.checklist.length})
          </p>
        </div>
        {chatAvailable && (
          <button
            type="button"
            onClick={() => agentChatPort.draftPrepSuggestions(trip)}
            className="inline-flex items-center gap-1 rounded-full border border-[#1F7A7A]/30 bg-[#1F7A7A]/10 px-2.5 py-1 text-[10px] font-semibold text-[#1F7A7A] hover:bg-[#1F7A7A]/15 shrink-0 cursor-pointer"
            title="Ask agent to suggest missing pre-trip preparations"
          >
            <Sparkles className="h-3 w-3" />
            Suggest
          </button>
        )}
      </div>

      <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
        <AnimatePresence initial={false} mode="popLayout">
          {trip.checklist.map((item) => (
            <motion.div
              key={item.id}
              layout
              initial={{ opacity: 0, y: -12, scale: 0.9 }}
              animate={{
                opacity: 1,
                y: 0,
                scale: [0.9, 1.03, 1],
                boxShadow: [
                  "0 0 0 0px rgba(31, 122, 122, 0)",
                  "0 0 0 3px rgba(31, 122, 122, 0.45)",
                  "0 0 0 0px rgba(31, 122, 122, 0)",
                ],
              }}
              exit={{
                opacity: 0,
                scale: 0.9,
                transition: { duration: 0.2, ease: "easeIn" },
              }}
              transition={{
                opacity: { duration: 0.22 },
                y: { duration: 0.3, ease: "easeOut" },
                scale: { duration: 0.38, times: [0, 0.55, 1], ease: "easeOut" },
                boxShadow: { duration: 0.95, times: [0, 0.3, 1], ease: "easeOut" },
                layout: { duration: 0.28, ease: "easeInOut" },
              }}
              className="flex items-center justify-between gap-2 rounded-xl border border-[#F0E8DD] bg-[#FCF9F5] px-3 py-2"
            >
              <button
                type="button"
                onClick={() => void tripBusinessPort.toggleChecklistItem(item.id, !item.checked)}
                className="flex items-center gap-2.5 text-left text-xs text-[#1F1A17] cursor-pointer min-w-0 flex-1"
              >
                <span
                  className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-md border transition ${
                    item.checked
                      ? "bg-[#1F7A7A] border-[#1F7A7A] text-white"
                      : "bg-white border-[#D7C9B8]"
                  }`}
                >
                  {item.checked && <Check className="h-3 w-3" />}
                </span>
                <div className="min-w-0 flex-1">
                  <div
                    className={
                      item.checked ? "line-through text-[#9A8C80]" : "font-medium truncate"
                    }
                  >
                    {item.label}
                  </div>
                  <span className="text-[10px] text-[#8A7D72]">{item.category}</span>
                </div>
              </button>
              <button
                type="button"
                onClick={() => void tripBusinessPort.deleteChecklistItem(item.id)}
                className="text-[#B5A89C] hover:text-rose-600 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <form onSubmit={(e) => void handleAddChecklist(e)} className="mt-3.5 space-y-2">
        <div className="flex gap-2">
          <input
            type="text"
            value={newCheckLabel}
            onChange={(e) => setNewCheckLabel(e.target.value)}
            placeholder="Add pre-trip task..."
            className="flex-1 rounded-xl border border-[#DFD5C7] bg-[#FCF9F5] px-3 py-2 text-xs text-[#1F1A17] focus:border-[#D95D39] focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-xl bg-[#1F1A17] px-3 py-2 text-white hover:bg-[#3A312C] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="flex gap-1.5">
          {["To Book", "To Buy", "Admin"].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setNewCheckCat(cat)}
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold transition cursor-pointer ${
                newCheckCat === cat
                  ? "bg-[#D95D39]/15 text-[#B44727]"
                  : "bg-[#F4EDE3] text-[#7A6D62] hover:text-[#1F1A17]"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </form>
    </div>
  );
}
