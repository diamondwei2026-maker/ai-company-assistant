<template>
  <div class="home-layout">
    <!-- 侧边栏 -->
    <aside class="sidebar">
      <div class="sidebar-header">
        <div class="logo-icon">
          <svg width="36" height="36" viewBox="0 0 36 36" fill="none">
            <defs>
              <linearGradient id="logoGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="#00d4aa" />
                <stop offset="100%" stop-color="#0099cc" />
              </linearGradient>
            </defs>
            <rect
              width="36"
              height="36"
              rx="10"
              fill="url(#logoGrad)"
              opacity="0.15"
            />
            <path
              d="M10 18C10 13.58 13.58 10 18 10C22.42 10 26 13.58 26 18"
              stroke="url(#logoGrad)"
              stroke-width="2"
              stroke-linecap="round"
            />
            <circle cx="14" cy="19" r="1.5" fill="#00d4aa" />
            <circle cx="22" cy="19" r="1.5" fill="#00d4aa" />
            <path
              d="M14 23C14 23 16 25 18 25C20 25 22 23 22 23"
              stroke="#00d4aa"
              stroke-width="1.5"
              stroke-linecap="round"
            />
          </svg>
        </div>
        <div class="logo-text">
          <h1>AI 公司助手</h1>
          <p class="logo-subtitle">智能知识问答系统</p>
        </div>
      </div>

      <div class="sidebar-divider"></div>

      <div class="sidebar-section">
        <h3 class="section-title">📄 文档索引</h3>
        <div class="status-card">
          <div class="status-row">
            <span class="status-label">状态</span>
            <span
              :class="['status-badge', status.indexed ? 'online' : 'offline']"
            >
              {{ status.indexed ? "已就绪" : "未索引" }}
            </span>
          </div>
          <div class="status-row">
            <span class="status-label">文件数</span>
            <span class="status-value">{{ status.fileCount }}</span>
          </div>
          <div class="status-row">
            <span class="status-label">文本块</span>
            <span class="status-value">{{ status.chunkCount }}</span>
          </div>
          <div v-if="status.lastIndexTime" class="status-row">
            <span class="status-label">更新时间</span>
            <span class="status-value small">{{
              formatTime(status.lastIndexTime)
            }}</span>
          </div>
        </div>
        <button
          class="reindex-btn"
          :disabled="reindexing"
          @click="handleReindex"
        >
          <span v-if="reindexing" class="btn-spinner"></span>
          <span v-else>🔄</span>
          {{ reindexing ? "重建中..." : "重建索引" }}
        </button>
      </div>

      <div class="sidebar-divider"></div>

      <div class="sidebar-section">
        <h3 class="section-title">💡 使用提示</h3>
        <ul class="tips-list">
          <li>直接输入问题即可获得回答</li>
          <li>公司资料优先于法律参考</li>
          <li>添加新文件后需重建索引</li>
          <li>支持 PDF/Word/Excel/图片等格式</li>
        </ul>
      </div>

      <div class="sidebar-footer">
        <p>Powered by RAG + LangChain</p>
      </div>
    </aside>

    <!-- 主聊天区 -->
    <main class="main-area">
      <ChatWindow />
    </main>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from "vue";
import ChatWindow from "../components/ChatWindow.vue";
import { fetchDocumentStatus, triggerReindex } from "../services/api";
import type { DocumentStatus } from "../types";

const status = ref<DocumentStatus>({
  indexed: false,
  fileCount: 0,
  chunkCount: 0,
  lastIndexTime: null,
});

const reindexing = ref(false);

function formatTime(isoStr: string): string {
  try {
    const date = new Date(isoStr);
    return date.toLocaleString("zh-CN", {
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return isoStr;
  }
}

async function loadStatus() {
  try {
    status.value = await fetchDocumentStatus();
  } catch {
    // ignore on initial load
  }
}

async function handleReindex() {
  reindexing.value = true;
  try {
    const result = await triggerReindex();
    status.value = {
      indexed: true,
      fileCount: result.fileCount,
      chunkCount: result.chunkCount,
      lastIndexTime: new Date().toISOString(),
    };
  } catch (error: any) {
    console.error("重建索引失败:", error.message);
  } finally {
    reindexing.value = false;
  }
}

onMounted(loadStatus);
</script>

<style scoped>
.home-layout {
  display: flex;
  height: 100vh;
  width: 100vw;
}

/* Sidebar */
.sidebar {
  width: 280px;
  min-width: 280px;
  background: rgba(255, 255, 255, 0.03);
  backdrop-filter: blur(24px);
  -webkit-backdrop-filter: blur(24px);
  border-right: 1px solid rgba(255, 255, 255, 0.06);
  display: flex;
  flex-direction: column;
  padding: 24px 20px;
  overflow-y: auto;
}

.sidebar-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 8px;
}

.logo-icon {
  flex-shrink: 0;
}

.logo-text h1 {
  font-size: 18px;
  font-weight: 700;
  color: #fff;
  letter-spacing: 0.5px;
}

.logo-subtitle {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.4);
  margin-top: 2px;
}

.sidebar-divider {
  height: 1px;
  background: linear-gradient(
    90deg,
    transparent,
    rgba(255, 255, 255, 0.08),
    transparent
  );
  margin: 20px 0;
}

.sidebar-section {
  margin-bottom: 4px;
}

.section-title {
  font-size: 13px;
  font-weight: 600;
  color: rgba(255, 255, 255, 0.5);
  margin-bottom: 12px;
  text-transform: uppercase;
  letter-spacing: 1px;
}

.status-card {
  background: rgba(255, 255, 255, 0.04);
  border-radius: 12px;
  padding: 14px;
  border: 1px solid rgba(255, 255, 255, 0.05);
}

.status-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 6px 0;
}

.status-row + .status-row {
  border-top: 1px solid rgba(255, 255, 255, 0.04);
}

.status-label {
  font-size: 13px;
  color: rgba(255, 255, 255, 0.45);
}

.status-value {
  font-size: 14px;
  font-weight: 600;
  color: #fff;
}

.status-value.small {
  font-size: 12px;
  font-weight: 400;
  color: rgba(255, 255, 255, 0.6);
}

.status-badge {
  font-size: 12px;
  padding: 2px 10px;
  border-radius: 99px;
  font-weight: 500;
}

.status-badge.online {
  background: rgba(0, 212, 170, 0.15);
  color: #00d4aa;
}

.status-badge.offline {
  background: rgba(255, 179, 71, 0.15);
  color: #ffb347;
}

.reindex-btn {
  width: 100%;
  margin-top: 12px;
  padding: 10px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.04);
  color: rgba(255, 255, 255, 0.8);
  font-size: 14px;
  cursor: pointer;
  transition: all 0.2s ease;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.reindex-btn:hover:not(:disabled) {
  background: rgba(0, 212, 170, 0.1);
  border-color: rgba(0, 212, 170, 0.2);
  color: #00d4aa;
}

.reindex-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-spinner {
  width: 14px;
  height: 14px;
  border: 2px solid rgba(255, 255, 255, 0.2);
  border-top-color: #00d4aa;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.tips-list {
  list-style: none;
  padding: 0;
}

.tips-list li {
  font-size: 13px;
  color: rgba(255, 255, 255, 0.4);
  padding: 5px 0;
  padding-left: 12px;
  position: relative;
  line-height: 1.6;
}

.tips-list li::before {
  content: "";
  position: absolute;
  left: 0;
  top: 12px;
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: rgba(0, 212, 170, 0.4);
}

.sidebar-footer {
  margin-top: auto;
  padding-top: 20px;
}

.sidebar-footer p {
  font-size: 11px;
  color: rgba(255, 255, 255, 0.2);
  text-align: center;
}

/* Main */
.main-area {
  flex: 1;
  display: flex;
  min-width: 0;
}
</style>
