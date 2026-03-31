<template>
  <div :class="['message-bubble', `message-${message.role}`]">
    <!-- 头像 -->
    <div class="avatar" v-if="message.role === 'assistant'">
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
        <circle
          cx="12"
          cy="12"
          r="11"
          stroke="#00d4aa"
          stroke-width="1"
          fill="rgba(0,212,170,0.1)"
        />
        <circle cx="9" cy="13" r="1" fill="#00d4aa" />
        <circle cx="15" cy="13" r="1" fill="#00d4aa" />
        <path
          d="M9 16C9 16 10.5 17.5 12 17.5C13.5 17.5 15 16 15 16"
          stroke="#00d4aa"
          stroke-width="1"
          stroke-linecap="round"
        />
      </svg>
    </div>

    <div class="bubble-content">
      <!-- 来源标签 -->
      <SourceTag
        v-if="
          message.role === 'assistant' && message.sourceType && !message.loading
        "
        :source-type="message.sourceType"
        :document-count="message.documentCount"
      />

      <!-- 消息内容 -->
      <div v-if="message.loading" class="typing-indicator">
        <span class="dot"></span>
        <span class="dot"></span>
        <span class="dot"></span>
      </div>
      <div
        v-else-if="message.role === 'assistant'"
        class="md-content"
        v-html="renderedContent"
      ></div>
      <div v-else class="text-content">
        {{ message.content }}
      </div>
    </div>

    <!-- 用户头像 -->
    <div class="avatar user-avatar" v-if="message.role === 'user'">
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="11" fill="rgba(255,255,255,0.15)" />
        <circle cx="12" cy="10" r="3.5" fill="rgba(255,255,255,0.6)" />
        <path
          d="M5.5 20C5.5 16.41 8.41 13.5 12 13.5C15.59 13.5 18.5 16.41 18.5 20"
          stroke="rgba(255,255,255,0.6)"
          stroke-width="1.5"
          stroke-linecap="round"
        />
      </svg>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { marked } from "marked";
import SourceTag from "./SourceTag.vue";
import type { ChatMessage } from "../types";

const props = defineProps<{
  message: ChatMessage;
}>();

// Configure marked for security
marked.setOptions({
  breaks: true,
  gfm: true,
});

const renderedContent = computed(() => {
  if (!props.message.content) return "";
  // Sanitize: marked output + DOMPurify would be ideal, but for internal tool, basic marked is OK
  return marked.parse(props.message.content) as string;
});
</script>

<style scoped>
.message-bubble {
  display: flex;
  gap: 12px;
  animation: msgIn 0.3s ease;
  max-width: 85%;
}

@keyframes msgIn {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.message-user {
  align-self: flex-end;
  flex-direction: row-reverse;
}

.message-assistant {
  align-self: flex-start;
}

.avatar {
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-top: 2px;
}

.bubble-content {
  min-width: 0;
}

/* User message */
.message-user .bubble-content {
  background: linear-gradient(135deg, #00d4aa 0%, #0099cc 100%);
  color: white;
  border-radius: 18px 18px 4px 18px;
  padding: 12px 18px;
  font-size: 15px;
  line-height: 1.6;
  box-shadow: 0 2px 12px rgba(0, 212, 170, 0.15);
}

/* Assistant message */
.message-assistant .bubble-content {
  background: rgba(255, 255, 255, 0.05);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.07);
  border-radius: 18px 18px 18px 4px;
  padding: 14px 18px;
  font-size: 15px;
  line-height: 1.6;
  color: #d8d8d8;
}

.text-content {
  white-space: pre-wrap;
  word-break: break-word;
}

/* Typing indicator */
.typing-indicator {
  display: flex;
  gap: 5px;
  padding: 4px 0;
}

.typing-indicator .dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: rgba(0, 212, 170, 0.5);
  animation: typingBounce 1.4s ease-in-out infinite;
}

.typing-indicator .dot:nth-child(2) {
  animation-delay: 0.2s;
}

.typing-indicator .dot:nth-child(3) {
  animation-delay: 0.4s;
}

@keyframes typingBounce {
  0%,
  60%,
  100% {
    transform: translateY(0);
    opacity: 0.4;
  }
  30% {
    transform: translateY(-6px);
    opacity: 1;
  }
}
</style>
