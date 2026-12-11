-- sql/schema.sql
CREATE DATABASE IF NOT EXISTS culinary_app
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE culinary_app;

CREATE TABLE IF NOT EXISTS recipes (
  id VARCHAR(50) PRIMARY KEY,
  title VARCHAR(80) NOT NULL,
  category VARCHAR(30) NOT NULL,
  servings INT NOT NULL,
  cookingTime INT NOT NULL,
  ingredients JSON NOT NULL,
  instructions TEXT NOT NULL,
  favorite BOOLEAN NOT NULL DEFAULT FALSE,
  imageUrl VARCHAR(500) NULL,
  createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_recipes_category (category),
  KEY idx_recipes_title (title)
);
