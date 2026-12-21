<script setup lang="ts">
import type { Game } from "../composables/useGame";
const props = defineProps<{ game: Game }>();
const { dialog, cancelDialog, confirmExit, confirmDelete } = props.game;
</script>

<template>
  <div v-if="dialog" class="overlay" @click.self="cancelDialog">
    <div
      class="modal"
      role="dialog"
      aria-modal="true"
      :aria-label="dialog === 'exit' ? 'Завершить игру?' : 'Удалить вопрос?'"
    >
      <span class="eyebrow">ПОДТВЕРЖДЕНИЕ</span>
      <h2>{{ dialog === "exit" ? "Завершить игру?" : "Удалить вопрос?" }}</h2>
      <p>
        {{
          dialog === "exit"
            ? "Текущий прогресс будет потерян."
            : "Этот вопрос исчезнет из общего списка."
        }}
      </p>
      <div class="actions">
        <button
          class="primary"
          @click="dialog === 'exit' ? confirmExit() : confirmDelete()"
        >
          {{
            dialog === "exit" ? "Да, завершить" : "Да, удалить"
          }}</button><button class="secondary" @click="cancelDialog">
          Отмена
        </button>
      </div>
    </div>
  </div>
</template>
