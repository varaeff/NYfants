<script setup lang="ts">
import type { Game } from "../composables/useGame";
const props = defineProps<{ game: Game }>();
const {
  pool,
  questions,
  loading,
  error,
  managing,
  input,
  editing,
  editText,
  deleteId,
  dialog,
  saveList,
  saveEdit,
} = props.game;
</script>

<template>
  <div class="section-head">
    <div>
      <span class="eyebrow">ВАША КОЛЛЕКЦИЯ</span>
      <h2>Управление вопросами</h2>
      <p>Пул: {{ pool === "quiz" ? "викторина" : "блиц-викторина" }}</p>
    </div>
    <button
      class="secondary"
      @click="
        managing = false;
        error = '';
      "
    >
      ← Назад
    </button>
  </div>
  <label for="questions"
    >Новые вопросы <span class="muted">· по одному на строку</span></label
  ><textarea
    id="questions"
    v-model="input"
    rows="4"
    placeholder="Напишите ваши вопросы здесь..."
  ></textarea
  ><button class="primary" :disabled="loading" @click="saveList">
    Добавить вопросы
  </button>
  <div class="list-title">
    <h3>Все вопросы</h3>
    <span class="badge">{{ questions.length }}</span>
  </div>
  <p v-if="!questions.length && !loading" class="muted">
    Пока нет вопросов. Добавьте первый!
  </p>
  <ul class="question-list">
    <li v-for="q in questions" :key="q.id">
      <template v-if="editing === q.id"
        ><input v-model="editText" aria-label="Текст вопроса" /><button
          class="text-button"
          :disabled="loading"
          @click="saveEdit(q.id)"
        >
          Сохранить</button
        ><button class="text-button" @click="editing = null">
          Отмена
        </button></template
      ><template v-else
        ><span>{{ q.text }}</span
        ><button
          class="text-button"
          @click="
            editing = q.id;
            editText = q.text;
          "
        >
          Изменить</button
        ><button
          class="text-button danger"
          @click="
            deleteId = q.id;
            dialog = 'delete';
          "
        >
          Удалить
        </button></template
      >
    </li>
  </ul>
</template>
