export const CATEGORIES = ["Завтрак", "Обед", "Ужин", "Десерт"] as const;

export type Category = (typeof CATEGORIES)[number];

export interface Recipe {
  readonly id: string;
  title: string;
  category: Category;
  servings: number;
  cookingTime: number;
  ingredients: string[];
  instructions: string;
  favorite: boolean;
  imageUrl?: string;
}

export type NewRecipe = Omit<Recipe, "id">;

export type RecipeUpdate = Partial<Omit<Recipe, "id">>;

export type RecipeFilter = {
  query: string;
  category: Category | "Все";
  favoritesOnly: boolean;
  maxTime: number | null;
};

export type RecipeSortKey = keyof Pick<Recipe, "title" | "servings" | "cookingTime">;

export type RecipeSortValue = Recipe[RecipeSortKey];

export type SortDirection = "asc" | "desc";

export type RecipeSortOption =
  | "default"
  | "title-asc"
  | "title-desc"
  | "servings-asc"
  | "servings-desc"
  | "time-asc"
  | "time-desc";

export type CategoryLabels = Record<Category, string>;

export type RecipePreview = Pick<Recipe, "id" | "title" | "category">;

export type CompleteRecipeDraft = Required<RecipeUpdate>;

export type ReadonlyRecipe = Readonly<Recipe>;

export type CategoryCounts = Record<Category, number>;

export type RecipeFieldWithoutId = Exclude<keyof Recipe, "id">;

export type TextRecipeField = Extract<keyof Recipe, "title" | "category" | "instructions">;
