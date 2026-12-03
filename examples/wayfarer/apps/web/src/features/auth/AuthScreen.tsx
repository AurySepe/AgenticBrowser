import { Compass, Lock, Mail, MapPin, Sparkles, User } from "lucide-react";
import { useState, type FormEvent } from "react";
import { authBusinessPort } from "../../bootstrap.js";

export function AuthScreen() {
  const [mode, setMode] = useState<"login" | "register">("register");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === "register") {
        await authBusinessPort.register(email, name || email.split("@")[0] || "Traveler", password);
      } else {
        await authBusinessPort.login(email, password);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF6F0] flex items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-12 overflow-hidden rounded-3xl border border-[#E7DDD0] bg-white shadow-[0_24px_70px_-20px_rgba(31,26,23,0.14)]">
        {/* Left Editorial Postcard */}
        <div className="md:col-span-5 bg-gradient-to-br from-[#C84B28] via-[#D95D39] to-[#E68A5C] p-8 text-white flex flex-col justify-between relative overflow-hidden">
          <div className="absolute -right-12 -top-12 h-44 w-44 rounded-full bg-white/10 blur-2xl" />
          <div className="absolute -left-10 -bottom-10 h-40 w-40 rounded-full bg-amber-200/20 blur-2xl" />

          <div className="relative">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-medium backdrop-blur-xs">
              <Compass className="h-3.5 w-3.5" />
              Wayfarer Studio
            </div>
            <h1 className="font-editorial text-3xl font-semibold leading-tight mt-6">
              Craft journeys that adapt in real time.
            </h1>
            <p className="mt-3 text-sm text-white/85 leading-relaxed">
              Plan day-by-day itineraries, track confirmed bookings, and collaborate with your
              browser agent directly on your timeline.
            </p>
          </div>

          <div className="relative mt-8 space-y-2.5 text-xs text-white/90">
            <div className="flex items-center gap-2.5 rounded-xl bg-white/12 px-3 py-2.5 backdrop-blur-xs">
              <MapPin className="h-4 w-4 shrink-0 text-amber-200" />
              <span>Pre-loaded demo: Lisbon Autumn Escape (3 days)</span>
            </div>
            <div className="flex items-center gap-2.5 rounded-xl bg-white/12 px-3 py-2.5 backdrop-blur-xs">
              <Sparkles className="h-4 w-4 shrink-0 text-amber-200" />
              <span>Sign in to unlock full MCP itinerary tools</span>
            </div>
          </div>
        </div>

        {/* Right Form */}
        <div className="md:col-span-7 p-8 sm:p-10 flex flex-col justify-center">
          <div className="mb-6">
            <h2 className="font-editorial text-2xl font-semibold text-[#1F1A17]">
              {mode === "register" ? "Start your travel journal" : "Welcome back"}
            </h2>
            <p className="text-xs text-[#6E6259] mt-1">
              {mode === "register"
                ? "Create a local account to load your Lisbon itinerary."
                : "Sign in to resume planning your trips."}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#F4EDE3] p-1 mb-6">
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setError(null);
              }}
              className={`rounded-lg py-2 text-xs font-semibold transition cursor-pointer ${
                mode === "register"
                  ? "bg-white text-[#1F1A17] shadow-xs"
                  : "text-[#6E6259] hover:text-[#1F1A17]"
              }`}
            >
              Create Account
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError(null);
              }}
              className={`rounded-lg py-2 text-xs font-semibold transition cursor-pointer ${
                mode === "login"
                  ? "bg-white text-[#1F1A17] shadow-xs"
                  : "text-[#6E6259] hover:text-[#1F1A17]"
              }`}
            >
              Sign In
            </button>
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            {mode === "register" && (
              <div>
                <label className="block text-xs font-semibold text-[#4A4038] mb-1.5">
                  Full Name
                </label>
                <div className="relative">
                  <User className="h-4 w-4 text-[#9A8C80] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex Rivera"
                    className="w-full rounded-xl border border-[#DFD5C7] bg-[#FCF9F5] pl-10 pr-3.5 py-2.5 text-sm text-[#1F1A17] placeholder:text-[#A3968A] focus:border-[#D95D39] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#4A4038] mb-1.5">Email</label>
              <div className="relative">
                <Mail className="h-4 w-4 text-[#9A8C80] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alex@example.com"
                  className="w-full rounded-xl border border-[#DFD5C7] bg-[#FCF9F5] pl-10 pr-3.5 py-2.5 text-sm text-[#1F1A17] placeholder:text-[#A3968A] focus:border-[#D95D39] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#4A4038] mb-1.5">Password</label>
              <div className="relative">
                <Lock className="h-4 w-4 text-[#9A8C80] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full rounded-xl border border-[#DFD5C7] bg-[#FCF9F5] pl-10 pr-3.5 py-2.5 text-sm text-[#1F1A17] placeholder:text-[#A3968A] focus:border-[#D95D39] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-[#D95D39] py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#C24E2D] disabled:opacity-50 transition cursor-pointer"
            >
              {submitting
                ? "Please wait..."
                : mode === "register"
                  ? "Create Account & Open Lisbon Trip"
                  : "Sign In"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
