import {
  BedDouble,
  Cloud,
  CloudRain,
  Landmark,
  Plane,
  Sun,
  Tag,
  Trees,
  Utensils,
  Wind,
} from "lucide-react";
import type { ActivityCategory, WeatherType } from "../../api/client.js";

export const WEATHER_ORDER: WeatherType[] = ["SUNNY", "CLOUDY", "RAINY", "WINDY"];

export const WEATHER_META: Record<WeatherType, { label: string; badge: string }> = {
  SUNNY: { label: "Sunny", badge: "bg-amber-50 text-amber-800 border-amber-200" },
  CLOUDY: { label: "Cloudy", badge: "bg-stone-100 text-stone-700 border-stone-200" },
  RAINY: { label: "Rainy", badge: "bg-sky-50 text-sky-800 border-sky-200" },
  WINDY: { label: "Windy", badge: "bg-teal-50 text-teal-800 border-teal-200" },
};

export const CATEGORY_LABELS: Record<ActivityCategory, string> = {
  FOOD: "Dining",
  MUSEUM: "Culture",
  OUTDOOR: "Outdoor",
  TRANSPORT: "Transit",
  STAY: "Stay",
  OTHER: "Other",
};

export function WeatherIcon({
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

export function CategoryIcon({ category }: { category: ActivityCategory }) {
  if (category === "FOOD") return <Utensils className="h-3.5 w-3.5" />;
  if (category === "MUSEUM") return <Landmark className="h-3.5 w-3.5" />;
  if (category === "OUTDOOR") return <Trees className="h-3.5 w-3.5" />;
  if (category === "TRANSPORT") return <Plane className="h-3.5 w-3.5" />;
  if (category === "STAY") return <BedDouble className="h-3.5 w-3.5" />;
  return <Tag className="h-3.5 w-3.5" />;
}

export function parseMinutes(hhmm: string): number | null {
  const match = hhmm.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (!Number.isFinite(h) || !Number.isFinite(m) || h > 23 || m > 59) return null;
  return h * 60 + m;
}

export function formatMinutes(totalMinutes: number): string {
  if (totalMinutes <= 0) return "";
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours > 0 && mins > 0) return `${String(hours)}h ${String(mins)}m`;
  if (hours > 0) return `${String(hours)}h`;
  return `${String(mins)}m`;
}

export function sortByTime<T extends { startTime: string; endTime: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const aStart = parseMinutes(a.startTime) ?? 9999;
    const bStart = parseMinutes(b.startTime) ?? 9999;
    if (aStart !== bStart) return aStart - bStart;
    const aEnd = parseMinutes(a.endTime) ?? 9999;
    const bEnd = parseMinutes(b.endTime) ?? 9999;
    return aEnd - bEnd;
  });
}
