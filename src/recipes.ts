import type {
  CategoryCounts,
  CategoryLabels,
  Recipe,
  RecipeFilter,
  RecipeSortKey,
  SortDirection
} from "./types.js";

export const CATEGORY_LABELS = {
  "Завтрак": "Завтраки",
  "Обед": "Обеды",
  "Ужин": "Ужины",
  "Десерт": "Десерты"
} satisfies CategoryLabels;

export function filterRecipes(recipes: Recipe[], filter: RecipeFilter): Recipe[] {
  const query = filter.query.trim().toLowerCase();

  return recipes.filter((recipe) => {
    const matchesQuery = recipe.title.toLowerCase().includes(query);
    const matchesCategory = filter.category === "Все" || recipe.category === filter.category;
    const matchesFavorite = !filter.favoritesOnly || recipe.favorite;
    const matchesTime = filter.maxTime === null || recipe.cookingTime <= filter.maxTime;

    return matchesQuery && matchesCategory && matchesFavorite && matchesTime;
  });
}

export function sortRecipes(
  recipes: Recipe[],
  key: RecipeSortKey,
  direction: SortDirection
): Recipe[] {
  return [...recipes].sort((a, b) => {
    const left = a[key];
    const right = b[key];

    const order =
      typeof left === "number" && typeof right === "number"
        ? left - right
        : String(left).localeCompare(String(right), "ru");

    return direction === "asc" ? order : -order;
  });
}

export function paginate<T>(items: readonly T[], page: number, pageSize: number): T[] {
  const start = (page - 1) * pageSize;
  return items.slice(start, start + pageSize);
}

export function toggleFavorite(recipes: Recipe[], id: string): Recipe[] {
  return recipes.map((recipe) =>
    recipe.id === id ? { ...recipe, favorite: !recipe.favorite } : recipe
  );
}

export function deleteRecipe(recipes: Recipe[], id: string): Recipe[] {
  return recipes.filter((recipe) => recipe.id !== id);
}

export function countByCategory(recipes: Recipe[]): CategoryCounts {
  const counts: CategoryCounts = {
    "Завтрак": 0,
    "Обед": 0,
    "Ужин": 0,
    "Десерт": 0
  };

  for (const recipe of recipes) {
    counts[recipe.category] += 1;
  }

  return counts;
}
