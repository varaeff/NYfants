<script setup lang="ts">
import { useGame } from "./composables/useGame";
import QuestionManager from "./components/QuestionManager.vue";
import QuizGame from "./components/QuizGame.vue";
import BlitzGame from "./components/BlitzGame.vue";
import ConfirmDialog from "./components/ConfirmDialog.vue";
const game = useGame();
const { pool, error, managing, refresh, switchPool } = game;
</script>

<template>
  <main class="shell">
    <header class="hero">
      <h1>Новогодние <em>фанты</em></h1>
    </header>
    <section class="panel">
      <nav class="tabs" aria-label="Режим игры">
        <button
          :class="{ selected: pool === 'quiz' }"
          @click="switchPool('quiz')"
        >
          ✦ &nbsp; Викторина
        </button>
        <button
          :class="{ selected: pool === 'blitz' }"
          @click="switchPool('blitz')"
        >
          ◷ &nbsp; Блиц-викторина
        </button>
      </nav>
      <div class="content">
        <div v-if="error" class="notice error" role="alert">
          {{ error }}
          <button class="text-button" @click="refresh">Обновить</button>
        </div>
        <QuestionManager v-if="managing" :game="game" />
        <QuizGame v-else-if="pool === 'quiz'" :game="game" />
        <BlitzGame v-else :game="game" />
      </div>
    </section>
    <ConfirmDialog :game="game" />
  </main>
</template>
