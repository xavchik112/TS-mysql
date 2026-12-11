import { CATEGORY_LABELS } from "./recipes.js";
import { CATEGORIES } from "./types.js";
import type { Category, Recipe } from "./types.js";

function requireElement<T extends HTMLElement>(selector: string): T {
  const element = document.querySelector<T>(selector);

  if (!element) {
    throw new Error(`Не найден элемент: ${selector}`);
  }

  return element;
}

export const searchInput = requireElement<HTMLInputElement>("#search");
export const categoryFilter = requireElement<HTMLSelectElement>("#category-filter");
export const favoritesOnly = requireElement<HTMLInputElement>("#favorites-only");
export const maxTimeOnly = requireElement<HTMLInputElement>("#max-time-only");
export const sortSelect = requireElement<HTMLSelectElement>("#sort-select");
export const clearFiltersButton = requireElement<HTMLButtonElement>("#clear-filters");

export const recipeForm = requireElement<HTMLFormElement>("#recipe-form");
export const recipeList = requireElement<HTMLDivElement>("#recipe-list");
export const listMessage = requireElement<HTMLParagraphElement>("#list-message");
export const retryButton = requireElement<HTMLButtonElement>("#retry-button");
export const notice = requireElement<HTMLParagraphElement>("#notice");
export const formMessage = requireElement<HTMLParagraphElement>("#form-message");
export const resultsCount = requireElement<HTMLParagraphElement>("#results-count");
export const categoryCounts = requireElement<HTMLParagraphElement>("#category-counts");

export const pagination = requireElement<HTMLDivElement>("#pagination");
export const prevPageButton = requireElement<HTMLButtonElement>("#prev-page");
export const nextPageButton = requireElement<HTMLButtonElement>("#next-page");
export const pageInfo = requireElement<HTMLSpanElement>("#page-info");

export const recentSection = requireElement<HTMLElement>("#recent-section");
export const recentRecipesContainer = requireElement<HTMLDivElement>("#recent-recipes");

export const editSection = requireElement<HTMLElement>("#edit-section");
export const editForm = requireElement<HTMLFormElement>("#edit-form");
export const editTitle = requireElement<HTMLInputElement>("#edit-title");
export const editCategory = requireElement<HTMLSelectElement>("#edit-category");
export const editServings = requireElement<HTMLInputElement>("#edit-servings");
export const editTime = requireElement<HTMLInputElement>("#edit-time");
export const editIngredients = requireElement<HTMLTextAreaElement>("#edit-ingredients");
export const editInstructions = requireElement<HTMLTextAreaElement>("#edit-instructions");
export const editImage = requireElement<HTMLInputElement>("#edit-image");
export const editMessage = requireElement<HTMLParagraphElement>("#edit-message");
export const cancelEditButton = requireElement<HTMLButtonElement>("#edit-cancel");

function safeImageUrl(value: string | undefined): string | null {
  if (!value) return null;

  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

export function renderMessage(message: string, kind: "loading" | "error" | "" = ""): void {
  listMessage.textContent = message;
  listMessage.className = kind;
  listMessage.hidden = message === "";
  recipeList.hidden = message !== "";

  if (message) {
    resultsCount.textContent = "";
    categoryCounts.replaceChildren();
  }
}

export function renderNotice(message: string, kind: "error" | "success" | "" = ""): void {
  notice.textContent = message;
  notice.className = kind;
  notice.hidden = message === "";
}

export function renderRecipes(recipes: Recipe[], total = recipes.length): void {
  listMessage.hidden = true;
  recipeList.hidden = false;
  recipeList.replaceChildren();
  resultsCount.textContent = `Найдено рецептов: ${total}`;

  if (recipes.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "Ничего не найдено. Измените фильтр.";
    recipeList.append(empty);
    return;
  }

  for (const recipe of recipes) {
    const card = document.createElement("article");
    card.className = "recipe-card";

    const photoUrl = safeImageUrl(recipe.imageUrl);
    if (photoUrl) {
      const image = document.createElement("img");
      image.className = "recipe-image";
      image.src = photoUrl;
      image.alt = recipe.title;
      image.loading = "lazy";
      image.addEventListener("error", () => image.remove());
      card.append(image);
    }

    const title = document.createElement("h3");
    title.textContent = recipe.title;

    const meta = document.createElement("p");
    meta.className = "recipe-meta";
    meta.textContent = `${recipe.category} · ${recipe.cookingTime} мин. · ${recipe.servings} порц.`;

    const ingredients = document.createElement("p");
    ingredients.textContent = `Ингредиенты: ${recipe.ingredients.join(", ")}`;

    const instructions = document.createElement("p");
    instructions.className = "recipe-instructions";
    instructions.textContent = recipe.instructions;

    const actions = document.createElement("div");
    actions.className = "card-actions";

    const favoriteButton = document.createElement("button");
    favoriteButton.type = "button";
    favoriteButton.dataset.action = "favorite";
    favoriteButton.dataset.id = recipe.id;
    favoriteButton.textContent = recipe.favorite ? "★ Убрать из избранного" : "☆ В избранное";

    const detailsButton = document.createElement("button");
    detailsButton.type = "button";
    detailsButton.dataset.action = "details";
    detailsButton.dataset.id = recipe.id;
    detailsButton.textContent = "Подробнее";

    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.dataset.action = "edit";
    editButton.dataset.id = recipe.id;
    editButton.textContent = "Редактировать";

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "danger";
    deleteButton.dataset.action = "delete";
    deleteButton.dataset.id = recipe.id;
    deleteButton.textContent = "Удалить";

    actions.append(favoriteButton, detailsButton, editButton, deleteButton);
    card.append(title, meta, ingredients, instructions, actions);
    recipeList.append(card);
  }
}

export function renderCategoryCounts(counts: Record<Category, number>): void {
  categoryCounts.replaceChildren();

  for (const category of CATEGORIES) {
    const item = document.createElement("span");
    item.className = "category-count";
    item.textContent = `${CATEGORY_LABELS[category]}: ${counts[category]}`;
    categoryCounts.append(item);
  }
}

export function renderRecentRecipes(
  container: HTMLElement,
  recipes: Recipe[],
  ids: string[]
): void {
  container.replaceChildren();
  let shown = 0;

  for (const id of ids) {
    const recipe = recipes.find((item) => item.id === id);
    if (!recipe) continue;

    const button = document.createElement("button");
    button.type = "button";
    button.className = "recent-button";
    button.dataset.action = "details";
    button.dataset.id = recipe.id;
    button.textContent = `${recipe.title} · ${recipe.category}`;
    container.append(button);
    shown += 1;
  }

  recentSection.hidden = shown === 0;
}
