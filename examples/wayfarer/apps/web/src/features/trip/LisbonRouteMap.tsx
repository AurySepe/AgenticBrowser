import { useState } from "react";
import type { ActivityDto } from "../../api/client.js";

interface MapPoint {
  x: number;
  y: number;
}

const LISBON_LANDMARKS: Array<{ keywords: string[]; point: MapPoint }> = [
  { keywords: ["airport", "humberto", "lis "], point: { x: 282, y: 40 } },
  { keywords: ["parque das nacoes", "oceanario", "oriente", "nacoes"], point: { x: 325, y: 66 } },
  { keywords: ["xabregas", "azulejo", "tile museum"], point: { x: 292, y: 122 } },
  { keywords: ["graca", "senhora do monte"], point: { x: 244, y: 120 } },
  { keywords: ["alfama", "santa luzia", "castelo", "sao jorge", "fado", "pantheon"], point: { x: 246, y: 150 } },
  { keywords: ["baixa", "rossio", "comercio", "augusta", "alma", "elevador", "santa justa"], point: { x: 208, y: 158 } },
  { keywords: ["chiado", "carmo", "bertrand"], point: { x: 188, y: 156 } },
  { keywords: ["cais do sodre", "time out", "pink street", "mercado da ribeira"], point: { x: 182, y: 178 } },
  { keywords: ["bairro alto", "sao pedro"], point: { x: 174, y: 142 } },
  { keywords: ["principe real", "botanical"], point: { x: 168, y: 122 } },
  { keywords: ["avenida", "liberdade", "marques", "eduardo"], point: { x: 192, y: 102 } },
  { keywords: ["estrela", "lapa", "basilica"], point: { x: 148, y: 150 } },
  { keywords: ["alcantara", "lx factory", "docas"], point: { x: 118, y: 180 } },
  { keywords: ["belem", "jeronimos", "maat", "pasteis", "tower", "marina", "discoveries"], point: { x: 56, y: 190 } },
  { keywords: ["gulbenkian", "campo pequeno", "saldanha"], point: { x: 205, y: 74 } },
  { keywords: ["sintra", "cascais"], point: { x: 46, y: 78 } },
];

const DAY_STROKE_COLORS = ["#D95D39", "#1F7A7A", "#6D5A4B", "#B45309"];

function hashString(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i += 1) {
    h = (h * 31 + str.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

function resolvePoint(activity: ActivityDto, index: number): MapPoint {
  const haystack = `${activity.location} ${activity.title}`.toLowerCase();
  for (const entry of LISBON_LANDMARKS) {
    if (entry.keywords.some((kw) => haystack.includes(kw))) {
      const jitterX = ((index % 3) - 1) * 5;
      const jitterY = (Math.floor(index / 3) % 2 === 0 ? -1 : 1) * (index > 0 ? 4 : 0);
      return {
        x: Math.max(24, Math.min(336, entry.point.x + jitterX)),
        y: Math.max(24, Math.min(206, entry.point.y + jitterY)),
      };
    }
  }
  const h = hashString(activity.id || activity.title);
  return {
    x: 155 + (h % 95),
    y: 110 + ((h >> 4) % 58),
  };
}

export interface MapDayRoute {
  dayId: string;
  dayNumber: number;
  title: string;
  activities: ActivityDto[];
}

interface LisbonRouteMapProps {
  routes: MapDayRoute[];
  selectedActivityId: string | null;
  onSelectActivity: (activityId: string, dayId: string) => void;
  showTooltip?: boolean;
}

export function LisbonRouteMap({
  routes,
  selectedActivityId,
  onSelectActivity,
  showTooltip = true,
}: LisbonRouteMapProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const isMultiDay = routes.length > 1;

  const renderedRoutes = routes.map((route, routeIdx) => {
    const color = DAY_STROKE_COLORS[routeIdx % DAY_STROKE_COLORS.length] ?? "#D95D39";
    const stops = route.activities.map((act, idx) => ({
      activity: act,
      dayId: route.dayId,
      dayNumber: route.dayNumber,
      index: idx + 1,
      point: resolvePoint(act, idx + routeIdx * 2),
      color,
    }));
    return { route, color, stops };
  });

  const allStops = renderedRoutes.flatMap((r) => r.stops);
  const activeStop =
    allStops.find((s) => s.activity.id === (hoveredId ?? selectedActivityId)) ?? null;

  return (
    <div className="space-y-2.5">
      <div className="relative overflow-hidden rounded-2xl border border-[#E5DBCE] bg-[#DCE9EC]">
        <svg viewBox="0 0 360 230" className="block w-full h-auto select-none">
          {/* Lisbon Landmass */}
          <path
            d="M 0 0 L 360 0 L 360 112 C 335 128, 312 146, 286 158 C 254 174, 226 184, 186 190 C 148 196, 118 194, 88 202 C 56 210, 26 208, 0 202 Z"
            fill="#F6EFE5"
            stroke="#DFD4C4"
            strokeWidth="1.5"
          />

          {/* Subtle Parks */}
          <ellipse cx="192" cy="92" rx="16" ry="10" fill="#E3EBD9" />
          <ellipse cx="144" cy="144" rx="11" ry="8" fill="#E3EBD9" />
          <ellipse cx="76" cy="166" rx="18" ry="11" fill="#E3EBD9" />

          {/* Subtle Major Roads */}
          <path
            d="M 282 40 Q 245 78, 205 102 T 208 158"
            fill="none"
            stroke="#E7DDD0"
            strokeWidth="2.5"
          />
          <path
            d="M 56 190 Q 120 184, 182 178 T 246 150 T 292 122"
            fill="none"
            stroke="#E7DDD0"
            strokeWidth="2"
          />

          {/* 25 de Abril Bridge */}
          <line
            x1="114"
            y1="184"
            x2="122"
            y2="230"
            stroke="#C9A89B"
            strokeWidth="2"
            strokeDasharray="3 2"
          />

          {/* Neighborhood Labels */}
          <g fill="#9B8E82" fontSize="8" fontWeight="600" letterSpacing="0.04em">
            <text x="255" y="28">AIRPORT</text>
            <text x="42" y="180">BELÉM</text>
            <text x="102" y="170">ALCÂNTARA</text>
            <text x="150" y="135">BAIRRO ALTO</text>
            <text x="196" y="174">BAIXA</text>
            <text x="242" y="166">ALFAMA</text>
            <text x="284" y="114">XABREGAS</text>
          </g>

          {/* River Label */}
          <text
            x="215"
            y="214"
            fill="#6E949E"
            fontSize="9"
            fontStyle="italic"
            fontWeight="500"
            letterSpacing="0.12em"
          >
            TAGUS RIVER
          </text>

          {/* Route Polylines */}
          {renderedRoutes.map(({ route, color, stops }) => {
            if (stops.length < 2) return null;
            const pts = stops.map((s) => `${String(s.point.x)},${String(s.point.y)}`).join(" ");
            return (
              <polyline
                key={route.dayId}
                points={pts}
                fill="none"
                stroke={color}
                strokeWidth="2.2"
                strokeDasharray="5 4"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.82"
              />
            );
          })}

          {/* Activity Pins */}
          {allStops.map(({ activity, dayId, dayNumber, index, point, color }) => {
            const isSelected = activity.id === selectedActivityId;
            const isHovered = activity.id === hoveredId;
            const isEmphasized = isSelected || isHovered;
            const pinFill = isSelected
              ? "#D95D39"
              : isMultiDay
                ? color
                : activity.booked
                  ? "#1F7A7A"
                  : "#1F1A17";
            return (
              <g
                key={activity.id}
                transform={`translate(${String(point.x)}, ${String(point.y)})`}
                onClick={() => onSelectActivity(activity.id, dayId)}
                onMouseEnter={() => setHoveredId(activity.id)}
                onMouseLeave={() => setHoveredId((prev) => (prev === activity.id ? null : prev))}
                className="cursor-pointer"
              >
                {isEmphasized && <circle r="14" fill="#D95D39" opacity="0.22" />}
                <circle
                  r={isEmphasized ? 10 : 8.5}
                  fill={pinFill}
                  stroke="#FFFFFF"
                  strokeWidth="2"
                />
                <text y="3" textAnchor="middle" fill="#FFFFFF" fontSize="8" fontWeight="700">
                  {isMultiDay ? `D${String(dayNumber)}` : index}
                </text>
              </g>
            );
          })}
        </svg>

        {showTooltip && activeStop && (
          <div className="absolute left-2.5 right-2.5 bottom-2.5 rounded-xl bg-white/95 backdrop-blur-xs border border-[#E5DBCE] px-3 py-2 shadow-sm pointer-events-none">
            <div className="flex items-center justify-between gap-2 text-[10px] text-[#7A6D62] tabular-nums">
              <span className="font-bold text-[#D95D39]">
                Day {activeStop.dayNumber} · Stop #{activeStop.index}
              </span>
              <span>
                {activeStop.activity.startTime}–{activeStop.activity.endTime}
              </span>
            </div>
            <div className="text-xs font-semibold text-[#1F1A17] truncate">
              {activeStop.activity.title}
            </div>
            {activeStop.activity.location && (
              <div className="text-[10px] text-[#8A7D72] truncate">
                {activeStop.activity.location}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#8A7D72] px-0.5">
        {isMultiDay ? (
          <span className="inline-flex flex-wrap items-center gap-2.5">
            {renderedRoutes.map(({ route, color }) => (
              <span key={route.dayId} className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
                Day {route.dayNumber}
              </span>
            ))}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#1F7A7A]" /> Booked
            <span className="h-2 w-2 rounded-full bg-[#1F1A17] ml-1.5" /> Flexible
          </span>
        )}
        <span>Click any pin to inspect</span>
      </div>
    </div>
  );
}
