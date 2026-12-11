import { parseRecipe, parseRecipes } from "./parse.js";
import type { NewRecipe, Recipe, RecipeUpdate } from "./types.js";

const API_URL = "http://localhost:3001/api/recipes";

async function request(url: string, options: RequestInit = {}): Promise<unknown> {
  const response = await fetch(url, options);

  if (!response.ok) {
    throw new Error(`Сервер вернул ошибку: ${response.status}`);
  }

  if (response.status === 204) {
    return null;
  }

  return response.json();
}

export async function fetchRecipes(query = "", signal?: AbortSignal): Promise<Recipe[]> {
  const search = query.trim();
  const url = search ? `${API_URL}?title_like=${encodeURIComponent(search)}` : API_URL;
  const data = await request(url, { signal });

  return parseRecipes(data);
}

export type FetchRecipesResult = Awaited<ReturnType<typeof fetchRecipes>>;

export type FetchRecipesArguments = Parameters<typeof fetchRecipes>;

export async function createRecipeOnServer(recipe: NewRecipe): Promise<Recipe> {
  const data = await request(API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(recipe)
  });

  return parseRecipe(data);
}

export async function updateRecipeOnServer(
  id: Recipe["id"],
  changes: RecipeUpdate
): Promise<Recipe> {
  const data = await request(`${API_URL}/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(changes)
  });

  return parseRecipe(data);
}

export async function deleteRecipeOnServer(id: string): Promise<void> {
  await request(`${API_URL}/${id}`, { method: "DELETE" });
}
