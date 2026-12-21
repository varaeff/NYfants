<script setup lang="ts">
import type { Game } from "../composables/useGame";
const props = defineProps<{ game: Game }>();
const {
  phase,
  maxPlayers,
  questions,
  loading,
  startGame,
  managing,
  playerCount,
  setPlayers,
  finish,
  names,
  validNames,
  countdown,
  playerIndex,
  count,
  questionIndex,
  displayTime,
  currentQuestion,
  paused,
  stopRound,
  resumeClock,
  pauseClock,
  nextPlayer,
  sortedResults,
  formatTime,
  newGame,
} = props.game;
</script>

<template>
  <div v-if="phase === 'home'" class="intro">
    <div class="icon">◷</div>
    <span class="eyebrow">НА СКОРОСТЬ И СМЕКАЛКУ</span>
    <h2>Блиц-викторина</h2>
    <div class="capacity">
      <strong>{{ maxPlayers }}</strong><span
        >игроков смогут сыграть<br /><small
          >{{ questions.length }} вопросов в коллекции</small
        ></span
      >
    </div>
    <div class="actions">
      <button
        class="primary"
        :disabled="loading || maxPlayers < 1"
        @click="startGame"
      >
        Начать игру <span>→</span></button
      ><button class="secondary" @click="managing = true">
        Управление вопросами
      </button>
    </div>
    <p v-if="!loading && maxPlayers < 1" class="hint">
      Для игры нужно минимум 10 вопросов
    </p>
  </div>
  <div v-else-if="phase === 'players'" class="setup">
    <span class="eyebrow">ШАГ 1 ИЗ 2</span>
    <h2>Сколько будет игроков?</h2>
    <p>Можно выбрать от 1 до {{ maxPlayers }}.</p>
    <label for="players">Количество игроков</label
    ><input
      id="players"
      v-model.number="playerCount"
      type="number"
      min="1"
      :max="maxPlayers"
    />
    <div class="actions">
      <button
        class="primary"
        :disabled="
          !Number.isInteger(playerCount) ||
          playerCount < 1 ||
          playerCount > maxPlayers
        "
        @click="setPlayers"
      >
        Далее →</button
      ><button class="secondary" @click="finish">Отмена</button>
    </div>
  </div>
  <div v-else-if="phase === 'names'" class="setup">
    <span class="eyebrow">ШАГ 2 ИЗ 2</span>
    <h2>Знакомимся с игроками</h2>
    <p>Впишите имена в порядке игры.</p>
    <div v-for="(_, i) in names" :key="i" class="name-row">
      <label :for="`player-${i}`">{{
        String(i + 1).padStart(2, "0")
      }}</label><input
        :id="`player-${i}`"
        v-model="names[i]"
        :placeholder="`Имя игрока ${i + 1}`"
      />
    </div>
    <div class="actions">
      <button class="primary" :disabled="!validNames" @click="countdown">
        Старт →</button
      ><button class="secondary" @click="phase = 'players'">Назад</button>
    </div>
  </div>
  <div v-else-if="phase === 'countdown'" class="intro countdown">
    <span class="eyebrow">СЛЕДУЮЩИЙ ИГРОК</span>
    <h2>Игрок {{ names[playerIndex] }}, приготовиться!</h2>
    <div :key="count" class="count">{{ count }}</div>
    <button class="text-button" @click="finish">Завершить игру ✕</button>
  </div>
  <div v-else-if="phase === 'round'" class="game">
    <div class="game-top">
      <span class="eyebrow"
        >{{ names[playerIndex] }} · ВОПРОС {{ questionIndex + 1 }} ИЗ 10</span
      ><button class="text-button" @click="finish">Завершить игру ✕</button>
    </div>
    <div class="timer">{{ displayTime }}</div>
    <div class="question-card">
      <span class="quote">✦</span>
      <p>{{ currentQuestion?.text }}</p>
    </div>
    <div class="actions">
      <button
        v-if="questionIndex < 9"
        class="primary"
        :disabled="paused"
        @click="questionIndex++"
      >
        Следующий вопрос →</button
      ><button v-else class="primary" :disabled="paused" @click="stopRound">
        Стоп</button
      ><button class="secondary" @click="paused ? resumeClock() : pauseClock()">
        {{ paused ? "Продолжить" : "Пауза" }}
      </button>
    </div>
  </div>
  <div v-else-if="phase === 'between'" class="intro">
    <div class="icon">✦</div>
    <span class="eyebrow">РАУНД ЗАВЕРШЁН</span>
    <h2>{{ names[playerIndex] }}, отлично!</h2>
    <p>Следующий игрок — {{ names[playerIndex + 1] }}.</p>
    <button class="primary" @click="nextPlayer">
      Начать следующий раунд →
    </button>
    <p>
      <button class="text-button" @click="finish">Завершить игру</button>
    </p>
  </div>
  <div v-else class="setup">
    <span class="eyebrow">ИГРА ОКОНЧЕНА</span>
    <h2>Результаты</h2>
    <p>Аплодисменты всем участникам!</p>
    <table>
      <thead>
        <tr>
          <th>Место</th>
          <th>Игрок</th>
          <th>Время</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(result, i) in sortedResults" :key="result.order">
          <td>{{ i + 1 }}</td>
          <td>{{ result.name }}</td>
          <td>{{ formatTime(result.tenths) }}</td>
        </tr>
      </tbody>
    </table>
    <button class="primary" @click="newGame">Новая игра →</button>
  </div>
</template>
