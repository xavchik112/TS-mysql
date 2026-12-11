import {
  createRecipeOnServer,
  deleteRecipeOnServer,
  fetchRecipes,
  updateRecipeOnServer
} from "./api.js";
import { debounce } from "./debounce.js";
import { countByCategory, deleteRecipe, filterRecipes, paginate, sortRecipes } from "./recipes.js";
import { addRecentId, loadRecentIds } from "./recent.js";
import { withRetry } from "./retry.js";
import { assertNever, errorMessage } from "./state.js";
import type { LoadState } from "./state.js";
import { CATEGORIES } from "./types.js";
import type {
  Category,
  NewRecipe,
  Recipe,
  RecipeFilter,
  RecipeSortKey,
  RecipeUpdate,
  SortDirection
} from "./types.js";
import {
  cancelEditButton,
  categoryFilter,
  clearFiltersButton,
  editCategory,
  editForm,
  editImage,
  editIngredients,
  editInstructions,
  editMessage,
  editSection,
  editServings,
  editTime,
  editTitle,
  favoritesOnly,
  formMessage,
  maxTimeOnly,
  nextPageButton,
  pageInfo,
  pagination,
  prevPageButton,
  recipeForm,
  recipeList,
  recentRecipesContainer,
  renderCategoryCounts,
  renderMessage,
  renderNotice,
  renderRecentRecipes,
  renderRecipes,
  retryButton,
  searchInput,
  sortSelect
} from "./ui.js";

let state: LoadState = { status: "loading" };
let searchController: AbortController | null = null;
let editingId: string | null = null;
let currentPage = 1;
const pageSize = 6;
let editFormDirty = false;

type SortConfig = { key: RecipeSortKey; direction: SortDirection };

function isCategory(value: unknown): value is Category {
  return typeof value === "string" && (CATEGORIES as readonly string[]).includes(value);
}

function textOf(id: string): string {
  const element = document.querySelector<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(
    `#${id}`
  );
  return element?.value ?? "";
}

function setFormMessage(text: string, kind: "error" | "success" | ""): void {
  formMessage.textContent = text;
  formMessage.className = kind;
}

function setEditMessage(text: string, kind: "error" | "success" | ""): void {
  editMessage.textContent = text;
  editMessage.className = kind;
}

function getFilter(): RecipeFilter {
  return {
    query: "",
    category: isCategory(categoryFilter.value) ? categoryFilter.value : "Все",
    favoritesOnly: favoritesOnly.checked,
    maxTime: maxTimeOnly.checked ? 30 : null
  };
}

function getSort(): SortConfig | null {
  switch (sortSelect.value) {
    case "title-asc":
      return { key: "title", direction: "asc" };
    case "title-desc":
      return { key: "title", direction: "desc" };
    case "servings-asc":
      return { key: "servings", direction: "asc" };
    case "servings-desc":
      return { key: "servings", direction: "desc" };
    case "time-asc":
      return { key: "cookingTime", direction: "asc" };
    case "time-desc":
      return { key: "cookingTime", direction: "desc" };
    default:
      return null;
  }
}

function updatePagination(totalPages: number): void {
  pagination.hidden = totalPages <= 1;
  pageInfo.textContent = `Страница ${currentPage} из ${totalPages}`;
  prevPageButton.disabled = currentPage <= 1;
  nextPageButton.disabled = currentPage >= totalPages;
}

function refreshRecent(): void {
  if (state.status !== "success") return;

  renderRecentRecipes(recentRecipesContainer, state.recipes, loadRecentIds());
}

function render(): void {
  retryButton.hidden = state.status !== "error";
  pagination.hidden = true;

  switch (state.status) {
    case "loading":
      renderMessage("Загружаем рецепты…", "loading");
      return;

    case "error":
      renderMessage(state.message, "error");
      return;

    case "success": {
      const filtered = filterRecipes(state.recipes, getFilter());
      const sort = getSort();
      const sorted = sort ? sortRecipes(filtered, sort.key, sort.direction) : filtered;

      const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
      if (currentPage > totalPages) currentPage = totalPages;

      renderRecipes(paginate(sorted, currentPage, pageSize), sorted.length);
      renderCategoryCounts(countByCategory(state.recipes));
      updatePagination(totalPages);
      refreshRecent();
      return;
    }

    default:
      assertNever(state);
  }
}

function updateRecipes(update: (recipes: Recipe[]) => Recipe[]): void {
  if (state.status !== "success") return;

  state = { status: "success", recipes: update(state.recipes) };
  render();
}

async function init(): Promise<void> {
  searchController?.abort();
  searchController = null;
  state = { status: "loading" };
  render();

  try {
    const recipes = await withRetry(() => fetchRecipes(), 3, 1000);
    state = { status: "success", recipes };
  } catch (error) {
    state = { status: "error", message: errorMessage(error) };
  }

  render();
}

const runSearch = debounce((query: string): void => {
  void loadSearch(query);
}, 400);

async function loadSearch(query: string): Promise<void> {
  searchController?.abort();

  const controller = new AbortController();
  searchController = controller;
  state = { status: "loading" };
  render();

  try {
    const recipes = await fetchRecipes(query, controller.signal);
    if (controller.signal.aborted) return;

    state = { status: "success", recipes };
    render();
  } catch (error) {
    if (controller.signal.aborted) return;

    state = { status: "error", message: errorMessage(error) };
    render();
  }
}

function buildRecipe(mode: "add" | "edit" = "add"): {
  recipe: NewRecipe | null;
  error: string | null;
} {
  const prefix = mode === "add" ? "recipe" : "edit";
  const title = textOf(`${prefix}-title`).trim();
  const instructions = textOf(`${prefix}-instructions`).trim();
  const ingredients = textOf(`${prefix}-ingredients`)
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  const servings = Number(textOf(`${prefix}-servings`));
  const cookingTime = Number(textOf(`${prefix}-time`));
  const category = textOf(`${prefix}-category`);
  const image = textOf(`${prefix}-image`).trim();

  if (!title) return { recipe: null, error: "Укажите название рецепта." };
  if (title.length > 80) {
    return { recipe: null, error: "Название не должно превышать 80 символов." };
  }
  if (!isCategory(category)) return { recipe: null, error: "Выберите категорию." };
  if (!Number.isInteger(servings) || servings < 1 || servings > 30) {
    return { recipe: null, error: "Количество порций должно быть целым числом от 1 до 30." };
  }
  if (!Number.isInteger(cookingTime) || cookingTime < 1 || cookingTime > 600) {
    return { recipe: null, error: "Время приготовления должно быть от 1 до 600 минут." };
  }
  if (ingredients.length === 0) {
    return { recipe: null, error: "Добавьте хотя бы один ингредиент." };
  }
  if (!instructions) {
    return { recipe: null, error: "Заполните инструкцию приготовления." };
  }

  if (image) {
    try {
      const url = new URL(image);
      if (url.protocol !== "http:" && url.protocol !== "https:") {
        return {
          recipe: null,
          error: "Ссылка на изображение должна начинаться с http:// или https://."
        };
      }
    } catch {
      return { recipe: null, error: "Ссылка на изображение указана неверно." };
    }
  }

  return {
    recipe: {
      title,
      category,
      servings,
      cookingTime,
      ingredients,
      instructions,
      favorite: false,
      imageUrl: image || undefined
    },
    error: null
  };
}

function showRecipeDetails(id: string): void {
  if (state.status !== "success") return;

  const recipe = state.recipes.find((item) => item.id === id);
  if (!recipe) {
    renderNotice("Этот рецепт уже удалён и недоступен.", "error");
    return;
  }

  window.alert(
    [
      recipe.title,
      `${recipe.category} · ${recipe.cookingTime} мин. · ${recipe.servings} порц.`,
      "",
      `Ингредиенты: ${recipe.ingredients.join(", ")}`,
      "",
      recipe.instructions
    ].join("\n")
  );

  addRecentId(id);
  refreshRecent();
}

function openEditForm(id: string): void {
  if (state.status !== "success") return;

  const recipe = state.recipes.find((item) => item.id === id);
  if (!recipe) return;

  editingId = id;
  editTitle.value = recipe.title;
  editCategory.value = recipe.category;
  editServings.value = String(recipe.servings);
  editTime.value = String(recipe.cookingTime);
  editIngredients.value = recipe.ingredients.join(", ");
  editInstructions.value = recipe.instructions;
  editImage.value = recipe.imageUrl ?? "";
  setEditMessage("", "");

  editFormDirty = false;

  editSection.hidden = false;
  editSection.scrollIntoView({ behavior: "smooth", block: "start" });
}

function closeEditForm(): void {
  editingId = null;
  editFormDirty = false;
  editSection.hidden = true;
  editForm.reset();
  setEditMessage("", "");
}

searchInput.addEventListener("input", () => {
  currentPage = 1;
  searchController?.abort();
  runSearch(searchInput.value);
});

categoryFilter.addEventListener("change", () => {
  currentPage = 1;
  render();
});

favoritesOnly.addEventListener("change", () => {
  currentPage = 1;
  render();
});

maxTimeOnly.addEventListener("change", () => {
  currentPage = 1;
  render();
});

sortSelect.addEventListener("change", () => {
  currentPage = 1;
  render();
});

clearFiltersButton.addEventListener("click", () => {
  searchInput.value = "";
  categoryFilter.value = "Все";
  favoritesOnly.checked = false;
  maxTimeOnly.checked = false;
  sortSelect.value = "default";
  currentPage = 1;
  void init();
  searchInput.focus();
});

retryButton.addEventListener("click", () => {
  void init();
});

prevPageButton.addEventListener("click", () => {
  if (currentPage <= 1) return;
  currentPage -= 1;
  render();
});

nextPageButton.addEventListener("click", () => {
  currentPage += 1;
  render();
});

cancelEditButton.addEventListener("click", () => {
  if (
    editFormDirty &&
    !window.confirm("Отменить редактирование? Введённые изменения будут потеряны.")
  ) {
    return;
  }

  closeEditForm();
});

editForm.addEventListener("input", () => {
  editFormDirty = true;
});

window.addEventListener("beforeunload", (event) => {
  if (!editFormDirty) return;

  event.preventDefault();
  event.returnValue = "";
});

recentRecipesContainer.addEventListener("click", (event: MouseEvent) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;

  const button = target.closest<HTMLButtonElement>('button[data-action="details"]');
  const id = button?.dataset.id;
  if (id) showRecipeDetails(id);
});

recipeList.addEventListener("click", (event: MouseEvent) => {
  void handleCardClick(event);
});

async function handleCardClick(event: MouseEvent): Promise<void> {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;

  const button = target.closest<HTMLButtonElement>("button[data-action]");
  if (!button) return;

  const id = button.dataset.id;
  const action = button.dataset.action;
  if (!id || !action || state.status !== "success") return;

  const recipe = state.recipes.find((item) => item.id === id);
  if (!recipe) return;

  if (action === "details") {
    showRecipeDetails(id);
    return;
  }

  if (action === "edit") {
    openEditForm(id);
    return;
  }

  renderNotice("");

  try {
    button.disabled = true;

    if (action === "favorite") {
      const updated = await updateRecipeOnServer(id, { favorite: !recipe.favorite });
      updateRecipes((recipes) =>
        recipes.map((item) => (item.id === updated.id ? updated : item))
      );
      renderNotice(
        updated.favorite ? "Рецепт добавлен в избранное." : "Рецепт убран из избранного.",
        "success"
      );
      return;
    }

    if (action === "delete") {
      if (!window.confirm(`Удалить рецепт «${recipe.title}»? Действие нельзя отменить.`)) {
        return;
      }

      await deleteRecipeOnServer(id);
      if (editingId === id) closeEditForm();
      updateRecipes((recipes) => deleteRecipe(recipes, id));
      renderNotice("Рецепт удалён.", "success");
    }
  } catch (error) {
    renderNotice(`Не удалось выполнить действие: ${errorMessage(error)}`, "error");
  } finally {
    button.disabled = false;
  }
}

recipeForm.addEventListener("submit", (event: SubmitEvent) => {
  void submitRecipe(event);
});

async function submitRecipe(event: SubmitEvent): Promise<void> {
  event.preventDefault();

  const { recipe, error } = buildRecipe();
  if (!recipe || error) {
    setFormMessage(error ?? "Проверьте поля формы.", "error");
    return;
  }

  const submitButton = recipeForm.querySelector<HTMLButtonElement>('button[type="submit"]');

  try {
    if (submitButton) submitButton.disabled = true;
    const created = await createRecipeOnServer(recipe);
    currentPage = 1;
    updateRecipes((recipes) => [created, ...recipes]);
    recipeForm.reset();
    setFormMessage("Рецепт добавлен и сохранён на сервере.", "success");
    renderNotice("Рецепт добавлен.", "success");
  } catch (submitError) {
    setFormMessage(`Не удалось сохранить рецепт: ${errorMessage(submitError)}`, "error");
  } finally {
    if (submitButton) submitButton.disabled = false;
  }
}

editForm.addEventListener("submit", (event: SubmitEvent) => {
  void submitEdit(event);
});

async function submitEdit(event: SubmitEvent): Promise<void> {
  event.preventDefault();
  if (!editingId) return;

  const { recipe, error } = buildRecipe("edit");
  if (!recipe || error) {
    setEditMessage(error ?? "Проверьте поля формы.", "error");
    return;
  }

  const changes: RecipeUpdate = {
    title: recipe.title,
    category: recipe.category,
    servings: recipe.servings,
    cookingTime: recipe.cookingTime,
    ingredients: recipe.ingredients,
    instructions: recipe.instructions,

    imageUrl: recipe.imageUrl ?? ""
  };

  try {
    const updated = await updateRecipeOnServer(editingId, changes);
    updateRecipes((recipes) =>
      recipes.map((item) => (item.id === updated.id ? updated : item))
    );

    editFormDirty = false;
    closeEditForm();
    setFormMessage("Изменения сохранены.", "success");
    renderNotice("Изменения сохранены.", "success");
  } catch (submitError) {
    setEditMessage(`Не удалось сохранить изменения: ${errorMessage(submitError)}`, "error");
  }
}

void init();
