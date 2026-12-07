import { useState } from "react";
import { Link } from "react-router-dom";
import { Heart, Users } from "lucide-react";

const FALLBACK_IMAGE = "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=900&q=80";

function PropertyCard({ property }) {
	const [isFavorite, setIsFavorite] = useState(false);
	const [imageSource, setImageSource] = useState(property.imageUrl || FALLBACK_IMAGE);
	const guestCapacity = Number(property.guestCapacity || 0);
	const searchable = `${property.title || ""} ${property.description || ""}`.toLowerCase();
	const isGuestFavourite = guestCapacity >= 6 || searchable.includes("luxury") || searchable.includes("pool");

	return (
		<article className="group min-w-0">
			<div className="relative aspect-4/3 overflow-hidden rounded-[22px] bg-gray-100 shadow-[0_1px_2px_rgba(0,0,0,0.08)]">
				<Link to={`/property/${property.id}`} aria-label={`View ${property.title}`} className="block h-full w-full">
					<img
						src={imageSource}
						alt={property.title || "Vacation rental"}
						onError={() => setImageSource(FALLBACK_IMAGE)}
						className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.035]"
					/>
				</Link>

				{isGuestFavourite && (
					<span className="absolute left-3 top-3 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-gray-900 shadow-sm">Guest favourite</span>
				)}

				<button
					type="button"
					onClick={() => setIsFavorite((favorite) => !favorite)}
					aria-label={isFavorite ? "Remove from wishlist" : "Add to wishlist"}
					aria-pressed={isFavorite}
					className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-gray-800 shadow-sm transition hover:scale-105"
				>
					<Heart size={19} className={isFavorite ? "fill-[#FF385C] text-[#FF385C]" : "text-gray-800"} />
				</button>
			</div>

			<Link to={`/property/${property.id}`} className="mt-3 block rounded-xl focus:outline-none focus:ring-2 focus:ring-[#FF385C]/30">
				<div className="flex items-start justify-between gap-3">
					<div className="min-w-0">
						<h3 className="truncate text-[15px] font-semibold leading-tight text-gray-900">{property.location || "Location unavailable"}</h3>
						<p className="mt-1 truncate text-sm text-gray-500">{property.title || "Untitled property"}</p>
					</div>
					{guestCapacity > 0 && (
						<div className="flex shrink-0 items-center gap-1 text-xs font-medium text-gray-600">
							<Users size={14} />
							<span>{guestCapacity}</span>
						</div>
					)}
				</div>
				<p className="mt-2 text-sm text-gray-900">
					<span className="font-semibold">₹{Number(property.pricePerNight || 0).toLocaleString("en-IN")}</span>
					<span className="text-gray-500"> / night</span>
				</p>
			</Link>
		</article>
	);
}

export default PropertyCard;
