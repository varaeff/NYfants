<script setup lang="ts">
import type { Game } from "../composables/useGame";
const props = defineProps<{ game: Game }>();
const {
  quizIndex,
  snapshot,
  loading,
  questions,
  managing,
  startGame,
  finish,
  currentQuestion,
  newGame,
} = props.game;
</script>

<template>
  <div v-if="quizIndex < 0" class="intro">
    <div class="icon">✧</div>
    <span class="eyebrow">ПРОВЕРИМ ВАШИ ЗНАНИЯ</span>
    <h2>Время для викторины</h2>
    <div class="actions">
      <button
        class="primary"
        :disabled="loading || !questions.length"
        @click="startGame"
      >
        Начать игру <span>→</span></button
      ><button class="secondary" @click="managing = true">
        Управление вопросами
      </button>
    </div>
    <p v-if="!loading && !questions.length" class="hint">
      Добавьте вопросы, чтобы начать игру.
    </p>
    <p v-else class="hint">Вопросов в коллекции: {{ questions.length }}</p>
  </div>
  <div v-else class="game">
    <div class="game-top">
      <span class="eyebrow"
        >ВОПРОС {{ quizIndex + 1 }} ИЗ {{ snapshot.length }}</span
      ><button class="text-button" @click="finish">Завершить игру ✕</button>
    </div>
    <div class="question-card">
      <span class="quote">✦</span>
      <p>{{ currentQuestion?.text }}</p>
    </div>
    <p v-if="quizIndex === snapshot.length - 1" class="finished">
      Вопросы закончились
    </p>
    <div class="actions">
      <button
        class="primary"
        :disabled="quizIndex >= snapshot.length - 1"
        @click="quizIndex++"
      >
        Следующий вопрос →</button
      ><button class="secondary" @click="newGame">Новая игра</button>
    </div>
  </div>
</template>
