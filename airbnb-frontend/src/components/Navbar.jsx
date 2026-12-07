import { Search, Globe, Menu, UserRound, CalendarDays, Users, Plus, Minus, Check } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useEffect, useRef, useState } from "react";

const PROJECT_NAME = "StayScape";
const LANGUAGE_OPTIONS = ["English", "Hindi"];
const CURRENCY_OPTIONS = ["INR (₹)", "USD ($)", "EUR (€)"];

function Navbar({ onSearch }) {
  const navigate = useNavigate();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isDateOpen, setIsDateOpen] = useState(false);
  const [isGlobeOpen, setIsGlobeOpen] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState("English");
  const [selectedCurrency, setSelectedCurrency] = useState("INR (₹)");
  const [user, setUser] = useState(null);
  const [destination, setDestination] = useState("");
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [guests, setGuests] = useState(0);
  const globeRef = useRef(null);

  useEffect(() => {
    const loadAuthenticatedUser = async () => {
      try {
        const response = await fetch("http://localhost:8084/api/auth/me", { credentials: "include" });
        setUser(response.ok ? await response.json() : null);
      } catch {
        setUser(null);
      }
    };
    loadAuthenticatedUser();
  }, []);

  useEffect(() => {
    if (!isGlobeOpen) return;

    const handleClickOutside = (event) => {
      if (globeRef.current && !globeRef.current.contains(event.target)) {
        setIsGlobeOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setIsGlobeOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isGlobeOpen]);

  const handleSearch = () => {
    onSearch?.({
      location: destination.trim(),
      guests,
      maxPrice: "",
      checkIn,
      checkOut,
    });
  };

  const handleLogout = async () => {
    try {
      await fetch("http://localhost:8084/api/auth/logout", {
        method: "POST",
        credentials: "include",
      });
    } finally {
      setUser(null);
      setIsMenuOpen(false);
      navigate("/login");
    }
  };

  const dateLabel = checkIn && checkOut
    ? `${checkIn.slice(5).replace("-", "/")} – ${checkOut.slice(5).replace("-", "/")}`
    : "Add dates";

  return (
    <nav className="sticky top-0 z-50 border-b border-gray-200 bg-white/95 backdrop-blur-md">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-20 items-center justify-between gap-4">
          <Link to="/" className="shrink-0 text-2xl font-extrabold tracking-tight text-[#FF385C]" aria-label="StayScape home">
            {PROJECT_NAME}
          </Link>

          <div className="hidden items-center rounded-full border border-gray-200 bg-white p-1.5 shadow-[0_4px_18px_rgba(0,0,0,0.08)] lg:flex">
            <label className="flex min-w-44 cursor-text flex-col px-5 py-1">
              <span className="text-xs font-semibold text-gray-900">Where</span>
              <input
                type="search"
                value={destination}
                onChange={(event) => {
                  const value = event.target.value;
                  setDestination(value);
                  onSearch?.({ location: value.trim(), guests, maxPrice: "", checkIn, checkOut });
                }}
                onKeyDown={(event) => event.key === "Enter" && handleSearch()}
                placeholder="Search destinations"
                className="w-full text-sm text-gray-600 outline-none placeholder:text-gray-400"
              />
            </label>

            <div className="relative border-l border-r border-gray-200">
              <button
                type="button"
                onClick={() => setIsDateOpen((open) => !open)}
                className="flex min-w-36 flex-col px-5 py-1 text-left"
              >
                <span className="text-xs font-semibold text-gray-900">When</span>
                <span className="text-sm text-gray-500">{dateLabel}</span>
              </button>

              {isDateOpen && (
                <div className="absolute left-1/2 top-14 w-72 -translate-x-1/2 rounded-2xl border border-gray-200 bg-white p-4 shadow-xl">
                  <div className="grid grid-cols-2 gap-3">
                    <label className="text-xs font-semibold text-gray-700">Check-in
                      <input type="date" value={checkIn} min={new Date().toISOString().split("T")[0]} onChange={(event) => setCheckIn(event.target.value)} className="mt-2 w-full rounded-lg border border-gray-200 px-2 py-2 text-xs" />
                    </label>
                    <label className="text-xs font-semibold text-gray-700">Check-out
                      <input type="date" value={checkOut} min={checkIn || new Date().toISOString().split("T")[0]} onChange={(event) => setCheckOut(event.target.value)} className="mt-2 w-full rounded-lg border border-gray-200 px-2 py-2 text-xs" />
                    </label>
                  </div>
                  <button type="button" onClick={() => setIsDateOpen(false)} className="mt-4 w-full rounded-lg bg-gray-900 py-2 text-sm font-semibold text-white">Done</button>
                </div>
              )}
            </div>

            <div className="flex min-w-36 items-center justify-between px-5 py-1">
              <div>
                <span className="block text-xs font-semibold text-gray-900">Who</span>
                <span className="block text-sm text-gray-500">{guests ? `${guests} guest${guests > 1 ? "s" : ""}` : "Add guests"}</span>
              </div>
              <div className="ml-3 flex items-center gap-1">
                <button type="button" aria-label="Remove guest" onClick={() => setGuests((count) => Math.max(0, count - 1))} className="rounded-full border border-gray-200 p-1 hover:bg-gray-50"><Minus size={12} /></button>
                <button type="button" aria-label="Add guest" onClick={() => setGuests((count) => count + 1)} className="rounded-full border border-gray-200 p-1 hover:bg-gray-50"><Plus size={12} /></button>
              </div>
            </div>

            <button type="button" onClick={handleSearch} aria-label="Search properties" className="ml-1 flex h-12 w-12 items-center justify-center rounded-full bg-[#FF385C] text-white transition hover:bg-[#e93150]">
              <Search size={19} strokeWidth={2.5} />
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <Link to="/add-property" className="hidden rounded-full px-4 py-2 text-sm font-semibold text-gray-800 transition hover:bg-gray-100 xl:block">
              Become a host
            </Link>
            <div ref={globeRef} className="relative">
              <button
                type="button"
                aria-label="Language and currency"
                aria-expanded={isGlobeOpen}
                aria-haspopup="true"
                onClick={() => {
                  setIsMenuOpen(false);
                  setIsDateOpen(false);
                  setIsGlobeOpen((open) => !open);
                }}
                className={`rounded-full p-2.5 text-gray-700 transition hover:bg-gray-100 ${
                  isGlobeOpen ? "bg-gray-100 text-gray-900" : ""
                }`}
              >
                <Globe size={18} />
              </button>

              {isGlobeOpen && (
                <div
                  role="dialog"
                  aria-label="Language and currency preferences"
                  className="absolute right-0 top-12 z-50 w-72 rounded-2xl border border-gray-200 bg-white p-4 shadow-xl"
                >
                  <div className="mb-3 flex items-center justify-between border-b border-gray-100 pb-2.5">
                    <span className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                      Preferences
                    </span>
                    <span className="text-xs font-medium text-gray-700">
                      {selectedLanguage} · {selectedCurrency}
                    </span>
                  </div>

                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                      Language
                    </p>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      {LANGUAGE_OPTIONS.map((language) => {
                        const isSelected = selectedLanguage === language;
                        return (
                          <button
                            key={language}
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => setSelectedLanguage(language)}
                            className={`flex items-center justify-between rounded-xl border px-3 py-2 text-sm font-medium transition ${
                              isSelected
                                ? "border-[#FF385C] bg-rose-50/70 text-[#FF385C]"
                                : "border-gray-200 text-gray-700 hover:border-gray-300 hover:bg-gray-50"
                            }`}
                          >
                            <span>{language}</span>
                            {isSelected && <Check size={14} />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="mt-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                      Currency
                    </p>
                    <div className="mt-2 space-y-1.5">
                      {CURRENCY_OPTIONS.map((currency) => {
                        const isSelected = selectedCurrency === currency;
                        return (
                          <button
                            key={currency}
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => setSelectedCurrency(currency)}
                            className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-sm font-medium transition ${
                              isSelected
                                ? "border-[#FF385C] bg-rose-50/70 text-[#FF385C]"
                                : "border-gray-200 text-gray-700 hover:border-gray-300 hover:bg-gray-50"
                            }`}
                          >
                            <span>{currency}</span>
                            {isSelected && <Check size={14} />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setIsGlobeOpen(false);
                setIsMenuOpen((open) => !open);
              }}
              aria-expanded={isMenuOpen}
              className="flex items-center gap-2 rounded-full border border-gray-300 p-2 pl-3 shadow-sm transition hover:shadow-md"
            >
              <Menu size={18} className="text-gray-600" />
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-700 text-white"><UserRound size={17} /></span>
            </button>

            {isMenuOpen && (
              <div className="absolute right-4 top-16 w-64 rounded-2xl border border-gray-200 bg-white py-2 shadow-xl sm:right-6 lg:right-8">
                {user ? (
                  <>
                    <div className="border-b border-gray-100 px-4 py-3"><p className="font-semibold text-gray-900">Hi, {user.name}</p><p className="truncate text-xs text-gray-500">{user.email}</p></div>
                    <Link to="/my-bookings" onClick={() => setIsMenuOpen(false)} className="block px-4 py-3 text-sm font-medium text-gray-800 hover:bg-gray-50">My Bookings</Link>
                    <Link to="/admin" onClick={() => setIsMenuOpen(false)} className="block border-t border-gray-100 px-4 py-3 text-sm text-gray-700 hover:bg-gray-50">Admin Dashboard</Link>
                    <button type="button" onClick={handleLogout} className="w-full border-t border-gray-100 px-4 py-3 text-left text-sm text-gray-700 hover:bg-gray-50">Log out</button>
                  </>
                ) : (
                  <>
                    <Link to="/signup" onClick={() => setIsMenuOpen(false)} className="block px-4 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50">Sign up</Link>
                    <Link to="/login" onClick={() => setIsMenuOpen(false)} className="block border-t border-gray-100 px-4 py-3 text-sm text-gray-700 hover:bg-gray-50">Log in</Link>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="pb-3 lg:hidden">
          <div className="flex items-center rounded-full border border-gray-200 bg-white px-4 py-3 shadow-sm">
            <Search size={18} className="mr-3 shrink-0 text-gray-700" />
            <input
              type="search"
              value={destination}
              onChange={(event) => {
                const value = event.target.value;
                setDestination(value);
                onSearch?.({ location: value.trim(), guests, maxPrice: "", checkIn, checkOut });
              }}
              onKeyDown={(event) => event.key === "Enter" && handleSearch()}
              placeholder="Where do you want to go?"
              className="min-w-0 flex-1 text-sm font-semibold outline-none"
            />
            <button type="button" onClick={handleSearch} aria-label="Search" className="ml-2 flex h-9 w-9 items-center justify-center rounded-full bg-[#FF385C] text-white"><Search size={16} /></button>
          </div>
          <div className="mt-2 flex gap-2">
            <span className="flex items-center gap-1 rounded-full border border-gray-200 px-3 py-1.5 text-xs text-gray-600"><CalendarDays size={13} /> Dates</span>
            <button type="button" onClick={() => setGuests((count) => count < 16 ? count + 1 : count)} className="flex items-center gap-1 rounded-full border border-gray-200 px-3 py-1.5 text-xs text-gray-600"><Users size={13} /> {guests ? `${guests} guests` : "Guests"}</button>
          </div>
        </div>
      </div>
    </nav>
  );
}

export default Navbar;
