import { readFile } from "node:fs/promises";
import { pool } from "./db.js";

const sourceUrl = new URL("../db.json", import.meta.url);

async function seed() {
  const text = await readFile(sourceUrl, "utf8");
  const source = JSON.parse(text);
  const recipes = Array.isArray(source) ? source : source.recipes;

  if (!Array.isArray(recipes) || recipes.length === 0) {
    throw new Error("В db.json не найден непустой массив recipes.");
  }

  let imported = 0;

  for (const recipe of recipes) {
    await pool.query(
      `INSERT INTO recipes
        (id, title, category, servings, cookingTime, ingredients, instructions, favorite, imageUrl)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         title = VALUES(title),
         category = VALUES(category),
         servings = VALUES(servings),
         cookingTime = VALUES(cookingTime),
         ingredients = VALUES(ingredients),
         instructions = VALUES(instructions),
         favorite = VALUES(favorite),
         imageUrl = VALUES(imageUrl)`,
      [
        String(recipe.id),
        recipe.title,
        recipe.category,
        recipe.servings,
        recipe.cookingTime,
        JSON.stringify(recipe.ingredients),
        recipe.instructions,
        recipe.favorite ? 1 : 0,
        recipe.imageUrl || null
      ]
    );

    imported += 1;
  }

  const [rows] = await pool.query("SELECT COUNT(*) AS total FROM recipes");
  console.log(`Импортировано записей: ${imported}. Всего в таблице: ${rows[0].total}.`);
}

seed()
  .catch((error) => {
    console.error("Ошибка импорта:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
