import { useQuery } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import { AnimatePresence, motion } from "motion/react";
import {
  BedDouble,
  Calendar,
  Check,
  Cloud,
  CloudRain,
  Columns3,
  Compass,
  Landmark,
  List,
  Lock,
  LogOut,
  MapPin,
  Maximize2,
  Navigation,
  Paperclip,
  Plane,
  Plus,
  Sparkles,
  Sun,
  Tag,
  Trash2,
  Trees,
  Utensils,
  Wand2,
  Wind,
  X,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import type { ActivityCategory, WeatherType } from "../../api/client.js";
import { agentChatPort, authBusinessPort, tripBusinessPort } from "../../bootstrap.js";
import { authUserAtom } from "../../state/authAtoms.js";
import {
  activeDayIdAtom,
  activeTripIdAtom,
  selectedActivityIdAtom,
} from "../../state/tripAtoms.js";
import { LisbonRouteMap } from "./LisbonRouteMap.js";

const WEATHER_ORDER: WeatherType[] = ["SUNNY", "CLOUDY", "RAINY", "WINDY"];

const WEATHER_META: Record<WeatherType, { label: string; badge: string }> = {
  SUNNY: { label: "Sunny", badge: "bg-amber-50 text-amber-800 border-amber-200" },
  CLOUDY: { label: "Cloudy", badge: "bg-stone-100 text-stone-700 border-stone-200" },
  RAINY: { label: "Rainy", badge: "bg-sky-50 text-sky-800 border-sky-200" },
  WINDY: { label: "Windy", badge: "bg-teal-50 text-teal-800 border-teal-200" },
};

function WeatherIcon({
  weather,
  className = "h-4 w-4",
}: {
  weather: WeatherType;
  className?: string;
}) {
  if (weather === "RAINY") return <CloudRain className={`${className} text-sky-600`} />;
  if (weather === "CLOUDY") return <Cloud className={`${className} text-stone-500`} />;
  if (weather === "WINDY") return <Wind className={`${className} text-teal-600`} />;
  return <Sun className={`${className} text-amber-500`} />;
}

const CATEGORY_LABELS: Record<ActivityCategory, string> = {
  FOOD: "Dining",
  MUSEUM: "Culture",
  OUTDOOR: "Outdoor",
  TRANSPORT: "Transit",
  STAY: "Stay",
  OTHER: "Other",
};

function parseMinutes(hhmm: string): number | null {
  const match = hhmm.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (!Number.isFinite(h) || !Number.isFinite(m) || h > 23 || m > 59) return null;
  return h * 60 + m;
}

function formatMinutes(totalMinutes: number): string {
  if (totalMinutes <= 0) return "";
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours > 0 && mins > 0) return `${String(hours)}h ${String(mins)}m`;
  if (hours > 0) return `${String(hours)}h`;
  return `${String(mins)}m`;
}

function sortByTime<T extends { startTime: string; endTime: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const aStart = parseMinutes(a.startTime) ?? 9999;
    const bStart = parseMinutes(b.startTime) ?? 9999;
    if (aStart !== bStart) return aStart - bStart;
    const aEnd = parseMinutes(a.endTime) ?? 9999;
    const bEnd = parseMinutes(b.endTime) ?? 9999;
    return aEnd - bEnd;
  });
}

function CategoryIcon({ category }: { category: ActivityCategory }) {
  if (category === "FOOD") return <Utensils className="h-3.5 w-3.5" />;
  if (category === "MUSEUM") return <Landmark className="h-3.5 w-3.5" />;
  if (category === "OUTDOOR") return <Trees className="h-3.5 w-3.5" />;
  if (category === "TRANSPORT") return <Plane className="h-3.5 w-3.5" />;
  if (category === "STAY") return <BedDouble className="h-3.5 w-3.5" />;
  return <Tag className="h-3.5 w-3.5" />;
}

export function TripWorkspace() {
  const user = useAtomValue(authUserAtom);
  const activeTripId = useAtomValue(activeTripIdAtom);
  const activeDayId = useAtomValue(activeDayIdAtom);
  const selectedActivityId = useAtomValue(selectedActivityIdAtom);
  const chatAvailable = agentChatPort.isAvailable();

  const [viewMode, setViewMode] = useState<"overview" | "day">("overview");
  const [mapModalOpen, setMapModalOpen] = useState(false);
  const [mapDayFilter, setMapDayFilter] = useState<string>("ALL");
  const [showAddForm, setShowAddForm] = useState(false);
  const [newActTitle, setNewActTitle] = useState("");
  const [newActLocation, setNewActLocation] = useState("");
  const [newActStart, setNewActStart] = useState("15:00");
  const [newActEnd, setNewActEnd] = useState("16:30");
  const [newActCost, setNewActCost] = useState("20");
  const [newActCat, setNewActCat] = useState<ActivityCategory>("OUTDOOR");
  const [newActBooked, setNewActBooked] = useState(false);
  const [activityError, setActivityError] = useState<string | null>(null);
  const [newCheckLabel, setNewCheckLabel] = useState("");
  const [newCheckCat, setNewCheckCat] = useState("To Book");

  const tripsQuery = useQuery({
    queryKey: ["trips"],
    queryFn: () => tripBusinessPort.listTrips(),
  });

  useEffect(() => {
    const first = tripsQuery.data?.[0];
    if (activeTripId === null && first !== undefined) {
      tripBusinessPort.selectTrip(first.id);
    }
  }, [activeTripId, tripsQuery.data]);

  const tripQuery = useQuery({
    queryKey: ["trip", activeTripId],
    enabled: activeTripId !== null,
    queryFn: () => tripBusinessPort.getActiveTrip(),
  });

  const trip = tripQuery.data ?? null;
  const activeDay = trip?.days.find((d) => d.id === activeDayId) ?? trip?.days[0] ?? null;

  const handleAddActivity = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeDay || !newActTitle.trim()) return;
    setActivityError(null);
    try {
      await tripBusinessPort.addActivity({
        dayId: activeDay.id,
        title: newActTitle.trim(),
        location: newActLocation.trim(),
        startTime: newActStart,
        endTime: newActEnd,
        category: newActCat,
        estimatedCost: Math.max(0, Number(newActCost) || 0),
        booked: newActBooked,
      });
      setNewActTitle("");
      setNewActLocation("");
      setNewActBooked(false);
      setShowAddForm(false);
    } catch (err) {
      setActivityError(err instanceof Error ? err.message : "Could not add activity");
    }
  };

  const handleAddChecklist = async (e: FormEvent) => {
    e.preventDefault();
    if (!trip || !newCheckLabel.trim()) return;
    await tripBusinessPort.addChecklistItem({
      tripId: trip.id,
      label: newCheckLabel.trim(),
      category: newCheckCat,
    });
    setNewCheckLabel("");
  };

  const cycleWeather = async (dayId: string, current: WeatherType) => {
    const idx = WEATHER_ORDER.indexOf(current);
    const next = WEATHER_ORDER[(idx + 1) % WEATHER_ORDER.length] ?? "SUNNY";
    await tripBusinessPort.updateDay({ dayId, weather: next });
  };

  if (tripsQuery.isLoading || (activeTripId !== null && tripQuery.isLoading)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF6F0] text-sm text-[#6E6259]">
        Opening your travel journal...
      </div>
    );
  }

  if (!trip) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF6F0] text-sm text-[#6E6259]">
        No trips found.
      </div>
    );
  }

  const allActivities = trip.days.flatMap((d) => d.activities);
  const bookedCount = allActivities.filter((a) => a.booked).length;
  const bookedCost = allActivities
    .filter((a) => a.booked)
    .reduce((sum, a) => sum + a.estimatedCost, 0);
  const flexibleCost = trip.totalEstimatedCost - bookedCost;
  const checklistDone = trip.checklist.filter((c) => c.checked).length;

  const routeStops = sortByTime(activeDay?.activities ?? []).filter(
    (a) => a.location.trim().length > 0,
  );

  return (
    <div className="min-h-screen bg-[#FAF6F0] text-[#1F1A17] flex flex-col">
      {/* Top Editorial Nav */}
      <nav className="sticky top-0 z-20 border-b border-[#E8DFD3] bg-[#FAF6F0]/90 backdrop-blur-md px-5 py-3">
        <div className="mx-auto max-w-6xl flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#D95D39] text-white shadow-xs">
              <Compass className="h-4 w-4" />
            </div>
            <span className="font-editorial text-lg font-semibold tracking-tight text-[#1F1A17]">
              Wayfarer
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            {chatAvailable && (
              <button
                type="button"
                onClick={() => agentChatPort.attachTrip(trip)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#D95D39]/35 bg-[#D95D39]/10 px-3.5 py-1.5 text-xs font-semibold text-[#B44727] hover:bg-[#D95D39]/15 transition cursor-pointer"
              >
                <Paperclip className="h-3.5 w-3.5" />
                Attach Trip to Chat
              </button>
            )}
            <div className="flex items-center gap-2 pl-2 border-l border-[#E5DBCE]">
              <div className="h-7 w-7 rounded-full bg-[#1F7A7A]/15 text-[#1F7A7A] flex items-center justify-center text-xs font-bold">
                {(user?.name ?? "T").slice(0, 1).toUpperCase()}
              </div>
              <span className="hidden sm:inline text-xs font-medium text-[#5C5149]">
                {user?.name}
              </span>
              <button
                type="button"
                onClick={() => authBusinessPort.logout()}
                className="rounded-lg p-1.5 text-[#8A7D72] hover:bg-[#EFE7DC] hover:text-[#1F1A17] transition cursor-pointer"
                title="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* Warm Hero Banner */}
      <header className="px-5 pt-5 pb-2">
        <div className="mx-auto max-w-6xl rounded-3xl bg-gradient-to-br from-[#2B211C] via-[#3A2A22] to-[#563427] p-6 text-[#FAF6F0] shadow-[0_18px_45px_-20px_rgba(31,26,23,0.45)] relative overflow-hidden">
          <div className="absolute right-0 top-0 h-56 w-56 rounded-full bg-[#D95D39]/20 blur-3xl pointer-events-none" />
          <div className="relative flex flex-wrap items-end justify-between gap-6">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-medium text-amber-200/90 mb-2">
                <MapPin className="h-3.5 w-3.5" />
                <span>{trip.destination}</span>
                <span className="opacity-50">·</span>
                <Calendar className="h-3.5 w-3.5" />
                <span>
                  {trip.startDate} → {trip.endDate}
                </span>
              </div>
              <h1 className="font-editorial text-2xl sm:text-3xl font-semibold tracking-tight">
                {trip.title}
              </h1>
              <div className="mt-3 flex flex-wrap gap-2 text-xs">
                <span className="rounded-full bg-white/10 px-3 py-1 text-white/90">
                  {trip.days.length} days planned
                </span>
                <span className="rounded-full bg-emerald-400/15 text-emerald-200 px-3 py-1">
                  {bookedCount} confirmed bookings
                </span>
                <span className="rounded-full bg-white/10 px-3 py-1 text-white/90">
                  {allActivities.length - bookedCount} flexible ideas
                </span>
              </div>
            </div>

            {/* Pure Trip Cost Summary (no budget cap — managed in Ledger) */}
            <div className="rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 p-4 min-w-56">
              <div className="text-xs text-white/75 mb-1">Estimated Trip Cost</div>
              <div className="flex items-baseline gap-1.5 tabular-nums">
                <span className="text-2xl font-bold text-white">
                  {trip.totalEstimatedCost.toFixed(0)} {trip.currency}
                </span>
              </div>
              <div className="mt-2.5 flex items-center justify-between gap-3 text-[11px] tabular-nums border-t border-white/15 pt-2">
                <span className="text-emerald-200">
                  Booked:{" "}
                  <strong>
                    {bookedCost.toFixed(0)} {trip.currency}
                  </strong>
                </span>
                <span className="text-amber-200/90">
                  Flexible:{" "}
                  <strong>
                    {flexibleCost.toFixed(0)} {trip.currency}
                  </strong>
                </span>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 p-5">
        {/* Left/Center: Itinerary View Switcher + Content */}
        <section className="lg:col-span-8 flex flex-col gap-4">
          {/* View Mode Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-xl border border-[#E5DBCE] bg-white p-1 shadow-2xs">
              <button
                type="button"
                onClick={() => setViewMode("overview")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  viewMode === "overview"
                    ? "bg-[#1F1A17] text-white"
                    : "text-[#6E6259] hover:text-[#1F1A17]"
                }`}
              >
                <Columns3 className="h-3.5 w-3.5" />
                All Days
              </button>
              <button
                type="button"
                onClick={() => setViewMode("day")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  viewMode === "day"
                    ? "bg-[#1F1A17] text-white"
                    : "text-[#6E6259] hover:text-[#1F1A17]"
                }`}
              >
                <List className="h-3.5 w-3.5" />
                Day Focus
              </button>
            </div>

            {viewMode === "overview" && (
              <span className="text-xs text-[#7A6D62]">
                Click any day header to open its detailed timeline
              </span>
            )}
          </div>

          {/* MODE 1: ALL DAYS OVERVIEW */}
          {viewMode === "overview" ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
              {trip.days.map((day) => {
                const isSelectedDay = day.id === activeDay?.id;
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
                        onClick={() => {
                          tripBusinessPort.selectDay(day.id);
                          setViewMode("day");
                        }}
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
                        onClick={() => void cycleWeather(day.id, day.weather)}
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
                                onClick={() => {
                                  tripBusinessPort.selectDay(day.id);
                                  tripBusinessPort.selectActivity(isSelected ? null : act.id);
                                }}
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
                        onClick={() => {
                          tripBusinessPort.selectDay(day.id);
                          setViewMode("day");
                        }}
                        className="font-semibold text-[#1F7A7A] hover:underline cursor-pointer"
                      >
                        Open timeline →
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            /* MODE 2: DAY FOCUS TIMELINE */
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {trip.days.map((day) => {
                  const isActive = day.id === activeDay?.id;
                  const dayTotal = day.activities.reduce((sum, a) => sum + a.estimatedCost, 0);
                  return (
                    <button
                      key={day.id}
                      type="button"
                      onClick={() => tripBusinessPort.selectDay(day.id)}
                      className={`rounded-2xl border p-3.5 text-left transition cursor-pointer ${
                        isActive
                          ? "border-[#D95D39] bg-white shadow-[0_10px_25px_-12px_rgba(217,93,57,0.35)] ring-1 ring-[#D95D39]/25"
                          : "border-[#E8DFD3] bg-white/70 hover:bg-white hover:border-[#D7C9B8]"
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span
                          className={`text-[11px] font-bold uppercase tracking-wider ${
                            isActive ? "text-[#D95D39]" : "text-[#8A7D72]"
                          }`}
                        >
                          Day {day.dayNumber}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${WEATHER_META[day.weather].badge}`}
                        >
                          <WeatherIcon weather={day.weather} className="h-3 w-3" />
                          {WEATHER_META[day.weather].label}
                        </span>
                      </div>
                      <div className="font-semibold text-sm text-[#1F1A17] truncate">
                        {day.title}
                      </div>
                      <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#7A6D62] tabular-nums">
                        <span>{day.date}</span>
                        <span className="font-semibold text-[#3F352E]">
                          {dayTotal} {trip.currency}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {activeDay && (
                <div className="rounded-3xl border border-[#E8DFD3] bg-white p-5 sm:p-6 shadow-[0_12px_35px_-20px_rgba(31,26,23,0.12)]">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#F0E8DD]">
                    <div>
                      <div className="text-xs font-semibold text-[#D95D39]">
                        Day {activeDay.dayNumber} · {activeDay.date}
                      </div>
                      <h2 className="font-editorial text-xl font-semibold text-[#1F1A17]">
                        {activeDay.title}
                      </h2>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void cycleWeather(activeDay.id, activeDay.weather)}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${WEATHER_META[activeDay.weather].badge}`}
                        title="Click to simulate weather forecast change"
                      >
                        <WeatherIcon weather={activeDay.weather} className="h-3.5 w-3.5" />
                        {WEATHER_META[activeDay.weather].label}
                      </button>

                      {chatAvailable && (
                        <>
                          <button
                            type="button"
                            onClick={() => agentChatPort.attachDay(trip, activeDay)}
                            className="inline-flex items-center gap-1 rounded-full border border-[#E5DBCE] bg-[#FAF6F0] px-3 py-1.5 text-xs font-medium text-[#4A4038] hover:bg-[#F2EAE0] cursor-pointer"
                          >
                            <Paperclip className="h-3.5 w-3.5" />
                            Attach
                          </button>
                          <button
                            type="button"
                            onClick={() => agentChatPort.sendOptimizeDay(trip, activeDay)}
                            className="inline-flex items-center gap-1.5 rounded-full bg-[#1F7A7A] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#176363] shadow-xs transition cursor-pointer"
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                            Optimize Day
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Vertical Timeline */}
                  <div className="mt-5 relative space-y-3">
                    <AnimatePresence initial={false} mode="popLayout">
                      {activeDay.activities.length === 0 ? (
                        <motion.div
                          key="empty-day"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0, transition: { duration: 0.15 } }}
                          className="rounded-2xl border border-dashed border-[#DFD5C7] bg-[#FCF9F5] p-8 text-center"
                        >
                          <p className="text-sm font-medium text-[#5C5149]">This day is wide open.</p>
                          <p className="text-xs text-[#8A7D72] mt-1">
                            Add an activity below or ask your AI agent to craft a plan.
                          </p>
                        </motion.div>
                      ) : (
                        (() => {
                          const sorted = sortByTime(activeDay.activities);
                          return sorted.map((act, idx) => {
                              const isSelected = act.id === selectedActivityId;
                              const catLabel = CATEGORY_LABELS[act.category];
                              const isLast = idx === sorted.length - 1;
                              const nextAct = sorted[idx + 1];
                              const prevEndMin = parseMinutes(act.endTime);
                              const nextStartMin = nextAct ? parseMinutes(nextAct.startTime) : null;
                              const gapMinutes =
                                prevEndMin !== null && nextStartMin !== null
                                  ? nextStartMin - prevEndMin
                                  : 0;

                              return (
                                <motion.div
                                  key={act.id}
                                  layout
                                  initial={{ opacity: 0, y: -18, scale: 0.9 }}
                                  animate={{
                                    opacity: 1,
                                    y: 0,
                                    scale: [0.9, 1.03, 1],
                                    boxShadow: [
                                      "0 0 0 0px rgba(217, 93, 57, 0)",
                                      "0 0 0 4px rgba(217, 93, 57, 0.48), 0 12px 24px -10px rgba(217, 93, 57, 0.28)",
                                      "0 0 0 0px rgba(217, 93, 57, 0)",
                                    ],
                                  }}
                                  exit={{
                                    opacity: 0,
                                    scale: 0.9,
                                    transition: { duration: 0.22, ease: "easeIn" },
                                  }}
                                  transition={{
                                    opacity: { duration: 0.25 },
                                    y: { duration: 0.35, ease: "easeOut" },
                                    scale: { duration: 0.42, times: [0, 0.55, 1], ease: "easeOut" },
                                    boxShadow: { duration: 1.1, times: [0, 0.28, 1], ease: "easeOut" },
                                    layout: { duration: 0.3, ease: "easeInOut" },
                                  }}
                                  className="rounded-2xl"
                                >
                                  <div className="flex gap-3.5">
                                  <div className="w-16 shrink-0 flex flex-col items-center pt-1">
                                    <span className="text-xs font-bold text-[#3F352E] tabular-nums">
                                      {act.startTime}
                                    </span>
                                    <span className="text-[10px] text-[#9A8C80] tabular-nums">
                                      {act.endTime}
                                    </span>
                                    <div className="mt-2 flex h-7 w-7 items-center justify-center rounded-full bg-[#F4EDE3] text-[#5C5149]">
                                      <CategoryIcon category={act.category} />
                                    </div>
                                    {!isLast && (
                                      <div className="mt-1.5 w-px flex-1 border-l-2 border-dashed border-[#E5DBCE]" />
                                    )}
                                  </div>

                                  <div
                                    onClick={() =>
                                      tripBusinessPort.selectActivity(isSelected ? null : act.id)
                                    }
                                    className={`flex-1 rounded-2xl border p-4 transition cursor-pointer ${
                                      isSelected
                                        ? "border-[#D95D39] bg-[#FFFBF8] shadow-[0_8px_24px_-12px_rgba(217,93,57,0.25)]"
                                        : "border-[#EBE2D6] bg-[#FCF9F5]/70 hover:bg-white hover:border-[#D7C9B8]"
                                    }`}
                                  >
                                    <div className="flex flex-wrap items-start justify-between gap-2">
                                      <div className="min-w-0 flex-1">
                                        <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                                          <span className="rounded-full border border-[#E5DBCE] bg-[#F4EDE3] px-2 py-0.5 text-[10px] font-semibold text-[#5C5149]">
                                            {catLabel}
                                          </span>
                                          {act.booked && (
                                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                                              <Lock className="h-2.5 w-2.5" />
                                              Confirmed Booking
                                            </span>
                                          )}
                                        </div>
                                        <h3 className="text-sm font-bold text-[#1F1A17]">
                                          {act.title}
                                        </h3>
                                        {act.location && (
                                          <div className="mt-0.5 flex items-center gap-1 text-xs text-[#7A6D62]">
                                            <MapPin className="h-3 w-3 text-[#8A7D72]" />
                                            {act.location}
                                          </div>
                                        )}
                                        {act.notes && (
                                          <p className="mt-1.5 text-xs text-[#6E6259] leading-relaxed">
                                            {act.notes}
                                          </p>
                                        )}
                                      </div>

                                      <div className="flex flex-col items-end gap-2 shrink-0">
                                        <span className="rounded-lg bg-white border border-[#EBE2D6] px-2.5 py-1 text-xs font-bold text-[#1F1A17] tabular-nums">
                                          {act.estimatedCost > 0
                                            ? `${act.estimatedCost} ${trip.currency}`
                                            : "Free"}
                                        </span>

                                        <div
                                          className="flex items-center gap-1"
                                          onClick={(e) => e.stopPropagation()}
                                        >
                                          {chatAvailable && (
                                            <>
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  agentChatPort.attachActivity(
                                                    trip,
                                                    activeDay,
                                                    act,
                                                  )
                                                }
                                                className="rounded-lg border border-[#E5DBCE] bg-white p-1.5 text-[#6E6259] hover:text-[#D95D39] hover:border-[#D95D39]/40 cursor-pointer"
                                                title="Attach activity to chat"
                                              >
                                                <Paperclip className="h-3.5 w-3.5" />
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  agentChatPort.draftAlternativeActivity(
                                                    trip,
                                                    activeDay,
                                                    act,
                                                  )
                                                }
                                                className="inline-flex items-center gap-1 rounded-lg border border-[#E5DBCE] bg-white px-2 py-1 text-[11px] font-medium text-[#4A4038] hover:text-[#D95D39] hover:border-[#D95D39]/40 cursor-pointer"
                                              >
                                                <Wand2 className="h-3 w-3" />
                                                Alternative
                                              </button>
                                            </>
                                          )}
                                          <button
                                            type="button"
                                            onClick={() =>
                                              void tripBusinessPort.deleteActivity(act.id)
                                            }
                                            className="rounded-lg border border-transparent p-1.5 text-[#9A8C80] hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                                            title="Remove activity"
                                          >
                                            <Trash2 className="h-3.5 w-3.5" />
                                          </button>
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                </div>

                                  {!isLast && gapMinutes >= 30 && (
                                    <div className="flex items-center gap-3.5 py-1.5">
                                      <div className="w-16 shrink-0 flex justify-center">
                                        <div className="h-4 border-l-2 border-dashed border-[#E5DBCE]" />
                                      </div>
                                      <span className="text-[10px] font-medium text-[#9A8C80] tabular-nums">
                                        {formatMinutes(gapMinutes)} free time
                                      </span>
                                    </div>
                                  )}
                                </motion.div>
                              );
                            });
                          })()
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Add Activity Toggle & Drawer */}
                  <div className="mt-5 pt-4 border-t border-[#F0E8DD]">
                    {!showAddForm ? (
                      <button
                        type="button"
                        onClick={() => setShowAddForm(true)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-[#D7C9B8] bg-[#FCF9F5] px-4 py-2 text-xs font-semibold text-[#5C5149] hover:border-[#D95D39] hover:text-[#D95D39] transition cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add Activity to Day {activeDay.dayNumber}
                      </button>
                    ) : (
                      <form
                        onSubmit={(e) => void handleAddActivity(e)}
                        className="rounded-2xl border border-[#E5DBCE] bg-[#FCF9F5] p-4 space-y-3"
                      >
                        {activityError && (
                          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                            {activityError}
                          </div>
                        )}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <input
                            type="text"
                            required
                            value={newActTitle}
                            onChange={(e) => setNewActTitle(e.target.value)}
                            placeholder="Activity title (e.g. Tram 28 Ride)"
                            className="rounded-xl border border-[#DFD5C7] bg-white px-3 py-2 text-xs text-[#1F1A17] focus:border-[#D95D39] focus:outline-none"
                          />
                          <input
                            type="text"
                            value={newActLocation}
                            onChange={(e) => setNewActLocation(e.target.value)}
                            placeholder="Neighborhood / location"
                            className="rounded-xl border border-[#DFD5C7] bg-white px-3 py-2 text-xs text-[#1F1A17] focus:border-[#D95D39] focus:outline-none"
                          />
                        </div>
                        <div className="flex flex-wrap items-center gap-2.5">
                          <input
                            type="text"
                            value={newActStart}
                            onChange={(e) => setNewActStart(e.target.value)}
                            className="w-20 rounded-xl border border-[#DFD5C7] bg-white px-2.5 py-1.5 text-xs tabular-nums"
                            title="Start time"
                          />
                          <span className="text-xs text-[#8A7D72]">to</span>
                          <input
                            type="text"
                            value={newActEnd}
                            onChange={(e) => setNewActEnd(e.target.value)}
                            className="w-20 rounded-xl border border-[#DFD5C7] bg-white px-2.5 py-1.5 text-xs tabular-nums"
                            title="End time"
                          />
                          <select
                            value={newActCat}
                            onChange={(e) => setNewActCat(e.target.value as ActivityCategory)}
                            className="rounded-xl border border-[#DFD5C7] bg-white px-2.5 py-1.5 text-xs text-[#1F1A17]"
                          >
                            <option value="FOOD">Dining</option>
                            <option value="MUSEUM">Culture</option>
                            <option value="OUTDOOR">Outdoor</option>
                            <option value="TRANSPORT">Transit</option>
                            <option value="STAY">Stay</option>
                            <option value="OTHER">Other</option>
                          </select>
                          <input
                            type="number"
                            min={0}
                            value={newActCost}
                            onChange={(e) => setNewActCost(e.target.value)}
                            className="w-20 rounded-xl border border-[#DFD5C7] bg-white px-2.5 py-1.5 text-xs tabular-nums"
                            title="Estimated cost"
                          />
                          <label className="inline-flex items-center gap-1.5 text-xs text-[#5C5149] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={newActBooked}
                              onChange={(e) => setNewActBooked(e.target.checked)}
                              className="accent-[#D95D39]"
                            />
                            Booked
                          </label>
                          <div className="ml-auto flex gap-2">
                            <button
                              type="button"
                              onClick={() => setShowAddForm(false)}
                              className="rounded-xl px-3 py-1.5 text-xs font-medium text-[#6E6259] hover:bg-[#EFE7DC] cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              className="rounded-xl bg-[#D95D39] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#C24E2D] cursor-pointer"
                            >
                              Save Activity
                            </button>
                          </div>
                        </div>
                      </form>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </section>

        {/* Right Column: Pre-Trip Prep & Day Route Flow */}
        <aside className="lg:col-span-4 flex flex-col gap-5">
          {/* Pre-Trip Prep Card */}
          <div className="rounded-3xl border border-[#E8DFD3] bg-white p-5 shadow-[0_12px_35px_-20px_rgba(31,26,23,0.1)]">
            <div className="flex items-start justify-between gap-2 mb-3">
              <div>
                <h2 className="font-editorial text-lg font-semibold text-[#1F1A17]">
                  Pre-Trip Prep
                </h2>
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
                    onClick={() =>
                      void tripBusinessPort.toggleChecklistItem(item.id, !item.checked)
                    }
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

          {/* Day Route Map Card */}
          {activeDay && (
            <div className="rounded-3xl border border-[#E8DFD3] bg-white p-5 shadow-[0_12px_35px_-20px_rgba(31,26,23,0.1)]">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h2 className="font-editorial text-lg font-semibold text-[#1F1A17]">
                    Day {activeDay.dayNumber} Map
                  </h2>
                  <p className="text-[11px] text-[#8A7D72]">
                    {activeDay.title} · {activeDay.activities.length} stops
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setMapDayFilter("ALL");
                      setMapModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E5DBCE] bg-[#FAF6F0] px-2 py-1 text-[10px] font-semibold text-[#5C5149] hover:text-[#D95D39] hover:border-[#D95D39]/40 transition cursor-pointer"
                    title="Expand interactive map"
                  >
                    <Maximize2 className="h-3 w-3" />
                    Expand
                  </button>
                  <Navigation className="h-4 w-4 text-[#D95D39]" />
                </div>
              </div>

              <div
                onClick={() => {
                  setMapDayFilter(activeDay.id);
                  setMapModalOpen(true);
                }}
                className="cursor-pointer group"
                title="Click to open large map"
              >
                <LisbonRouteMap
                  routes={[
                    {
                      dayId: activeDay.id,
                      dayNumber: activeDay.dayNumber,
                      title: activeDay.title,
                      activities: sortByTime(activeDay.activities),
                    },
                  ]}
                  selectedActivityId={selectedActivityId}
                  onSelectActivity={(id) => {
                    tripBusinessPort.selectActivity(id === selectedActivityId ? null : id);
                  }}
                />
              </div>

              {routeStops.length > 0 && (
                <ol className="mt-3 pt-3 border-t border-[#F0E8DD] space-y-2 max-h-40 overflow-y-auto pr-1">
                  {routeStops.map((stop, idx) => (
                    <li key={stop.id} className="flex items-center gap-2 text-xs">
                      <span className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-[#FAF6F0] border border-[#DFD5C7] text-[10px] font-bold text-[#5C5149]">
                        {idx + 1}
                      </span>
                      <span className="font-medium text-[#1F1A17] truncate flex-1">
                        {stop.location}
                      </span>
                      <span className="text-[10px] text-[#8A7D72] tabular-nums shrink-0">
                        {stop.startTime}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          )}
        </aside>
      </main>

      {/* Large Map Modal */}
      {mapModalOpen && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#1F1A17]/55 p-4 sm:p-6 backdrop-blur-xs"
          onClick={() => setMapModalOpen(false)}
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
                  onClick={() => setMapDayFilter("ALL")}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                    mapDayFilter === "ALL"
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
                      setMapDayFilter(d.id);
                      tripBusinessPort.selectDay(d.id);
                    }}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                      mapDayFilter === d.id
                        ? "bg-[#D95D39] text-white"
                        : "bg-[#F4EDE3] text-[#5C5149] hover:bg-[#EAE0D3]"
                    }`}
                  >
                    Day {d.dayNumber}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setMapModalOpen(false)}
                  className="ml-2 rounded-full border border-[#E5DBCE] bg-[#FAF6F0] p-1.5 text-[#5C5149] hover:bg-[#EFE7DC] hover:text-[#1F1A17] cursor-pointer"
                  title="Close map"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <LisbonRouteMap
              routes={trip.days
                .filter((d) => mapDayFilter === "ALL" || d.id === mapDayFilter)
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

            {(() => {
              const selectedPair = trip.days
                .flatMap((d) => d.activities.map((a) => ({ day: d, act: a })))
                .find((pair) => pair.act.id === selectedActivityId);
              if (!selectedPair) {
                return (
                  <div className="rounded-2xl border border-dashed border-[#E5DBCE] bg-[#FCF9F5] px-4 py-3 text-xs text-[#8A7D72]">
                    Select a pin on the map to inspect details, attach it to chat, or ask for an
                    alternative.
                  </div>
                );
              }
              const { day, act } = selectedPair;
              return (
                <div className="rounded-2xl border border-[#D95D39]/50 bg-[#FFFBF8] p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#7A6D62] tabular-nums mb-1">
                      <span className="font-bold text-[#D95D39]">Day {day.dayNumber}</span>
                      <span>
                        {act.startTime}–{act.endTime}
                      </span>
                      <span className="rounded-full bg-[#F4EDE3] px-2 py-0.5 text-[10px] font-semibold text-[#5C5149]">
                        {CATEGORY_LABELS[act.category]}
                      </span>
                      {act.booked && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                          <Lock className="h-2.5 w-2.5" />
                          Booked
                        </span>
                      )}
                    </div>
                    <div className="text-sm font-bold text-[#1F1A17]">{act.title}</div>
                    {act.location && (
                      <div className="text-xs text-[#7A6D62] flex items-center gap-1 mt-0.5">
                        <MapPin className="h-3 w-3" />
                        {act.location}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="rounded-lg bg-white border border-[#EBE2D6] px-2.5 py-1 text-xs font-bold text-[#1F1A17] tabular-nums mr-1">
                      {act.estimatedCost > 0 ? `${act.estimatedCost} ${trip.currency}` : "Free"}
                    </span>
                    {chatAvailable && (
                      <>
                        <button
                          type="button"
                          onClick={() => agentChatPort.attachActivity(trip, day, act)}
                          className="rounded-lg border border-[#E5DBCE] bg-white p-1.5 text-[#6E6259] hover:text-[#D95D39] cursor-pointer"
                          title="Attach to chat"
                        >
                          <Paperclip className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => agentChatPort.draftAlternativeActivity(trip, day, act)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#E5DBCE] bg-white px-2.5 py-1 text-xs font-medium text-[#4A4038] hover:text-[#D95D39] cursor-pointer"
                        >
                          <Wand2 className="h-3 w-3" />
                          Alternative
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => void tripBusinessPort.deleteActivity(act.id)}
                      className="rounded-lg p-1.5 text-[#9A8C80] hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                      title="Delete activity"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}
