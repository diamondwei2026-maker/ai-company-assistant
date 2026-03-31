<template>
  <div class="chat-window">
    <!-- 消息列表 -->
    <div class="messages-area" ref="messagesRef">
      <!-- 欢迎消息 -->
      <div v-if="messages.length === 0" class="welcome">
        <div class="welcome-icon">
          <svg width="64" height="64" viewBox="0 0 64 64" fill="none">
            <defs>
              <linearGradient
                id="welcomeGrad"
                x1="0%"
                y1="0%"
                x2="100%"
                y2="100%"
              >
                <stop offset="0%" stop-color="#00d4aa" />
                <stop offset="100%" stop-color="#7c5cbf" />
              </linearGradient>
            </defs>
            <circle
              cx="32"
              cy="32"
              r="30"
              stroke="url(#welcomeGrad)"
              stroke-width="2"
              fill="none"
              opacity="0.3"
            />
            <circle
              cx="32"
              cy="32"
              r="20"
              stroke="url(#welcomeGrad)"
              stroke-width="1.5"
              fill="none"
              opacity="0.2"
            />
            <path
              d="M20 32C20 25.37 25.37 20 32 20C38.63 20 44 25.37 44 32"
              stroke="url(#welcomeGrad)"
              stroke-width="2.5"
              stroke-linecap="round"
            />
            <circle cx="26" cy="34" r="2" fill="#00d4aa" />
            <circle cx="38" cy="34" r="2" fill="#7c5cbf" />
            <path
              d="M26 40C26 40 29 43 32 43C35 43 38 40 38 40"
              stroke="url(#welcomeGrad)"
              stroke-width="2"
              stroke-linecap="round"
            />
          </svg>
        </div>
        <h2 class="welcome-title">你好，有什么可以帮你？</h2>
        <p class="welcome-desc">
          我是公司内部 AI 助手，可以帮你查询公司政策、规章制度和相关法律法规。
        </p>
        <div class="welcome-suggestions">
          <button
            v-for="suggestion in suggestions"
            :key="suggestion"
            class="suggestion-btn"
            @click="handleSuggestion(suggestion)"
          >
            {{ suggestion }}
          </button>
        </div>
      </div>

      <!-- 消息列表 -->
      <MessageBubble v-for="msg in messages" :key="msg.id" :message="msg" />

      <!-- 滚动锚点 -->
      <div ref="scrollAnchor"></div>
    </div>

    <!-- 输入区域 -->
    <div class="input-area">
      <div class="input-wrapper">
        <textarea
          ref="inputRef"
          v-model="inputText"
          class="chat-input"
          placeholder="输入你的问题..."
          rows="1"
          :disabled="sending"
          @keydown.enter.exact="handleSend"
          @input="autoResize"
        ></textarea>
        <button
          class="send-btn"
          :disabled="!inputText.trim() || sending"
          @click="handleSend"
        >
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
            <path d="M3 10L17 3L10 17L9 11L3 10Z" fill="currentColor" />
          </svg>
        </button>
      </div>
      <p class="input-hint">按 Enter 发送，Shift+Enter 换行</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, nextTick } from "vue";
import MessageBubble from "./MessageBubble.vue";
import { sendChat } from "../services/api";
import type { ChatMessage, SSEEvent } from "../types";

const messages = ref<ChatMessage[]>([]);
const inputText = ref("");
const sending = ref(false);
const messagesRef = ref<HTMLDivElement>();
const scrollAnchor = ref<HTMLDivElement>();
const inputRef = ref<HTMLTextAreaElement>();
let abortController: AbortController | null = null;

const suggestions = [
  "公司的年假制度是怎样的？",
  "加班费如何计算？",
  "试用期有哪些规定？",
  "如何申请公司福利？",
];

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

function scrollToBottom() {
  nextTick(() => {
    scrollAnchor.value?.scrollIntoView({ behavior: "smooth" });
  });
}

function autoResize() {
  const el = inputRef.value;
  if (!el) return;
  el.style.height = "auto";
  el.style.height = Math.min(el.scrollHeight, 120) + "px";
}

function handleSuggestion(text: string) {
  inputText.value = text;
  handleSend();
}

async function handleSend(e?: KeyboardEvent) {
  if (e?.shiftKey) return;
  e?.preventDefault();

  const question = inputText.value.trim();
  if (!question || sending.value) return;

  // 添加用户消息
  const userMsg: ChatMessage = {
    id: generateId(),
    role: "user",
    content: question,
  };
  messages.value.push(userMsg);

  // 添加助手占位消息
  const assistantMsg = reactive<ChatMessage>({
    id: generateId(),
    role: "assistant",
    content: "",
    loading: true,
  });
  messages.value.push(assistantMsg);

  inputText.value = "";
  nextTick(() => {
    if (inputRef.value) {
      inputRef.value.style.height = "auto";
    }
  });
  sending.value = true;
  scrollToBottom();

  abortController = new AbortController();

  try {
    await sendChat(
      question,
      (event: SSEEvent) => {
        switch (event.type) {
          case "metadata":
            assistantMsg.sourceType = event.sourceType;
            assistantMsg.documentCount = event.documentCount;
            assistantMsg.loading = false;
            break;
          case "content":
            if (assistantMsg.loading) assistantMsg.loading = false;
            assistantMsg.content += event.content || "";
            scrollToBottom();
            break;
          case "error":
            assistantMsg.loading = false;
            assistantMsg.content = `⚠️ ${event.message || "生成失败"}`;
            break;
          case "done":
            assistantMsg.loading = false;
            break;
        }
      },
      abortController.signal,
    );
  } catch (error: any) {
    if (error.name !== "AbortError") {
      assistantMsg.loading = false;
      assistantMsg.content = `⚠️ 请求失败: ${error.message}`;
    }
  } finally {
    sending.value = false;
    abortController = null;
    scrollToBottom();
  }
}
</script>

<style scoped>
.chat-window {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

/* Messages area */
.messages-area {
  flex: 1;
  overflow-y: auto;
  padding: 32px 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

/* Welcome */
.welcome {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 40px 20px;
  animation: fadeIn 0.6s ease;
}

@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.welcome-icon {
  margin-bottom: 24px;
  animation: float 4s ease-in-out infinite;
}

@keyframes float {
  0%,
  100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-8px);
  }
}

.welcome-title {
  font-size: 26px;
  font-weight: 700;
  color: #fff;
  margin-bottom: 12px;
  background: linear-gradient(135deg, #fff, rgba(255, 255, 255, 0.7));
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}

.welcome-desc {
  font-size: 15px;
  color: rgba(255, 255, 255, 0.45);
  max-width: 420px;
  line-height: 1.6;
  margin-bottom: 32px;
}

.welcome-suggestions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  justify-content: center;
  max-width: 500px;
}

.suggestion-btn {
  padding: 10px 18px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 20px;
  background: rgba(255, 255, 255, 0.04);
  color: rgba(255, 255, 255, 0.6);
  font-size: 14px;
  cursor: pointer;
  transition: all 0.25s ease;
  backdrop-filter: blur(8px);
}

.suggestion-btn:hover {
  background: rgba(0, 212, 170, 0.1);
  border-color: rgba(0, 212, 170, 0.25);
  color: #00d4aa;
  transform: translateY(-1px);
}

/* Input area */
.input-area {
  padding: 16px 24px 20px;
  background: rgba(255, 255, 255, 0.03);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-top: 1px solid rgba(255, 255, 255, 0.05);
}

.input-wrapper {
  display: flex;
  align-items: flex-end;
  gap: 12px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 16px;
  padding: 8px 8px 8px 18px;
  transition: border-color 0.2s ease;
}

.input-wrapper:focus-within {
  border-color: rgba(0, 212, 170, 0.3);
}

.chat-input {
  flex: 1;
  border: none;
  background: none;
  color: #e0e0e0;
  font-size: 15px;
  line-height: 1.5;
  resize: none;
  outline: none;
  max-height: 120px;
  padding: 6px 0;
  font-family: inherit;
}

.chat-input::placeholder {
  color: rgba(255, 255, 255, 0.25);
}

.chat-input:disabled {
  opacity: 0.5;
}

.send-btn {
  flex-shrink: 0;
  width: 40px;
  height: 40px;
  border: none;
  border-radius: 12px;
  background: linear-gradient(135deg, #00d4aa, #0099cc);
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.2s ease;
}

.send-btn:hover:not(:disabled) {
  transform: scale(1.05);
  box-shadow: 0 4px 16px rgba(0, 212, 170, 0.3);
}

.send-btn:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}

.input-hint {
  text-align: center;
  font-size: 11px;
  color: rgba(255, 255, 255, 0.15);
  margin-top: 8px;
}
</style>
