// 悬浮翻译窗口
const { BrowserWindow, screen } = require('electron');
const path = require('path');

let overlayWindow = null;

/**
 * 创建悬浮翻译窗口
 */
function createOverlayWindow() {
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    overlayWindow.focus();
    return overlayWindow;
  }

  overlayWindow = new BrowserWindow({
    width: 300,
    height: 100,
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    transparent: true,
    resizable: false,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      webSecurity: false
    }
  });

  // 加载悬浮窗HTML - 使用内嵌HTML，简化处理
  overlayWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(`
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Microsoft YaHei', sans-serif;
          background: transparent;
          overflow: hidden;
        }
        .overlay-container {
          background: rgba(102, 126, 234, 0.95);
          border-radius: 12px;
          padding: 16px;
          box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
          backdrop-filter: blur(10px);
          min-width: 280px;
          position: relative;
        }
        .close-btn {
          position: absolute;
          top: 8px;
          right: 8px;
          width: 24px;
          height: 24px;
          background: rgba(255, 255, 255, 0.3);
          border: none;
          border-radius: 50%;
          color: white;
          font-size: 14px;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .close-btn:hover { background: rgba(255, 255, 255, 0.5); }
        .translate-btn {
          width: 100%;
          padding: 12px 20px;
          background: white;
          color: #667eea;
          border: none;
          border-radius: 8px;
          font-size: 16px;
          font-weight: 600;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
        }
        .translate-btn:hover { transform: translateY(-2px); box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2); }
        .translate-btn:disabled { opacity: 0.6; cursor: not-allowed; }
        .status-text {
          margin-top: 8px;
          font-size: 12px;
          color: rgba(255, 255, 255, 0.9);
          text-align: center;
        }
      </style>
    </head>
    <body>
      <div class="overlay-container">
        <button class="close-btn" id="closeBtn">×</button>
        <button class="translate-btn" id="translateBtn">
          <span>🔍</span>
          <span>翻译屏幕</span>
        </button>
        <div class="status-text" id="statusText">按 Ctrl+Shift+T 也可触发</div>
      </div>
      <script>
        const { ipcRenderer } = require('electron');
        const translateBtn = document.getElementById('translateBtn');
        const closeBtn = document.getElementById('closeBtn');
        const statusText = document.getElementById('statusText');
        let isTranslating = false;
        
        // 关闭按钮功能
        closeBtn.onclick = () => {
          ipcRenderer.send('close-overlay');
        };
        
        // 翻译按钮功能
        translateBtn.onclick = () => {
          if (isTranslating) return;
          isTranslating = true;
          translateBtn.disabled = true;
          translateBtn.innerHTML = '<span>⏳</span><span>翻译中...</span>';
          statusText.textContent = '正在捕获屏幕并识别文字...';
          ipcRenderer.send('trigger-overlay-translate');
          
          setTimeout(() => {
            isTranslating = false;
            translateBtn.disabled = false;
            translateBtn.innerHTML = '<span>🔍</span><span>翻译屏幕</span>';
            statusText.textContent = '按 Ctrl+Shift+T 也可触发';
          }, 3000);
        };
        
        // 监听翻译结果
        ipcRenderer.on('translation-result', (event, result) => {
          if (result.success) {
            statusText.textContent = '翻译成功！查看主窗口';
          } else {
            statusText.textContent = result.error || '翻译失败';
          }
        });
      </script>
    </body>
    </html>
  `)}`);

  // 设置窗口位置（右上角）
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width, height } = primaryDisplay.workAreaSize;
  overlayWindow.setPosition(width - 320, 20);

  // 点击外部区域不关闭窗口
  overlayWindow.setIgnoreMouseEvents(false);

  overlayWindow.on('closed', () => {
    overlayWindow = null;
  });

  return overlayWindow;
}

/**
 * 显示悬浮翻译窗口
 */
function showOverlayWindow() {
  const overlay = createOverlayWindow();
  overlay.show();
  overlay.focus();
}

/**
 * 隐藏悬浮翻译窗口
 */
function hideOverlayWindow() {
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    overlayWindow.hide();
  }
}

/**
 * 销毁悬浮翻译窗口
 */
function destroyOverlayWindow() {
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    overlayWindow.destroy();
    overlayWindow = null;
  }
}

module.exports = {
  createOverlayWindow,
  showOverlayWindow,
  hideOverlayWindow,
  destroyOverlayWindow,
  getOverlayWindow: () => overlayWindow
};

