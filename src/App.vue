<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { addQuestions, deleteQuestion, editQuestion, loadQuestions, shuffled, type Pool, type Question } from './questions'

type Phase = 'home' | 'players' | 'names' | 'countdown' | 'round' | 'between' | 'results'
type Result = { name: string; tenths: number; order: number }
const pool = ref<Pool>('quiz')
const questions = ref<Question[]>([])
const snapshot = ref<Question[]>([])
const loading = ref(false)
const error = ref('')
const managing = ref(false)
const input = ref('')
const editing = ref<string | null>(null)
const editText = ref('')
const quizIndex = ref(-1)
const phase = ref<Phase>('home')
const playerCount = ref(1)
const names = ref<string[]>([])
const playerIndex = ref(0)
const questionIndex = ref(0)
const results = ref<Result[]>([])
const count = ref(3)
const paused = ref(false)
const elapsed = ref(0)
let startedAt = 0
let timer: ReturnType<typeof setInterval> | undefined
let countdownTimer: ReturnType<typeof setInterval> | undefined
const dialog = ref<'exit' | 'delete' | null>(null)
const pendingAction = ref<(() => void) | null>(null)
const deleteId = ref('')
let resumeAfterDialog = false
const maxPlayers = computed(() => Math.floor((phase.value === 'home' ? questions.value.length : snapshot.value.length) / 10))
const currentQuestion = computed(() => pool.value === 'quiz' ? snapshot.value[quizIndex.value] : snapshot.value[playerIndex.value * 10 + questionIndex.value])
const validNames = computed(() => names.value.length === playerCount.value && names.value.every(name => name.trim().length > 0))
const sortedResults = computed(() => [...results.value].sort((a, b) => a.tenths - b.tenths || a.order - b.order))
const active = computed(() => pool.value === 'quiz' ? quizIndex.value >= 0 && quizIndex.value < snapshot.value.length - 1 : phase.value !== 'home' && phase.value !== 'results')
function formatTime(tenths: number) {
  const minutes = Math.floor(tenths / 600).toString().padStart(2, '0')
  const seconds = Math.floor(tenths / 10 % 60).toString().padStart(2, '0')
  return `${minutes}:${seconds},${tenths % 10}`
}
const displayTime = computed(() => formatTime(Math.floor(elapsed.value / 100)))
function message(e: unknown) { return e instanceof Error ? e.message : 'Не удалось выполнить действие. Проверьте соединение и попробуйте снова.' }
async function refresh() {
  loading.value = true; error.value = ''
  try { questions.value = await loadQuestions(pool.value) } catch (e) { questions.value = []; error.value = message(e) }
  finally { loading.value = false }
}
async function saveList() {
  const lines = input.value.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
  if (!lines.length) { error.value = 'Введите хотя бы один вопрос.'; return }
  loading.value = true; error.value = ''
  try { await addQuestions(pool.value, lines); input.value = ''; await refresh() } catch (e) { error.value = message(e) } finally { loading.value = false }
}
async function saveEdit(id: string) {
  const text = editText.value.trim()
  if (!text) { error.value = 'Вопрос не может быть пустым.'; return }
  loading.value = true; error.value = ''
  try { await editQuestion(id, text); editing.value = null; await refresh() } catch (e) { error.value = message(e) } finally { loading.value = false }
}
async function confirmDelete() {
  dialog.value = null; loading.value = true; error.value = ''
  try { await deleteQuestion(deleteId.value); await refresh() } catch (e) { error.value = message(e) } finally { loading.value = false }
}
function resume() {
  if (phase.value !== 'round' || !paused.value) return
  startedAt = performance.now(); paused.value = false
  timer = setInterval(() => { elapsed.value = accumulated + performance.now() - startedAt }, 50)
}
let accumulated = 0
function pauseClock() {
  if (phase.value !== 'round' || paused.value) return
  accumulated += performance.now() - startedAt; elapsed.value = accumulated; paused.value = true
  if (timer) clearInterval(timer)
}
function resumeClock() { resume() }
function reset() {
  if (timer) clearInterval(timer)
  if (countdownTimer) clearInterval(countdownTimer)
  quizIndex.value = -1; phase.value = 'home'; snapshot.value = []; results.value = []; paused.value = false
  playerIndex.value = 0; questionIndex.value = 0; accumulated = 0; elapsed.value = 0
}
function guarded(action: () => void) {
  if (!active.value) { action(); return }
  resumeAfterDialog = phase.value === 'round' && !paused.value
  if (resumeAfterDialog) pauseClock()
  pendingAction.value = action; dialog.value = 'exit'
}
function cancelDialog() { dialog.value = null; pendingAction.value = null; if (resumeAfterDialog) resumeClock(); resumeAfterDialog = false }
function confirmExit() { dialog.value = null; const action = pendingAction.value; pendingAction.value = null; resumeAfterDialog = false; action?.() }
function switchPool(next: Pool) { if (next !== pool.value) guarded(() => { reset(); pool.value = next; managing.value = false; input.value = ''; editing.value = null; void refresh() }) }
async function startGame() {
  loading.value = true; error.value = ''
  try {
    const fresh = await loadQuestions(pool.value)
    questions.value = fresh
    if (pool.value === 'quiz' && !fresh.length) { error.value = 'Добавьте вопросы, чтобы начать игру.'; return }
    if (pool.value === 'blitz' && fresh.length < 10) { error.value = 'Для игры нужно минимум 10 вопросов'; return }
    snapshot.value = shuffled(fresh.map(q => ({ ...q })))
    if (pool.value === 'quiz') quizIndex.value = 0
    else { phase.value = 'players'; playerCount.value = 1 }
  } catch (e) { error.value = message(e) } finally { loading.value = false }
}
function setPlayers() {
  if (!Number.isInteger(playerCount.value) || playerCount.value < 1 || playerCount.value > maxPlayers.value) return
  names.value = Array.from({ length: playerCount.value }, () => ''); phase.value = 'names'
}
function countdown() {
  names.value = names.value.map(name => name.trim()); phase.value = 'countdown'; count.value = 3
  countdownTimer = setInterval(() => {
    if (dialog.value) return
    count.value--
    if (count.value === 0) {
      clearInterval(countdownTimer); phase.value = 'round'; questionIndex.value = 0; accumulated = 0; elapsed.value = 0; paused.value = true; resumeClock()
    }
  }, 1000)
}
function stopRound() {
  pauseClock()
  results.value.push({ name: names.value[playerIndex.value] ?? '', tenths: Math.floor(elapsed.value / 100), order: playerIndex.value })
  phase.value = playerIndex.value === names.value.length - 1 ? 'results' : 'between'
}
function nextPlayer() { playerIndex.value++; countdown() }
function finish() { guarded(() => { reset(); managing.value = false; void refresh() }) }
function newGame() { guarded(() => { reset(); managing.value = false; void startGame() }) }
onMounted(refresh)
onUnmounted(() => { if (timer) clearInterval(timer); if (countdownTimer) clearInterval(countdownTimer) })
</script>

<template>
  <main class="shell">
    <header class="hero"><div class="brand"><span class="star">✳</span><span>ПРАЗДНИК НАЧИНАЕТСЯ ЗДЕСЬ</span></div><h1>Новогодние <em>фанты</em></h1><p>Собирайтесь вместе — будет весело!</p></header>
    <section class="panel">
      <nav class="tabs" aria-label="Режим игры"><button :class="{selected: pool === 'quiz'}" @click="switchPool('quiz')">✦ &nbsp; Викторина</button><button :class="{selected: pool === 'blitz'}" @click="switchPool('blitz')">◷ &nbsp; Блиц-викторина</button></nav>
      <div class="content">
        <div v-if="error" class="notice error" role="alert">{{ error }} <button class="text-button" @click="refresh">Обновить</button></div>
        <template v-if="managing">
          <div class="section-head"><div><span class="eyebrow">ВАША КОЛЛЕКЦИЯ</span><h2>Управление вопросами</h2><p>Пул: {{ pool === 'quiz' ? 'викторина' : 'блиц-викторина' }}</p></div><button class="secondary" @click="managing = false; error = ''">← Назад</button></div>
          <label for="questions">Новые вопросы <span class="muted">· по одному на строку</span></label><textarea id="questions" v-model="input" rows="4" placeholder="Напишите ваши вопросы здесь..."></textarea><button class="primary" :disabled="loading" @click="saveList">Добавить вопросы</button>
          <div class="list-title"><h3>Все вопросы</h3><span class="badge">{{ questions.length }}</span></div>
          <p v-if="!questions.length && !loading" class="muted">Пока нет вопросов. Добавьте первый!</p>
          <ul class="question-list"><li v-for="q in questions" :key="q.id"><template v-if="editing === q.id"><input v-model="editText" aria-label="Текст вопроса"><button class="text-button" :disabled="loading" @click="saveEdit(q.id)">Сохранить</button><button class="text-button" @click="editing = null">Отмена</button></template><template v-else><span>{{ q.text }}</span><button class="text-button" @click="editing = q.id; editText = q.text">Изменить</button><button class="text-button danger" @click="deleteId = q.id; dialog = 'delete'">Удалить</button></template></li></ul>
        </template>
        <template v-else>
          <template v-if="pool === 'quiz'">
            <div v-if="quizIndex < 0" class="intro"><div class="icon">✧</div><span class="eyebrow">ПРОВЕРИМ ВАШИ ЗНАНИЯ</span><h2>Время для викторины</h2><p>Случайные вопросы, интересные ответы и хорошее настроение.</p><div class="actions"><button class="primary" :disabled="loading || !questions.length" @click="startGame">Начать игру <span>→</span></button><button class="secondary" @click="managing = true">Управление вопросами</button></div><p v-if="!loading && !questions.length" class="hint">Добавьте вопросы, чтобы начать игру.</p><p v-else class="hint">Вопросов в коллекции: {{ questions.length }}</p></div>
            <div v-else class="game"><div class="game-top"><span class="eyebrow">ВОПРОС {{ quizIndex + 1 }} ИЗ {{ snapshot.length }}</span><button class="text-button" @click="finish">Завершить игру ✕</button></div><div class="question-card"><span class="quote">✦</span><p>{{ currentQuestion?.text }}</p></div><p v-if="quizIndex === snapshot.length - 1" class="finished">Вопросы закончились</p><div class="actions"><button class="primary" :disabled="quizIndex >= snapshot.length - 1" @click="quizIndex++">Следующий вопрос →</button><button class="secondary" @click="newGame">Новая игра</button></div></div>
          </template>
          <template v-else>
            <div v-if="phase === 'home'" class="intro"><div class="icon">◷</div><span class="eyebrow">НА СКОРОСТЬ И СМЕКАЛКУ</span><h2>Блиц-викторина</h2><p>Десять вопросов каждому. Кто справится быстрее?</p><div class="capacity"><strong>{{ maxPlayers }}</strong><span>игроков смогут сыграть<br><small>{{ questions.length }} вопросов в коллекции</small></span></div><div class="actions"><button class="primary" :disabled="loading || maxPlayers < 1" @click="startGame">Начать игру <span>→</span></button><button class="secondary" @click="managing = true">Управление вопросами</button></div><p v-if="!loading && maxPlayers < 1" class="hint">Для игры нужно минимум 10 вопросов</p></div>
            <div v-else-if="phase === 'players'" class="setup"><span class="eyebrow">ШАГ 1 ИЗ 2</span><h2>Сколько будет игроков?</h2><p>Можно выбрать от 1 до {{ maxPlayers }}.</p><label for="players">Количество игроков</label><input id="players" v-model.number="playerCount" type="number" min="1" :max="maxPlayers"><div class="actions"><button class="primary" :disabled="!Number.isInteger(playerCount) || playerCount < 1 || playerCount > maxPlayers" @click="setPlayers">Далее →</button><button class="secondary" @click="finish">Отмена</button></div></div>
            <div v-else-if="phase === 'names'" class="setup"><span class="eyebrow">ШАГ 2 ИЗ 2</span><h2>Знакомимся с игроками</h2><p>Впишите имена в порядке игры.</p><div v-for="(_, i) in names" :key="i" class="name-row"><label :for="`player-${i}`">{{ String(i + 1).padStart(2, '0') }}</label><input :id="`player-${i}`" v-model="names[i]" :placeholder="`Имя игрока ${i + 1}`"></div><div class="actions"><button class="primary" :disabled="!validNames" @click="countdown">Старт →</button><button class="secondary" @click="phase = 'players'">Назад</button></div></div>
            <div v-else-if="phase === 'countdown'" class="intro countdown"><span class="eyebrow">СЛЕДУЮЩИЙ ИГРОК</span><h2>Игрок {{ names[playerIndex] }}, приготовиться!</h2><div :key="count" class="count">{{ count }}</div><button class="text-button" @click="finish">Завершить игру ✕</button></div>
            <div v-else-if="phase === 'round'" class="game"><div class="game-top"><span class="eyebrow">{{ names[playerIndex] }} · ВОПРОС {{ questionIndex + 1 }} ИЗ 10</span><button class="text-button" @click="finish">Завершить игру ✕</button></div><div class="timer">{{ displayTime }}</div><div class="question-card"><span class="quote">✦</span><p>{{ currentQuestion?.text }}</p></div><div class="actions"><button v-if="questionIndex < 9" class="primary" :disabled="paused" @click="questionIndex++">Следующий вопрос →</button><button v-else class="primary" :disabled="paused" @click="stopRound">Стоп</button><button class="secondary" @click="paused ? resumeClock() : pauseClock()">{{ paused ? 'Продолжить' : 'Пауза' }}</button></div></div>
            <div v-else-if="phase === 'between'" class="intro"><div class="icon">✦</div><span class="eyebrow">РАУНД ЗАВЕРШЁН</span><h2>{{ names[playerIndex] }}, отлично!</h2><p>Следующий игрок — {{ names[playerIndex + 1] }}.</p><button class="primary" @click="nextPlayer">Начать следующий раунд →</button><p><button class="text-button" @click="finish">Завершить игру</button></p></div>
            <div v-else class="setup"><span class="eyebrow">ИГРА ОКОНЧЕНА</span><h2>Результаты</h2><p>Аплодисменты всем участникам!</p><table><thead><tr><th>Место</th><th>Игрок</th><th>Время</th></tr></thead><tbody><tr v-for="(result, i) in sortedResults" :key="result.order"><td>{{ i + 1 }}</td><td>{{ result.name }}</td><td>{{ formatTime(result.tenths) }}</td></tr></tbody></table><button class="primary" @click="newGame">Новая игра →</button></div>
          </template>
        </template>
      </div>
    </section><footer>СДЕЛАНО ДЛЯ ТЁПЛЫХ ВСТРЕЧ <span>✳</span> С НОВЫМ ГОДОМ!</footer>
    <div v-if="dialog" class="overlay" @click.self="cancelDialog"><div class="modal" role="dialog" aria-modal="true" :aria-label="dialog === 'exit' ? 'Завершить игру?' : 'Удалить вопрос?'"><span class="eyebrow">ПОДТВЕРЖДЕНИЕ</span><h2>{{ dialog === 'exit' ? 'Завершить игру?' : 'Удалить вопрос?' }}</h2><p>{{ dialog === 'exit' ? 'Текущий прогресс будет потерян.' : 'Этот вопрос исчезнет из общего списка.' }}</p><div class="actions"><button class="primary" @click="dialog === 'exit' ? confirmExit() : confirmDelete()">{{ dialog === 'exit' ? 'Да, завершить' : 'Да, удалить' }}</button><button class="secondary" @click="cancelDialog">Отмена</button></div></div></div>
  </main>
</template>
