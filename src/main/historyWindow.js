// 翻译历史记录弹窗
const { BrowserWindow, screen, ipcMain } = require('electron');
const Store = require('electron-store');
const path = require('path');

const store = new Store();
let historyWindow = null;

/**
 * HTML转义函数
 */
function escapeHtml(text) {
  if (!text) return '';
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * 格式化时间戳
 */
function formatTime(timestamp) {
  if (!timestamp) return '未知时间';
  const date = new Date(timestamp);
  const now = new Date();
  const diff = now - date;
  
  // 小于1分钟
  if (diff < 60000) {
    return '刚刚';
  }
  // 小于1小时
  if (diff < 3600000) {
    return `${Math.floor(diff / 60000)}分钟前`;
  }
  // 小于24小时
  if (diff < 86400000) {
    return `${Math.floor(diff / 3600000)}小时前`;
  }
  // 小于7天
  if (diff < 604800000) {
    return `${Math.floor(diff / 86400000)}天前`;
  }
  // 显示具体日期
  return date.toLocaleDateString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
}

/**
 * 创建历史记录弹窗
 */
function createHistoryWindow() {
  if (historyWindow && !historyWindow.isDestroyed()) {
    historyWindow.focus();
    return historyWindow;
  }

  const primaryDisplay = screen.getPrimaryDisplay();
  const { width, height } = primaryDisplay.workAreaSize;

  historyWindow = new BrowserWindow({
    width: 600,
    height: 500,
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    transparent: false,
    resizable: true,
    backgroundColor: '#ffffff',
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      webSecurity: false
    }
  });

  // 设置窗口位置（屏幕中央）
  historyWindow.setPosition(
    Math.floor((width - 600) / 2),
    Math.floor((height - 500) / 2)
  );

  historyWindow.on('closed', () => {
    historyWindow = null;
  });

  return historyWindow;
}

/**
 * 显示历史记录弹窗
 */
function showHistoryWindow() {
  const win = createHistoryWindow();
  
  // 读取历史记录（最多50条）
  const allHistory = store.get('translationHistory', []);
  const history = allHistory.slice(0, 50); // 只取最近50条

  // 生成历史记录HTML
  let historyHTML = '';
  if (history.length === 0) {
    historyHTML = `
      <div class="empty-state">
        <div class="empty-icon">📜</div>
        <p>暂无翻译记录</p>
        <p class="empty-hint">开始使用翻译功能后，记录会显示在这里</p>
      </div>
    `;
  } else {
    historyHTML = history.map((item, index) => {
      const originalText = escapeHtml(item.originalText || '');
      const translatedText = escapeHtml(item.translatedText || '');
      const time = formatTime(item.timestamp || item.id);
      const lang = item.detectedLanguage || '未知';
      
      // 截断长文本
      const shortOriginal = originalText.length > 50 ? originalText.substring(0, 50) + '...' : originalText;
      const shortTranslated = translatedText.length > 50 ? translatedText.substring(0, 50) + '...' : translatedText;
      
      return `
        <div class="history-item" data-index="${index}">
          <div class="history-item-header">
            <span class="history-time">${time}</span>
            <span class="history-lang">🌐 ${lang}</span>
            <button class="delete-btn" data-id="${item.id || item.timestamp || index}" title="删除">×</button>
          </div>
          <div class="history-item-content">
            <div class="history-original">
              <span class="label">原文:</span>
              <span class="text" title="${originalText}">${shortOriginal}</span>
            </div>
            <div class="history-translated">
              <span class="label">译文:</span>
              <span class="text" title="${translatedText}">${shortTranslated}</span>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  // 加载历史记录页面HTML
  win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(`
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>翻译历史</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Microsoft YaHei', sans-serif;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: #333;
          height: 100vh;
          overflow: hidden;
          display: flex;
          flex-direction: column;
        }
        .header {
          background: rgba(255, 255, 255, 0.2);
          padding: 12px 16px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          backdrop-filter: blur(10px);
        }
        .header-left {
          display: flex;
          align-items: center;
          gap: 12px;
        }
        .header-title {
          color: white;
          font-size: 16px;
          font-weight: 600;
        }
        .header-count {
          color: rgba(255, 255, 255, 0.8);
          font-size: 12px;
        }
        .header-actions {
          display: flex;
          gap: 8px;
        }
        .header-btn {
          padding: 6px 12px;
          background: rgba(255, 255, 255, 0.3);
          border: none;
          border-radius: 6px;
          color: white;
          font-size: 12px;
          cursor: pointer;
          transition: all 0.2s;
        }
        .header-btn:hover {
          background: rgba(255, 255, 255, 0.5);
        }
        .close-btn {
          width: 28px;
          height: 28px;
          background: rgba(255, 255, 255, 0.3);
          border: none;
          border-radius: 50%;
          color: white;
          font-size: 18px;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all 0.2s;
        }
        .close-btn:hover {
          background: rgba(255, 255, 255, 0.5);
          transform: rotate(90deg);
        }
        .content {
          flex: 1;
          padding: 16px;
          overflow-y: auto;
          background: white;
        }
        .empty-state {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          height: 100%;
          color: #999;
        }
        .empty-icon {
          font-size: 48px;
          margin-bottom: 16px;
        }
        .empty-state p {
          margin: 8px 0;
        }
        .empty-hint {
          font-size: 12px;
          color: #ccc;
        }
        .history-item {
          background: #f8f9fa;
          border-radius: 8px;
          padding: 12px;
          margin-bottom: 12px;
          border-left: 3px solid #667eea;
          transition: all 0.2s;
          cursor: pointer;
        }
        .history-item:hover {
          background: #e9ecef;
          transform: translateX(4px);
        }
        .history-item-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 8px;
        }
        .history-time {
          font-size: 12px;
          color: #666;
        }
        .history-lang {
          font-size: 12px;
          color: #667eea;
        }
        .delete-btn {
          width: 20px;
          height: 20px;
          background: rgba(255, 0, 0, 0.1);
          border: none;
          border-radius: 50%;
          color: #ff4444;
          font-size: 16px;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all 0.2s;
        }
        .delete-btn:hover {
          background: rgba(255, 0, 0, 0.2);
          transform: scale(1.1);
        }
        .history-item-content {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }
        .history-original, .history-translated {
          display: flex;
          gap: 8px;
        }
        .label {
          font-size: 12px;
          color: #999;
          min-width: 40px;
        }
        .text {
          font-size: 13px;
          color: #333;
          flex: 1;
        }
        .history-translated .text {
          color: #48bb78;
          font-weight: 500;
        }
        ::-webkit-scrollbar {
          width: 8px;
        }
        ::-webkit-scrollbar-track {
          background: #f1f1f1;
        }
        ::-webkit-scrollbar-thumb {
          background: #888;
          border-radius: 4px;
        }
        ::-webkit-scrollbar-thumb:hover {
          background: #555;
        }
      </style>
    </head>
    <body>
      <div class="header">
        <div class="header-left">
          <div class="header-title">📜 翻译历史</div>
          <div class="header-count">共 ${history.length} 条</div>
        </div>
        <div class="header-actions">
          <button class="header-btn" id="clearBtn">清空历史</button>
          <button class="close-btn" id="closeBtn">×</button>
        </div>
      </div>
      <div class="content" id="historyContent">
        ${historyHTML}
      </div>
      <script>
        const { ipcRenderer } = require('electron');
        const Store = require('electron-store');
        const store = new Store();
        
        const closeBtn = document.getElementById('closeBtn');
        const clearBtn = document.getElementById('clearBtn');
        const historyContent = document.getElementById('historyContent');
        
        // 关闭按钮
        closeBtn.onclick = () => {
          ipcRenderer.send('close-history-window');
        };
        
        // 清空历史按钮
        clearBtn.onclick = () => {
          if (confirm('确定要清空所有翻译历史吗？此操作不可恢复。')) {
            store.set('translationHistory', []);
            historyContent.innerHTML = \`
              <div class="empty-state">
                <div class="empty-icon">📜</div>
                <p>暂无翻译记录</p>
                <p class="empty-hint">开始使用翻译功能后，记录会显示在这里</p>
              </div>
            \`;
            // 更新标题
            document.querySelector('.header-count').textContent = '共 0 条';
          }
        };
        
        // 删除单条记录
        document.addEventListener('click', (e) => {
          if (e.target.classList.contains('delete-btn')) {
            e.stopPropagation(); // 阻止触发item点击
            const id = e.target.getAttribute('data-id');
            if (confirm('确定要删除这条记录吗？')) {
              const history = store.get('translationHistory', []);
              const newHistory = history.filter(item => {
                const itemId = item.id || item.timestamp || '';
                return String(itemId) !== String(id);
              });
              store.set('translationHistory', newHistory);
              // 重新加载页面
              location.reload();
            }
          } else if (e.target.closest('.history-item')) {
            // 点击历史记录项，显示详情
            const item = e.target.closest('.history-item');
            const index = parseInt(item.getAttribute('data-index'));
            const history = store.get('translationHistory', []);
            if (history[index]) {
              const record = history[index];
              // 发送消息显示详情
              ipcRenderer.send('show-history-detail', {
                originalText: record.originalText || '',
                translatedText: record.translatedText || '',
                detectedLanguage: record.detectedLanguage || '未知',
                timestamp: record.timestamp || record.id
              });
            }
          }
        });
        
        // 窗口拖拽
        let isDragging = false;
        let startX, startY;
        
        document.querySelector('.header').addEventListener('mousedown', (e) => {
          if (e.target.tagName === 'BUTTON') return;
          isDragging = true;
          startX = e.screenX;
          startY = e.screenY;
          e.preventDefault();
        });
        
        document.addEventListener('mousemove', (e) => {
          if (!isDragging) return;
          const deltaX = e.screenX - startX;
          const deltaY = e.screenY - startY;
          startX = e.screenX;
          startY = e.screenY;
          ipcRenderer.send('move-history-window', { x: deltaX, y: deltaY });
        });
        
        document.addEventListener('mouseup', () => {
          isDragging = false;
        });
      </script>
    </body>
    </html>
  `)}`);

  win.show();
  win.focus();
}

/**
 * 关闭历史记录弹窗
 */
function closeHistoryWindow() {
  if (historyWindow && !historyWindow.isDestroyed()) {
    historyWindow.close();
    historyWindow = null;
  }
}

/**
 * 销毁历史记录弹窗
 */
function destroyHistoryWindow() {
  if (historyWindow && !historyWindow.isDestroyed()) {
    historyWindow.destroy();
    historyWindow = null;
  }
}

module.exports = {
  showHistoryWindow,
  closeHistoryWindow,
  destroyHistoryWindow,
  getHistoryWindow: () => historyWindow
};

