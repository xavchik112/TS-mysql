import type { Recipe } from "./types.js";

export type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "success"; recipes: Recipe[] };

export function assertNever(value: never): never {
  throw new Error(`Необработанное состояние: ${String(value)}`);
}

export function errorMessage(error: unknown): string {
  if (error instanceof TypeError) {
    return "Не удалось подключиться к серверу. Проверьте, что API запущен.";
  }

  if (error instanceof Error) {
    return error.message;
  }

  return "Неизвестная ошибка";
}
