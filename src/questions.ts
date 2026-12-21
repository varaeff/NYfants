import { createClient } from "@supabase/supabase-js";
export type Pool = "quiz" | "blitz";
export interface Question {
  id: string;
  pool: Pool;
  text: string;
}
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;
const client = url && key ? createClient(url, key) : null;
function database() {
  if (!client)
    throw new Error(
      "Подключение к базе не настроено. Проверьте переменные окружения.",
    );
  return client;
}
export async function loadQuestions(pool: Pool): Promise<Question[]> {
  const result: Question[] = [];
  const size = 500;
  for (let offset = 0; ; offset += size) {
    const { data, error } = await database()
      .from("questions")
      .select("id,pool,text")
      .eq("pool", pool)
      .order("id")
      .range(offset, offset + size - 1);
    if (error) throw error;
    const rows = data as Question[];
    result.push(...rows);
    if (rows.length < size) return result;
  }
}
export async function addQuestions(pool: Pool, lines: string[]): Promise<void> {
  const { error } = await database()
    .from("questions")
    .insert(lines.map((text) => ({ pool, text })));
  if (error) throw error;
}
export async function editQuestion(id: string, text: string): Promise<void> {
  const { data, error } = await database()
    .from("questions")
    .update({ text })
    .eq("id", id)
    .select("id");
  if (error) throw error;
  if (!data.length) throw new Error("Вопрос уже удалён. Обновите список.");
}
export async function deleteQuestion(id: string): Promise<void> {
  const { data, error } = await database()
    .from("questions")
    .delete()
    .eq("id", id)
    .select("id");
  if (error) throw error;
  if (!data.length) throw new Error("Вопрос уже удалён. Обновите список.");
}
export function shuffled<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}
