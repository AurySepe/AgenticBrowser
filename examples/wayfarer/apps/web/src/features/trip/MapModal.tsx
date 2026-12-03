import { Lock, MapPin, Paperclip, Trash2, Wand2, X } from "lucide-react";
import type { TripDetailDto } from "../../api/client.js";
import { agentChatPort, tripBusinessPort } from "../../bootstrap.js";
import { LisbonRouteMap } from "./LisbonRouteMap.js";
import { CATEGORY_LABELS, sortByTime } from "./tripUiMeta.js";

interface MapModalProps {
  trip: TripDetailDto;
  dayFilter: string;
  selectedActivityId: string | null;
  chatAvailable: boolean;
  onChangeDayFilter: (filter: string) => void;
  onClose: () => void;
}

export function MapModal({
  trip,
  dayFilter,
  selectedActivityId,
  chatAvailable,
  onChangeDayFilter,
  onClose,
}: MapModalProps) {
  const selectedPair = trip.days
    .flatMap((d) => d.activities.map((a) => ({ day: d, act: a })))
    .find((pair) => pair.act.id === selectedActivityId);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#1F1A17]/55 p-4 sm:p-6 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-3xl border border-[#E8DFD3] bg-white p-5 sm:p-6 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-editorial text-xl font-semibold text-[#1F1A17]">
              {trip.destination} — Interactive Route Map
            </h2>
            <p className="text-xs text-[#8A7D72]">
              Click any pin to inspect an activity or send it directly to your AI agent
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onChangeDayFilter("ALL")}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                dayFilter === "ALL"
                  ? "bg-[#1F1A17] text-white"
                  : "bg-[#F4EDE3] text-[#5C5149] hover:bg-[#EAE0D3]"
              }`}
            >
              All Days
            </button>
            {trip.days.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => {
                  onChangeDayFilter(d.id);
                  tripBusinessPort.selectDay(d.id);
                }}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                  dayFilter === d.id
                    ? "bg-[#D95D39] text-white"
                    : "bg-[#F4EDE3] text-[#5C5149] hover:bg-[#EAE0D3]"
                }`}
              >
                Day {d.dayNumber}
              </button>
            ))}
            <button
              type="button"
              onClick={onClose}
              className="ml-2 rounded-full border border-[#E5DBCE] bg-[#FAF6F0] p-1.5 text-[#5C5149] hover:bg-[#EFE7DC] hover:text-[#1F1A17] cursor-pointer"
              title="Close map"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <LisbonRouteMap
          routes={trip.days
            .filter((d) => dayFilter === "ALL" || d.id === dayFilter)
            .map((d) => ({
              dayId: d.id,
              dayNumber: d.dayNumber,
              title: d.title,
              activities: sortByTime(d.activities),
            }))}
          selectedActivityId={selectedActivityId}
          onSelectActivity={(actId, dayId) => {
            tripBusinessPort.selectDay(dayId);
            tripBusinessPort.selectActivity(actId === selectedActivityId ? null : actId);
          }}
          showTooltip={false}
        />

        {!selectedPair ? (
          <div className="rounded-2xl border border-dashed border-[#E5DBCE] bg-[#FCF9F5] px-4 py-3 text-xs text-[#8A7D72]">
            Select a pin on the map to inspect details, attach it to chat, or ask for an
            alternative.
          </div>
        ) : (
          <div className="rounded-2xl border border-[#D95D39]/50 bg-[#FFFBF8] p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#7A6D62] tabular-nums mb-1">
                <span className="font-bold text-[#D95D39]">Day {selectedPair.day.dayNumber}</span>
                <span>
                  {selectedPair.act.startTime}–{selectedPair.act.endTime}
                </span>
                <span className="rounded-full bg-[#F4EDE3] px-2 py-0.5 text-[10px] font-semibold text-[#5C5149]">
                  {CATEGORY_LABELS[selectedPair.act.category]}
                </span>
                {selectedPair.act.booked && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                    <Lock className="h-2.5 w-2.5" />
                    Booked
                  </span>
                )}
              </div>
              <div className="text-sm font-bold text-[#1F1A17]">{selectedPair.act.title}</div>
              {selectedPair.act.location && (
                <div className="text-xs text-[#7A6D62] flex items-center gap-1 mt-0.5">
                  <MapPin className="h-3 w-3" />
                  {selectedPair.act.location}
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <span className="rounded-lg bg-white border border-[#EBE2D6] px-2.5 py-1 text-xs font-bold text-[#1F1A17] tabular-nums mr-1">
                {selectedPair.act.estimatedCost > 0
                  ? `${selectedPair.act.estimatedCost} ${trip.currency}`
                  : "Free"}
              </span>
              {chatAvailable && (
                <>
                  <button
                    type="button"
                    onClick={() => agentChatPort.attachActivity(trip, selectedPair.day, selectedPair.act)}
                    className="rounded-lg border border-[#E5DBCE] bg-white p-1.5 text-[#6E6259] hover:text-[#D95D39] cursor-pointer"
                    title="Attach to chat"
                  >
                    <Paperclip className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      agentChatPort.draftAlternativeActivity(trip, selectedPair.day, selectedPair.act)
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E5DBCE] bg-white px-2.5 py-1 text-xs font-medium text-[#4A4038] hover:text-[#D95D39] cursor-pointer"
                  >
                    <Wand2 className="h-3 w-3" />
                    Alternative
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => void tripBusinessPort.deleteActivity(selectedPair.act.id)}
                className="rounded-lg p-1.5 text-[#9A8C80] hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                title="Delete activity"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
