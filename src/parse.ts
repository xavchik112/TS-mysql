import { CATEGORIES } from "./types.js";
import type { Category, Recipe } from "./types.js";

const FORMAT_ERROR = "Сервер вернул данные неожиданного формата";

export function isCategory(value: unknown): value is Category {
  return typeof value === "string" && (CATEGORIES as readonly string[]).includes(value);
}

export function isNumberInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
}

export function isRecipe(value: unknown): value is Recipe {
  if (typeof value !== "object" || value === null) return false;

  const item = value as Record<string, unknown>;

  return (
    typeof item.id === "string" &&
    typeof item.title === "string" &&
    item.title.trim().length > 0 &&
    isCategory(item.category) &&
    isNumberInRange(item.servings, 1, 30) &&
    isNumberInRange(item.cookingTime, 1, 600) &&
    Array.isArray(item.ingredients) &&
    item.ingredients.every((x: unknown) => typeof x === "string") &&
    typeof item.instructions === "string" &&
    typeof item.favorite === "boolean" &&
    (item.imageUrl === undefined || typeof item.imageUrl === "string")
  );
}

export function parseRecipe(data: unknown): Recipe {
  if (typeof data !== "object" || data === null) {
    throw new Error(FORMAT_ERROR);
  }

  const item = data as Record<string, unknown>;
  const recipe = {
    ...item,
    id: typeof item.id === "number" ? String(item.id) : item.id
  };

  if (!isRecipe(recipe)) {
    throw new Error(FORMAT_ERROR);
  }

  return recipe;
}

export function parseRecipes(data: unknown): Recipe[] {
  if (!Array.isArray(data)) {
    throw new Error(FORMAT_ERROR);
  }

  return data.map(parseRecipe);
}
