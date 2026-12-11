import express from "express";
import cors from "cors";
import { randomUUID } from "node:crypto";
import { pool } from "./db.js";

const app = express();
const PORT = Number(process.env.PORT || 3001);
const CATEGORIES = new Set(["Завтрак", "Обед", "Ужин", "Десерт"]);

app.use(
  cors({
    origin: [
      "http://localhost:3000",
      "http://127.0.0.1:3000",
      "http://localhost:5000",
      "http://127.0.0.1:5000"
    ],
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"]
  })
);
app.use(express.json({ limit: "1mb" }));

const asyncHandler = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next);
};

function hasOwn(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key);
}

function isHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function normalizeIngredients(value) {
  if (Array.isArray(value)) return value.map(String);

  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
      return [];
    }
  }

  return [];
}

function normalizeRecipe(row) {
  const recipe = {
    id: String(row.id),
    title: row.title,
    category: row.category,
    servings: Number(row.servings),
    cookingTime: Number(row.cookingTime),
    ingredients: normalizeIngredients(row.ingredients),
    instructions: row.instructions,
    favorite: Boolean(row.favorite)
  };

  if (row.imageUrl) {
    recipe.imageUrl = String(row.imageUrl);
  }

  return recipe;
}

function validateRecipe(input, partial = false) {
  const errors = [];
  const value = {};

  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { errors: ["Тело запроса должно быть JSON-объектом"], value };
  }

  const shouldCheck = (key) => !partial || hasOwn(input, key);

  if (shouldCheck("title")) {
    const title = typeof input.title === "string" ? input.title.trim() : "";
    if (!title || title.length > 80) {
      errors.push("title: строка от 1 до 80 символов");
    } else {
      value.title = title;
    }
  }

  if (shouldCheck("category")) {
    if (!CATEGORIES.has(input.category)) {
      errors.push("category: одно из значений Завтрак, Обед, Ужин, Десерт");
    } else {
      value.category = input.category;
    }
  }

  if (shouldCheck("servings")) {
    if (!Number.isInteger(input.servings) || input.servings < 1 || input.servings > 30) {
      errors.push("servings: целое число от 1 до 30");
    } else {
      value.servings = input.servings;
    }
  }

  if (shouldCheck("cookingTime")) {
    if (
      !Number.isInteger(input.cookingTime) ||
      input.cookingTime < 1 ||
      input.cookingTime > 600
    ) {
      errors.push("cookingTime: целое число от 1 до 600");
    } else {
      value.cookingTime = input.cookingTime;
    }
  }

  if (shouldCheck("ingredients")) {
    const ingredients = input.ingredients;
    const valid =
      Array.isArray(ingredients) &&
      ingredients.length > 0 &&
      ingredients.every((item) => typeof item === "string" && item.trim().length > 0);

    if (!valid) {
      errors.push("ingredients: непустой массив строк");
    } else {
      value.ingredients = ingredients.map((item) => item.trim());
    }
  }

  if (shouldCheck("instructions")) {
    const instructions =
      typeof input.instructions === "string" ? input.instructions.trim() : "";
    if (!instructions) {
      errors.push("instructions: непустая строка");
    } else {
      value.instructions = instructions;
    }
  }

  if (shouldCheck("favorite")) {
    if (!hasOwn(input, "favorite")) {
      value.favorite = false;
    } else if (typeof input.favorite !== "boolean") {
      errors.push("favorite: boolean");
    } else {
      value.favorite = input.favorite;
    }
  }

  if (shouldCheck("imageUrl")) {
    if (!hasOwn(input, "imageUrl") || input.imageUrl === null || input.imageUrl === "") {
      value.imageUrl = null;
    } else if (
      typeof input.imageUrl === "string" &&
      input.imageUrl.length <= 500 &&
      isHttpUrl(input.imageUrl)
    ) {
      value.imageUrl = input.imageUrl.trim();
    } else {
      errors.push("imageUrl: http(s)-ссылка до 500 символов или пустое значение");
    }
  }

  if (partial && Object.keys(value).length === 0 && errors.length === 0) {
    errors.push("Нет полей для изменения");
  }

  return { errors, value };
}

app.get(
  "/api/recipes",
  asyncHandler(async (req, res) => {
    const raw = req.query.title_like ?? req.query.q ?? "";
    const search = (Array.isArray(raw) ? raw[0] : String(raw)).trim();

    const sql = [
      "SELECT id, title, category, servings, cookingTime, ingredients, instructions, favorite, imageUrl",
      "FROM recipes"
    ];

    const params = [];

    if (search) {
      sql.push("WHERE title LIKE ?");
      params.push(`%${search}%`);
    }

    sql.push("ORDER BY createdAt ASC, title ASC");

    const [rows] = await pool.query(sql.join(" "), params);
    res.json(rows.map(normalizeRecipe));
  })
);

app.get(
  "/api/recipes/:id",
  asyncHandler(async (req, res) => {
    const [rows] = await pool.query(
      "SELECT id, title, category, servings, cookingTime, ingredients, instructions, favorite, imageUrl FROM recipes WHERE id = ?",
      [req.params.id]
    );

    if (rows.length === 0) {
      res.status(404).json({ error: "Рецепт не найден" });
      return;
    }

    res.json(normalizeRecipe(rows[0]));
  })
);

app.post(
  "/api/recipes",
  asyncHandler(async (req, res) => {
    const { errors, value } = validateRecipe(req.body);

    if (errors.length > 0) {
      res.status(400).json({ error: errors.join("; ") });
      return;
    }

    const id = randomUUID();

    await pool.query(
      `INSERT INTO recipes
        (id, title, category, servings, cookingTime, ingredients, instructions, favorite, imageUrl)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        value.title,
        value.category,
        value.servings,
        value.cookingTime,
        JSON.stringify(value.ingredients),
        value.instructions,
        value.favorite ? 1 : 0,
        value.imageUrl
      ]
    );

    res.status(201).json(
      normalizeRecipe({
        id,
        ...value,
        favorite: Boolean(value.favorite),
        imageUrl: value.imageUrl
      })
    );
  })
);

app.patch(
  "/api/recipes/:id",
  asyncHandler(async (req, res) => {
    const { errors, value } = validateRecipe(req.body, true);

    if (errors.length > 0) {
      res.status(400).json({ error: errors.join("; ") });
      return;
    }

    const fields = [];
    const params = [];

    for (const [key, fieldValue] of Object.entries(value)) {
      fields.push(`\`${key}\` = ?`);

      if (key === "ingredients") {
        params.push(JSON.stringify(fieldValue));
      } else if (key === "favorite") {
        params.push(fieldValue ? 1 : 0);
      } else {
        params.push(fieldValue);
      }
    }

    params.push(req.params.id);
    const [result] = await pool.query(
      `UPDATE recipes SET ${fields.join(", ")} WHERE id = ?`,
      params
    );

    if (result.affectedRows === 0) {
      res.status(404).json({ error: "Рецепт не найден" });
      return;
    }

    const [rows] = await pool.query(
      "SELECT id, title, category, servings, cookingTime, ingredients, instructions, favorite, imageUrl FROM recipes WHERE id = ?",
      [req.params.id]
    );

    res.json(normalizeRecipe(rows[0]));
  })
);

app.delete(
  "/api/recipes/:id",
  asyncHandler(async (req, res) => {
    const [result] = await pool.query("DELETE FROM recipes WHERE id = ?", [req.params.id]);

    if (result.affectedRows === 0) {
      res.status(404).json({ error: "Рецепт не найден" });
      return;
    }

    res.status(204).end();
  })
);

app.use("/api", (_req, res) => {
  res.status(404).json({ error: "Маршрут не найден" });
});

app.use((error, _req, res, _next) => {
  console.error("Ошибка запроса:", error.code || error.message || error);

  if (res.headersSent) return;

  res.status(500).json({ error: "Внутренняя ошибка сервера" });
});

app.listen(PORT, () => {
  console.log(`API: http://localhost:${PORT}/api/recipes`);
});

pool
  .query("SELECT 1")
  .then(() => console.log("Подключение к MySQL установлено."))
  .catch((error) => {
    console.error("Не удалось подключиться к MySQL:", error.code || error.message || error);
    console.error("Проверьте .env и что сервер MySQL запущен.");
  });
