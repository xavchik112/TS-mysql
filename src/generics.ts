import type { Recipe, RecipePreview } from "./types.js";

export function identity<T>(value: T): T {
  return value;
}

export function getProperty<T, K extends keyof T>(object: T, key: K): T[K] {
  return object[key];
}

export function pair<T, U>(first: T, second: U): [T, U] {
  return [first, second];
}

export type ApiResult<T, E = string> =
  | { ok: true; data: T }
  | { ok: false; error: E };

export function updateById<T, Id>(
  items: readonly T[],
  id: Id,
  getId: (item: T) => Id,
  update: (item: T) => T
): T[] {
  return items.map((item) => (getId(item) === id ? update(item) : item));
}

export function groupBy<T>(
  items: readonly T[],
  getKey: (item: T) => string
): Record<string, T[]> {
  const groups: Record<string, T[]> = {};

  for (const item of items) {
    const key = getKey(item);

    if (!groups[key]) {
      groups[key] = [];
    }

    groups[key].push(item);
  }

  return groups;
}

export function demoGenerics(recipes: Recipe[]): {
  firstTitle: string;
  grouped: Record<string, Recipe[]>;
  previews: RecipePreview[];
  favoriteToggled: Recipe[];
} {
  let firstTitle = "Нет рецептов";

  if (recipes.length > 0) {
    firstTitle = getProperty(recipes[0], "title");
  }

  const grouped = groupBy(recipes, (recipe) => recipe.category);

  const previews: RecipePreview[] = recipes.map((recipe) => ({
    id: recipe.id,
    title: recipe.title,
    category: recipe.category
  }));

  let favoriteToggled: Recipe[] = [];

  if (recipes.length > 0) {
    favoriteToggled = updateById(
      recipes,
      recipes[0].id,
      (recipe) => recipe.id,
      (recipe) => ({ ...recipe, favorite: !recipe.favorite })
    );
  }

  return { firstTitle, grouped, previews, favoriteToggled };
}
