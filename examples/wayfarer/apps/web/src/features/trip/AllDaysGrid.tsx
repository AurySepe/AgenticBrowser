import { AnimatePresence, motion } from "motion/react";
import { Lock } from "lucide-react";
import type { TripDetailDto, WeatherType } from "../../api/client.js";
import { CATEGORY_LABELS, WEATHER_META, WeatherIcon, sortByTime } from "./tripUiMeta.js";

interface AllDaysGridProps {
  trip: TripDetailDto;
  activeDayId: string | null;
  selectedActivityId: string | null;
  onOpenDay: (dayId: string) => void;
  onSelectActivity: (dayId: string, activityId: string | null) => void;
  onCycleWeather: (dayId: string, current: WeatherType) => void;
}

export function AllDaysGrid({
  trip,
  activeDayId,
  selectedActivityId,
  onOpenDay,
  onSelectActivity,
  onCycleWeather,
}: AllDaysGridProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
      {trip.days.map((day) => {
        const isSelectedDay = day.id === activeDayId;
        const dayTotal = day.activities.reduce((sum, a) => sum + a.estimatedCost, 0);
        return (
          <div
            key={day.id}
            className={`rounded-3xl border bg-white p-4 transition shadow-[0_10px_30px_-20px_rgba(31,26,23,0.12)] ${
              isSelectedDay ? "border-[#D95D39]/70 ring-1 ring-[#D95D39]/15" : "border-[#E8DFD3]"
            }`}
          >
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#F0E8DD]">
              <button
                type="button"
                onClick={() => onOpenDay(day.id)}
                className="text-left group cursor-pointer min-w-0 flex-1"
              >
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#D95D39]">
                  Day {day.dayNumber} · {day.date}
                </div>
                <h3 className="font-editorial text-base font-semibold text-[#1F1A17] group-hover:text-[#D95D39] truncate">
                  {day.title}
                </h3>
              </button>
              <button
                type="button"
                onClick={() => onCycleWeather(day.id, day.weather)}
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold shrink-0 cursor-pointer ${WEATHER_META[day.weather].badge}`}
                title="Click to change weather"
              >
                <WeatherIcon weather={day.weather} className="h-3 w-3" />
                {WEATHER_META[day.weather].label}
              </button>
            </div>

            <div className="mt-3 space-y-2.5">
              <AnimatePresence initial={false} mode="popLayout">
                {day.activities.length === 0 ? (
                  <motion.div
                    key="empty"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0, transition: { duration: 0.15 } }}
                    className="rounded-xl border border-dashed border-[#E5DBCE] p-4 text-center text-[11px] text-[#9A8C80]"
                  >
                    No activities yet
                  </motion.div>
                ) : (
                  sortByTime(day.activities).map((act) => {
                    const catLabel = CATEGORY_LABELS[act.category];
                    const isSelected = act.id === selectedActivityId;
                    return (
                      <motion.div
                        key={act.id}
                        layout
                        initial={{
                          opacity: 0,
                          y: -16,
                          scale: 0.88,
                        }}
                        animate={{
                          opacity: 1,
                          y: 0,
                          scale: [0.88, 1.04, 1],
                          boxShadow: [
                            "0 0 0 0px rgba(217, 93, 57, 0)",
                            "0 0 0 4px rgba(217, 93, 57, 0.55), 0 12px 24px -8px rgba(217, 93, 57, 0.3)",
                            "0 0 0 0px rgba(217, 93, 57, 0)",
                          ],
                          backgroundColor: ["#FFE8D9", "#FFF3EB", "#FCF9F5"],
                        }}
                        exit={{
                          opacity: 0,
                          scale: 0.88,
                          backgroundColor: "rgba(244, 63, 94, 0.16)",
                          transition: { duration: 0.22, ease: "easeIn" },
                        }}
                        transition={{
                          opacity: { duration: 0.25 },
                          y: { duration: 0.35, ease: "easeOut" },
                          scale: { duration: 0.42, times: [0, 0.55, 1], ease: "easeOut" },
                          boxShadow: { duration: 1.15, times: [0, 0.28, 1], ease: "easeOut" },
                          backgroundColor: { duration: 1.15, times: [0, 0.28, 1], ease: "easeOut" },
                          layout: { duration: 0.3, ease: "easeInOut" },
                        }}
                        onClick={() => onSelectActivity(day.id, isSelected ? null : act.id)}
                        className={`rounded-xl border p-3 transition-colors cursor-pointer ${
                          isSelected
                            ? "border-[#D95D39] bg-[#FFFBF8]"
                            : "border-[#EFE7DC] bg-[#FCF9F5] hover:bg-white hover:border-[#D7C9B8]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 text-[10px] text-[#7A6D62] tabular-nums">
                          <span className="font-semibold">
                            {act.startTime}–{act.endTime}
                          </span>
                          <span className="font-bold text-[#1F1A17]">
                            {act.estimatedCost > 0
                              ? `${act.estimatedCost} ${trip.currency}`
                              : "Free"}
                          </span>
                        </div>
                        <div className="mt-1 text-xs font-semibold text-[#1F1A17] leading-snug">
                          {act.title}
                        </div>
                        <div className="mt-1.5 flex items-center justify-between gap-1">
                          <span className="text-[10px] text-[#8A7D72] truncate">
                            {act.location || catLabel}
                          </span>
                          {act.booked && (
                            <Lock
                              className="h-3 w-3 text-emerald-700 shrink-0"
                              aria-label="Confirmed Booking"
                            />
                          )}
                        </div>
                      </motion.div>
                    );
                  })
                )}
              </AnimatePresence>
            </div>

            <div className="mt-3 pt-2.5 border-t border-[#F0E8DD] flex items-center justify-between text-[11px]">
              <span className="font-semibold text-[#5C5149] tabular-nums">
                {dayTotal} {trip.currency}
              </span>
              <button
                type="button"
                onClick={() => onOpenDay(day.id)}
                className="font-semibold text-[#1F7A7A] hover:underline cursor-pointer"
              >
                Open timeline →
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
