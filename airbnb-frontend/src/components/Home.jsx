import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Navbar from "./Navbar";
import Categories from "./Categories";
import PropertyCard from "./PropertyCard";

const categoryWords = {
  Beachfront: ["beach", "coast", "sea", "ocean", "pool", "waterfront", "lake"],
  Cabins: ["cabin", "chalet", "wood"],
  "Amazing Pools": ["pool", "villa", "cliff", "water"],
  "Amazing Views": ["mountain", "view", "panoramic", "sunset", "peak", "lake", "himalayan"],
  "Luxury Homes": ["luxury", "palace", "mansion", "heritage", "villa"],
  Treehouses: ["treehouse", "tree house", "rainforest", "forest", "canopy"]
};

function PropertyCarousel({ title, items }) {
  const scrollContainerRef = useRef(null);

  if (!items.length) return null;

  const scrollCarousel = (direction) => {
    scrollContainerRef.current?.scrollBy({ left: direction * 320, behavior: "smooth" });
  };

  return (
    <section className="mb-11">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xl font-bold tracking-tight text-gray-900 sm:text-2xl">{title}</h2>
        {items.length > 3 && (
          <div className="flex gap-2">
            <button type="button" onClick={() => scrollCarousel(-1)} aria-label={`Previous ${title}`} className="flex h-9 w-9 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-700 shadow-sm transition hover:border-gray-400"><ChevronLeft size={18} /></button>
            <button type="button" onClick={() => scrollCarousel(1)} aria-label={`Next ${title}`} className="flex h-9 w-9 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-700 shadow-sm transition hover:border-gray-400"><ChevronRight size={18} /></button>
          </div>
        )}
      </div>
      <div
        ref={scrollContainerRef}
        className="hide-scrollbar flex snap-x snap-mandatory gap-5 overflow-x-auto pb-2"
      >
        {items.map((property) => (
          <div key={property.id} className="w-[82%] shrink-0 snap-start sm:w-[45%] md:w-[31%] lg:w-[23.5%]">
            <PropertyCard property={property} />
          </div>
        ))}
      </div>
    </section>
  );
}

function Home() {
  const [allProperties, setAllProperties] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [filters, setFilters] = useState({ location: "", guests: "", maxPrice: "" });
  const [category, setCategory] = useState("All");

  useEffect(() => {
    const fetchProperties = async () => {
      setIsLoading(true);
      setError("");
      try {
        const response = await fetch("http://localhost:8084/api/properties");
        if (!response.ok) throw new Error(`Unable to load properties (${response.status})`);

        const data = await response.json();
        if (!Array.isArray(data)) throw new Error("The properties API returned an invalid response.");

        setAllProperties(data);
      } catch (fetchError) {
        setAllProperties([]);
        setError(fetchError.message || "Unable to load properties.");
      } finally {
        setIsLoading(false);
      }
    };

    fetchProperties();
  }, []);

  const properties = useMemo(() => {
    const query = (filters.location || "").trim().toLowerCase();
    const guests = Number(filters.guests) || 0;
    const maxPrice = Number(filters.maxPrice) || 0;

    const matches = allProperties.filter((property) => {
      const title = (property.title || "").toString().toLowerCase();
      const location = (property.location || "").toString().toLowerCase();
      const description = (property.description || "").toString().toLowerCase();
      const price = String(Number(property.pricePerNight || 0));
      const guestCapacity = String(Number(property.guestCapacity || 0));
      const searchable = `${title} ${location} ${description} ${price} ${guestCapacity}`;

      const queryTokens = query.split(/\s+/).filter(Boolean);
      const matchesSearch = !query || (query.match(/^\d+$/)
        ? price === query || guestCapacity === query
        : searchable.includes(query) || queryTokens.every((token) => searchable.includes(token)));
      const matchesGuests = !guests || Number(property.guestCapacity || 0) >= guests;
      const matchesPrice = !maxPrice || Number(property.pricePerNight || 0) <= maxPrice;
      const words = categoryWords[category];
      const matchesCategory = category === "All" || !words || words.some((word) => searchable.includes(word));

      return matchesSearch && matchesGuests && matchesPrice && matchesCategory;
    });

    if (!query) return matches;

    return matches.sort((first, second) => {
      const getRank = (property) => {
        const title = (property.title || "").toString().toLowerCase();
        const location = (property.location || "").toString().toLowerCase();
        const price = (property.pricePerNight || "").toString().toLowerCase();
        const guests = (property.guestCapacity || "").toString().toLowerCase();

        if (title.includes(query)) return 0;
        if (location.includes(query)) return 1;
        if (/^\d+$/.test(query)) {
          if (price === query || guests === query) return 2;
        } else if (price.includes(query) || guests.includes(query)) {
          return 2;
        }
        return 3;
      };

      return getRank(first) - getRank(second);
    });
  }, [allProperties, filters, category]);

  const hasActiveFilters = Boolean(
    (filters.location || "").trim() ||
    Number(filters.guests) > 0 ||
    Number(filters.maxPrice) > 0 ||
    category !== "All"
  );

  const allStaysNewestFirst = useMemo(
    () => [...properties].sort((first, second) => Number(second.id || 0) - Number(first.id || 0)),
    [properties]
  );

  const handleSearch = (nextFilters) => setFilters(nextFilters);

  const renderResultsHeading = () => {
    const query = (filters.location || "").trim();
    if (query) {
      return `Search results for "${query}"`;
    }
    if (category !== "All") {
      return `${category} stays`;
    }
    return "Matching stays";
  };

  return (
    <div className="min-h-screen bg-white">
      <Navbar onSearch={handleSearch} />
      <Categories properties={allProperties} selectedCategory={category} onCategoryChange={setCategory} />
      <hr className="border-gray-200" />

      <main className="mx-auto max-w-7xl px-4 pb-12 pt-7 sm:px-6 lg:px-8">
        {isLoading ? (
          <div className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, index) => (
              <div key={index} className="animate-pulse">
                <div className="aspect-4/3 rounded-2xl bg-gray-200" />
                <div className="mt-3 h-4 w-3/4 rounded bg-gray-200" />
                <div className="mt-2 h-4 w-1/2 rounded bg-gray-100" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="flex min-h-80 flex-col items-center justify-center text-center">
            <h2 className="text-xl font-semibold text-gray-900">Unable to load properties</h2>
            <p className="mt-2 max-w-md text-sm text-gray-500">{error}</p>
          </div>
        ) : properties.length === 0 ? (
          <div className="flex min-h-80 flex-col items-center justify-center text-center">
            <h2 className="text-xl font-semibold text-gray-900">No properties found. Try another destination or keyword.</h2>
          </div>
        ) : hasActiveFilters ? (
          <section aria-label="Search results">
            <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-xl font-bold tracking-tight text-gray-900 sm:text-2xl">
                {renderResultsHeading()}
              </h2>
              <span className="text-sm font-medium text-gray-500">
                {properties.length} {properties.length === 1 ? "stay" : "stays"} found
              </span>
            </div>
            <div className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
              {properties.map((property) => (
                <PropertyCard key={property.id} property={property} />
              ))}
            </div>
          </section>
        ) : (
          <>
            <PropertyCarousel
              title="Guest Favourite Stays"
              sectionKey="guest-favourites"
              items={properties.filter((property) => {
                const guests = Number(property.guestCapacity || 0);
                const searchable = `${property.title || ""} ${property.description || ""}`.toLowerCase();
                return guests >= 6 || searchable.includes("luxury") || searchable.includes("pool") || searchable.includes("heritage");
              })}
            />
            <PropertyCarousel
              title="Explore Popular Destinations"
              sectionKey="popular-destinations"
              items={properties.filter((property) => ["goa", "manali", "jaipur", "udaipur"].some((place) => (property.location || "").toLowerCase().includes(place))).slice(0, 8)}
            />
            <PropertyCarousel
              title="Amazing Homes"
              sectionKey="amazing-homes"
              items={properties.filter((property) => {
                const searchable = `${property.title || ""} ${property.description || ""}`.toLowerCase();
                return /villa|palace|mansion|haveli|cabin|chalet/.test(searchable);
              })}
            />
            <PropertyCarousel
              title="Unique Stays"
              sectionKey="unique-stays"
              items={properties.filter((property) => {
                const searchable = `${property.title || ""} ${property.description || ""}`.toLowerCase();
                return /treehouse|glamping|tent|camp|canopy|rainforest|alpine/.test(searchable);
              })}
            />
            <section className="mt-4" aria-label="Explore all stays">
              <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-xl font-bold tracking-tight text-gray-900 sm:text-2xl">
                  Explore All Stays
                </h2>
                <span className="text-sm font-medium text-gray-500">
                  {allStaysNewestFirst.length} {allStaysNewestFirst.length === 1 ? "property" : "properties"}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
                {allStaysNewestFirst.map((property) => (
                  <PropertyCard key={property.id} property={property} />
                ))}
              </div>
            </section>
          </>
        )}
      </main>

      <footer className="border-t border-gray-200 bg-gray-50">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 text-sm text-gray-500 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
          <p>© 2026 StayScape</p>
          <div className="flex gap-6"><a href="#" className="hover:text-gray-900">Privacy</a><a href="#" className="hover:text-gray-900">Terms</a><a href="#" className="hover:text-gray-900">Support</a></div>
        </div>
      </footer>
    </div>
  );
}

export default Home;
