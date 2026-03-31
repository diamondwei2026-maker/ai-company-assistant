<template>
  <div :class="['source-tag', `source-${sourceType}`]">
    <span class="source-dot"></span>
    <span class="source-label">{{ label }}</span>
    <span v-if="documentCount" class="source-count"
      >引用 {{ documentCount }} 段</span
    >
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";

const props = defineProps<{
  sourceType: "company" | "legal" | "mixed";
  documentCount?: number;
}>();

const label = computed(() => {
  switch (props.sourceType) {
    case "company":
      return "公司资料";
    case "legal":
      return "法律参考";
    case "mixed":
      return "综合参考";
    default:
      return "";
  }
});
</script>

<style scoped>
.source-tag {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 12px;
  border-radius: 20px;
  font-size: 12px;
  font-weight: 500;
  margin-bottom: 10px;
}

.source-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
}

/* Company source */
.source-company {
  background: rgba(0, 212, 170, 0.1);
  color: #00d4aa;
  border: 1px solid rgba(0, 212, 170, 0.2);
}

.source-company .source-dot {
  background: #00d4aa;
  box-shadow: 0 0 6px rgba(0, 212, 170, 0.4);
}

/* Legal source */
.source-legal {
  background: rgba(255, 179, 71, 0.1);
  color: #ffb347;
  border: 1px solid rgba(255, 179, 71, 0.2);
}

.source-legal .source-dot {
  background: #ffb347;
  box-shadow: 0 0 6px rgba(255, 179, 71, 0.4);
}

/* Mixed source */
.source-mixed {
  background: rgba(124, 92, 191, 0.1);
  color: #a78bfa;
  border: 1px solid rgba(124, 92, 191, 0.2);
}

.source-mixed .source-dot {
  background: #a78bfa;
  box-shadow: 0 0 6px rgba(124, 92, 191, 0.4);
}

.source-count {
  opacity: 0.7;
  font-size: 11px;
}
</style>
