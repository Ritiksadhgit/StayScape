import { Umbrella, Waves, Home, Mountain, Landmark, TreePine, Sparkles } from 'lucide-react';

const categories = [
	{ label: 'Amazing Pools', icon: Waves, words: ['pool', 'villa', 'cliff'] },
	{ label: 'Beachfront', icon: Umbrella, words: ['sea', 'ocean', 'coast', 'waterfront', 'beach'] },
	{ label: 'Cabins', icon: Home, words: ['cabin', 'chalet', 'wood'] },
	{ label: 'Amazing Views', icon: Mountain, words: ['mountain', 'panoramic', 'sunset', 'view', 'peak', 'lake', 'himalayan'] },
	{ label: 'Luxury Homes', icon: Landmark, words: ['luxury', 'palace', 'mansion', 'heritage', 'villa'] },
	{ label: 'Treehouses', icon: TreePine, words: ['treehouse', 'tree house', 'rainforest', 'forest', 'canopy'] },
];

export default function Categories({ properties = [], selectedCategory = 'All', onCategoryChange }) {
	const categoryMatches = (category) => {
		if (!category) return true;
		return properties.some((property) => {
			const searchable = `${property.title || ''} ${property.location || ''} ${property.description || ''}`.toLowerCase();
			return category.words.some((word) => searchable.includes(word));
		});
	};

	const visibleCategories = categories.filter(categoryMatches);

	return (
		<div className="border-b border-gray-100 bg-white">
			<div className="hide-scrollbar mx-auto flex max-w-7xl items-center gap-7 overflow-x-auto px-4 sm:gap-9 sm:px-6 lg:px-8">
				<button
					type="button"
					onClick={() => onCategoryChange?.('All')}
					aria-pressed={selectedCategory === 'All'}
					className={`flex shrink-0 flex-col items-center gap-2 border-b-2 pb-4 pt-5 text-xs font-semibold transition ${
						selectedCategory === 'All'
							? 'border-gray-900 text-gray-900'
							: 'border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-900'
					}`}
				>
					<Sparkles size={21} strokeWidth={1.8} />
					<span>All</span>
				</button>

				{visibleCategories.map(({ label, icon: Icon }) => {
					const isSelected = selectedCategory === label;
					return (
						<button
							key={label}
							type="button"
							onClick={() => onCategoryChange?.(label)}
							aria-pressed={isSelected}
							className={`flex shrink-0 flex-col items-center gap-2 border-b-2 pb-4 pt-5 text-xs font-semibold transition ${
								isSelected
									? 'border-gray-900 text-gray-900'
									: 'border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-900'
							}`}
						>
							<Icon size={21} strokeWidth={1.8} />
							<span className="whitespace-nowrap">{label}</span>
						</button>
					);
				})}
			</div>
			<style>{`.hide-scrollbar::-webkit-scrollbar{display:none}.hide-scrollbar{-ms-overflow-style:none;scrollbar-width:none}`}</style>
		</div>
	);
}
