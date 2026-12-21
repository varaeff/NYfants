// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import App from "./App.vue";
import {
  addQuestions,
  deleteQuestion,
  editQuestion,
  loadQuestions,
  type Pool,
  type Question,
} from "./questions";

vi.mock("./questions", async (importOriginal) => {
  const original = await importOriginal<typeof import("./questions")>();
  return {
    ...original,
    loadQuestions: vi.fn(),
    addQuestions: vi.fn(),
    editQuestion: vi.fn(),
    deleteQuestion: vi.fn(),
  };
});

const mockedLoad = vi.mocked(loadQuestions);
const mockedAdd = vi.mocked(addQuestions);
const mockedEdit = vi.mocked(editQuestion);
const mockedDelete = vi.mocked(deleteQuestion);
let wrapper: VueWrapper;
const items = (pool: Pool, count: number): Question[] =>
  Array.from({ length: count }, (_, i) => ({
    id: `${pool}-${i}`,
    pool,
    text: `Вопрос ${i + 1}`,
  }));
function button(label: string) {
  const match = wrapper
    .findAll("button")
    .find((element) => element.text().includes(label));
  if (!match) throw new Error(`Кнопка не найдена: ${label}`);
  return match;
}
async function click(label: string) {
  await button(label).trigger("click");
  await flushPromises();
}
async function mountApp(quiz: Question[] = [], blitz: Question[] = []) {
  mockedLoad.mockImplementation(async (pool) =>
    pool === "quiz" ? quiz : blitz,
  );
  wrapper = mount(App);
  await flushPromises();
}
async function openBlitz(count = 10) {
  await mountApp([], items("blitz", count));
  await click("Блиц-викторина");
}

beforeEach(() => {
  vi.clearAllMocks();
});
afterEach(() => {
  wrapper?.unmount();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("управление вопросами", () => {
  it("сохраняет непустые строки с дубликатами и удаляет пробелы", async () => {
    await mountApp();
    await click("Управление вопросами");
    await wrapper.get("textarea").setValue("  Один  \n\n Один \n Второй ");
    await click("Добавить вопросы");
    expect(mockedAdd).toHaveBeenCalledWith("quiz", ["Один", "Один", "Второй"]);
    expect((wrapper.get("textarea").element as HTMLTextAreaElement).value).toBe(
      "",
    );
  });

  it("сохраняет ввод и показывает ошибку при неудачной записи", async () => {
    mockedAdd.mockRejectedValueOnce(new Error("Нет связи"));
    await mountApp();
    await click("Управление вопросами");
    await wrapper.get("textarea").setValue("Вопрос");
    await click("Добавить вопросы");
    expect(wrapper.get('[role="alert"]').text()).toContain("Нет связи");
    expect((wrapper.get("textarea").element as HTMLTextAreaElement).value).toBe(
      "Вопрос",
    );
  });

  it("редактирует вопрос и удаляет его только после подтверждения", async () => {
    await mountApp(items("quiz", 1));
    await click("Управление вопросами");
    await click("Изменить");
    await wrapper.get('[aria-label="Текст вопроса"]').setValue(" Исправлен ");
    await click("Сохранить");
    expect(mockedEdit).toHaveBeenCalledWith("quiz-0", "Исправлен");
    await click("Удалить");
    expect(mockedDelete).not.toHaveBeenCalled();
    await click("Да, удалить");
    expect(mockedDelete).toHaveBeenCalledWith("quiz-0");
  });
});

describe("обычная викторина", () => {
  it("сразу завершает игру с одним вопросом", async () => {
    await mountApp(items("quiz", 1));
    await click("Начать игру");
    expect(wrapper.text()).toContain("Вопрос 1");
    expect(wrapper.text()).toContain("Вопросы закончились");
    expect(button("Следующий вопрос").attributes("disabled")).toBeDefined();
  });

  it("использует неизменный снимок и подтверждает выход из игры", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0.99);
    const questions = items("quiz", 2);
    await mountApp(questions);
    await click("Начать игру");
    questions[1]!.text = "Изменённый вопрос";
    await click("Блиц-викторина");
    expect(wrapper.get('[role="dialog"]').text()).toContain("Текущий прогресс");
    await click("Отмена");
    await click("Следующий вопрос");
    expect(wrapper.text()).toContain("Вопрос 2");
    expect(wrapper.text()).not.toContain("Изменённый вопрос");
    expect(mockedLoad).toHaveBeenCalledTimes(2);
  });
});

describe("блиц", () => {
  it("не запускается, если вопросов меньше десяти", async () => {
    await openBlitz(9);
    expect(wrapper.text()).toContain("Для игры нужно минимум 10 вопросов");
    expect(button("Начать игру").attributes("disabled")).toBeDefined();
  });

  it("требует имя, запускает отсчёт и останавливает таймер при паузе и подтверждении", async () => {
    await openBlitz();
    await click("Начать игру");
    await click("Далее");
    await wrapper.get("#player-0").setValue("   ");
    expect(button("Старт").attributes("disabled")).toBeDefined();
    await wrapper.get("#player-0").setValue("Анна");
    vi.useFakeTimers();
    await button("Старт").trigger("click");
    await vi.advanceTimersByTimeAsync(3000);
    expect(wrapper.text()).toContain("ВОПРОС 1 ИЗ 10");
    await vi.advanceTimersByTimeAsync(500);
    await button("Пауза").trigger("click");
    const pausedAt = wrapper.get(".timer").text();
    await vi.advanceTimersByTimeAsync(1000);
    expect(wrapper.get(".timer").text()).toBe(pausedAt);
    expect(button("Следующий вопрос").attributes("disabled")).toBeDefined();
    await button("Продолжить").trigger("click");
    await button("Завершить игру").trigger("click");
    const dialogAt = wrapper.get(".timer").text();
    await vi.advanceTimersByTimeAsync(1000);
    expect(wrapper.get(".timer").text()).toBe(dialogAt);
    await button("Отмена").trigger("click");
    await vi.advanceTimersByTimeAsync(500);
    expect(wrapper.get(".timer").text()).not.toBe(dialogAt);
  });

  it("показывает десять вопросов и результат после остановки", async () => {
    await openBlitz();
    await click("Начать игру");
    await click("Далее");
    await wrapper.get("#player-0").setValue("Анна");
    vi.useFakeTimers();
    await button("Старт").trigger("click");
    await vi.advanceTimersByTimeAsync(3000);
    for (let i = 0; i < 9; i++)
      await button("Следующий вопрос").trigger("click");
    expect(wrapper.text()).toContain("ВОПРОС 10 ИЗ 10");
    await vi.advanceTimersByTimeAsync(1200);
    await button("Стоп").trigger("click");
    expect(wrapper.text()).toContain("Результаты");
    expect(wrapper.text()).toContain("Анна");
    expect(wrapper.text()).toContain("00:01,2");
  });

  it("не повторяет вопросы между игроками и сортирует результаты по времени", async () => {
    await openBlitz(20);
    await click("Начать игру");
    await wrapper.get("#players").setValue(2);
    await click("Далее");
    await wrapper.get("#player-0").setValue("Первый");
    await wrapper.get("#player-1").setValue("Второй");
    vi.useFakeTimers();
    await button("Старт").trigger("click");
    const shown = new Set<string>();
    const requestsAtStart = mockedLoad.mock.calls.length;
    for (let player = 0; player < 2; player++) {
      await vi.advanceTimersByTimeAsync(3000);
      for (let question = 0; question < 10; question++) {
        shown.add(wrapper.get(".question-card p").text());
        if (question < 9) await button("Следующий вопрос").trigger("click");
      }
      await vi.advanceTimersByTimeAsync(player === 0 ? 2000 : 1000);
      await button("Стоп").trigger("click");
      if (player === 0) await button("Начать следующий раунд").trigger("click");
    }
    expect(shown.size).toBe(20);
    expect(mockedLoad).toHaveBeenCalledTimes(requestsAtStart);
    const rows = wrapper.findAll("tbody tr");
    expect(rows[0]?.text()).toContain("Второй");
    expect(rows[1]?.text()).toContain("Первый");
  });
});
