import { computed, onMounted, onUnmounted, ref } from "vue";
import {
  addQuestions,
  deleteQuestion,
  editQuestion,
  loadQuestions,
  shuffled,
  type Pool,
  type Question,
} from "../questions";

export function useGame() {
  type Phase =
    | "home"
    | "players"
    | "names"
    | "countdown"
    | "round"
    | "between"
    | "results";
  type Result = { name: string; tenths: number; order: number };
  const pool = ref<Pool>("quiz");
  const questions = ref<Question[]>([]);
  const snapshot = ref<Question[]>([]);
  const loading = ref(false);
  const error = ref("");
  const managing = ref(false);
  const input = ref("");
  const editing = ref<string | null>(null);
  const editText = ref("");
  const quizIndex = ref(-1);
  const phase = ref<Phase>("home");
  const playerCount = ref(1);
  const names = ref<string[]>([]);
  const playerIndex = ref(0);
  const questionIndex = ref(0);
  const results = ref<Result[]>([]);
  const count = ref(3);
  const paused = ref(false);
  const elapsed = ref(0);
  let startedAt = 0;
  let timer: ReturnType<typeof setInterval> | undefined;
  let countdownTimer: ReturnType<typeof setInterval> | undefined;
  const dialog = ref<"exit" | "delete" | null>(null);
  const pendingAction = ref<(() => void) | null>(null);
  const deleteId = ref("");
  let resumeAfterDialog = false;
  const maxPlayers = computed(() =>
    Math.floor(
      (phase.value === "home"
        ? questions.value.length
        : snapshot.value.length) / 10,
    ),
  );
  const currentQuestion = computed(() =>
    pool.value === "quiz"
      ? snapshot.value[quizIndex.value]
      : snapshot.value[playerIndex.value * 10 + questionIndex.value],
  );
  const validNames = computed(
    () =>
      names.value.length === playerCount.value &&
      names.value.every((name) => name.trim().length > 0),
  );
  const sortedResults = computed(() =>
    [...results.value].sort((a, b) => a.tenths - b.tenths || a.order - b.order),
  );
  const active = computed(() =>
    pool.value === "quiz"
      ? quizIndex.value >= 0 && quizIndex.value < snapshot.value.length - 1
      : phase.value !== "home" && phase.value !== "results",
  );
  function formatTime(tenths: number) {
    const minutes = Math.floor(tenths / 600)
      .toString()
      .padStart(2, "0");
    const seconds = Math.floor((tenths / 10) % 60)
      .toString()
      .padStart(2, "0");
    return `${minutes}:${seconds},${tenths % 10}`;
  }
  const displayTime = computed(() =>
    formatTime(Math.floor(elapsed.value / 100)),
  );
  function message(e: unknown) {
    return e instanceof Error
      ? e.message
      : "Не удалось выполнить действие. Проверьте соединение и попробуйте снова.";
  }
  async function refresh() {
    loading.value = true;
    error.value = "";
    try {
      questions.value = await loadQuestions(pool.value);
    } catch (e) {
      questions.value = [];
      error.value = message(e);
    } finally {
      loading.value = false;
    }
  }
  async function saveList() {
    const lines = input.value
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    if (!lines.length) {
      error.value = "Введите хотя бы один вопрос.";
      return;
    }
    loading.value = true;
    error.value = "";
    try {
      await addQuestions(pool.value, lines);
      input.value = "";
      await refresh();
    } catch (e) {
      error.value = message(e);
    } finally {
      loading.value = false;
    }
  }
  async function saveEdit(id: string) {
    const text = editText.value.trim();
    if (!text) {
      error.value = "Вопрос не может быть пустым.";
      return;
    }
    loading.value = true;
    error.value = "";
    try {
      await editQuestion(id, text);
      editing.value = null;
      await refresh();
    } catch (e) {
      error.value = message(e);
    } finally {
      loading.value = false;
    }
  }
  async function confirmDelete() {
    dialog.value = null;
    loading.value = true;
    error.value = "";
    try {
      await deleteQuestion(deleteId.value);
      await refresh();
    } catch (e) {
      error.value = message(e);
    } finally {
      loading.value = false;
    }
  }
  function resume() {
    if (phase.value !== "round" || !paused.value) return;
    startedAt = performance.now();
    paused.value = false;
    timer = setInterval(() => {
      elapsed.value = accumulated + performance.now() - startedAt;
    }, 50);
  }
  let accumulated = 0;
  function pauseClock() {
    if (phase.value !== "round" || paused.value) return;
    accumulated += performance.now() - startedAt;
    elapsed.value = accumulated;
    paused.value = true;
    if (timer) clearInterval(timer);
  }
  function resumeClock() {
    resume();
  }
  function reset() {
    if (timer) clearInterval(timer);
    if (countdownTimer) clearInterval(countdownTimer);
    quizIndex.value = -1;
    phase.value = "home";
    snapshot.value = [];
    results.value = [];
    paused.value = false;
    playerIndex.value = 0;
    questionIndex.value = 0;
    accumulated = 0;
    elapsed.value = 0;
  }
  function guarded(action: () => void) {
    if (!active.value) {
      action();
      return;
    }
    resumeAfterDialog = phase.value === "round" && !paused.value;
    if (resumeAfterDialog) pauseClock();
    pendingAction.value = action;
    dialog.value = "exit";
  }
  function cancelDialog() {
    dialog.value = null;
    pendingAction.value = null;
    if (resumeAfterDialog) resumeClock();
    resumeAfterDialog = false;
  }
  function confirmExit() {
    dialog.value = null;
    const action = pendingAction.value;
    pendingAction.value = null;
    resumeAfterDialog = false;
    action?.();
  }
  function switchPool(next: Pool) {
    if (next !== pool.value)
      guarded(() => {
        reset();
        pool.value = next;
        managing.value = false;
        input.value = "";
        editing.value = null;
        void refresh();
      });
  }
  async function startGame() {
    loading.value = true;
    error.value = "";
    try {
      const fresh = await loadQuestions(pool.value);
      questions.value = fresh;
      if (pool.value === "quiz" && !fresh.length) {
        error.value = "Добавьте вопросы, чтобы начать игру.";
        return;
      }
      if (pool.value === "blitz" && fresh.length < 10) {
        error.value = "Для игры нужно минимум 10 вопросов";
        return;
      }
      snapshot.value = shuffled(fresh.map((q) => ({ ...q })));
      if (pool.value === "quiz") quizIndex.value = 0;
      else {
        phase.value = "players";
        playerCount.value = 1;
      }
    } catch (e) {
      error.value = message(e);
    } finally {
      loading.value = false;
    }
  }
  function setPlayers() {
    if (
      !Number.isInteger(playerCount.value) ||
      playerCount.value < 1 ||
      playerCount.value > maxPlayers.value
    )
      return;
    names.value = Array.from({ length: playerCount.value }, () => "");
    phase.value = "names";
  }
  function countdown() {
    names.value = names.value.map((name) => name.trim());
    phase.value = "countdown";
    count.value = 3;
    countdownTimer = setInterval(() => {
      if (dialog.value) return;
      count.value--;
      if (count.value === 0) {
        clearInterval(countdownTimer);
        phase.value = "round";
        questionIndex.value = 0;
        accumulated = 0;
        elapsed.value = 0;
        paused.value = true;
        resumeClock();
      }
    }, 1000);
  }
  function stopRound() {
    pauseClock();
    results.value.push({
      name: names.value[playerIndex.value] ?? "",
      tenths: Math.floor(elapsed.value / 100),
      order: playerIndex.value,
    });
    phase.value =
      playerIndex.value === names.value.length - 1 ? "results" : "between";
  }
  function nextPlayer() {
    playerIndex.value++;
    countdown();
  }
  function finish() {
    guarded(() => {
      reset();
      managing.value = false;
      void refresh();
    });
  }
  function newGame() {
    guarded(() => {
      reset();
      managing.value = false;
      void startGame();
    });
  }
  onMounted(refresh);
  onUnmounted(() => {
    if (timer) clearInterval(timer);
    if (countdownTimer) clearInterval(countdownTimer);
  });
  return {
    pool,
    questions,
    snapshot,
    loading,
    error,
    managing,
    input,
    editing,
    editText,
    quizIndex,
    phase,
    playerCount,
    names,
    playerIndex,
    questionIndex,
    results,
    count,
    paused,
    elapsed,
    dialog,
    deleteId,
    maxPlayers,
    currentQuestion,
    validNames,
    sortedResults,
    displayTime,
    formatTime,
    refresh,
    saveList,
    saveEdit,
    confirmDelete,
    pauseClock,
    resumeClock,
    cancelDialog,
    confirmExit,
    switchPool,
    startGame,
    setPlayers,
    countdown,
    stopRound,
    nextPlayer,
    finish,
    newGame,
  };
}

export type Game = ReturnType<typeof useGame>;
