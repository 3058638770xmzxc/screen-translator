// 主控制弹窗 - 轻量化版本的主界面
const { BrowserWindow, screen, ipcMain } = require('electron');
const path = require('path');

let miniPanelWindow = null;

/**
 * 创建主控制弹窗
 */
function createMiniControlPanel() {
  if (miniPanelWindow && !miniPanelWindow.isDestroyed()) {
    miniPanelWindow.focus();
    return miniPanelWindow;
  }

  miniPanelWindow = new BrowserWindow({
    width: 200,
    height: 140,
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

  // 加载主控制弹窗HTML - 使用内嵌HTML
  miniPanelWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(`
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <style>
        * { 
          margin: 0; 
          padding: 0; 
          box-sizing: border-box; 
        }
        body {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Microsoft YaHei', sans-serif;
          background: transparent;
          overflow: hidden;
          user-select: none;
        }
        .mini-panel {
          background: rgba(102, 126, 234, 0.95);
          border-radius: 12px;
          padding: 12px;
          box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
          backdrop-filter: blur(10px);
          width: 200px;
          position: relative;
        }
        .header {
          display: flex;
          justify-content: flex-end;
          margin-bottom: 8px;
        }
        .close-btn {
          width: 20px;
          height: 20px;
          background: rgba(255, 255, 255, 0.3);
          border: none;
          border-radius: 50%;
          color: white;
          font-size: 14px;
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
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .action-btn {
          width: 100%;
          padding: 10px 16px;
          background: white;
          color: #667eea;
          border: none;
          border-radius: 8px;
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          transition: all 0.2s;
        }
        .action-btn:hover { 
          transform: translateY(-2px); 
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2); 
        }
        .action-btn:active {
          transform: translateY(0);
        }
        .action-btn:disabled { 
          opacity: 0.6; 
          cursor: not-allowed;
          transform: none;
        }
        .translate-btn {
          background: white;
          color: #667eea;
        }
        .history-btn {
          background: rgba(255, 255, 255, 0.9);
          color: #48bb78;
        }
        .icon {
          font-size: 16px;
        }
      </style>
    </head>
    <body>
      <div class="mini-panel" id="miniPanel">
        <div class="header">
          <button class="close-btn" id="closeBtn">×</button>
        </div>
        <div class="content">
          <button class="action-btn translate-btn" id="translateBtn">
            <span class="icon">🔍</span>
            <span>开始翻译</span>
          </button>
          <button class="action-btn history-btn" id="historyBtn">
            <span class="icon">📜</span>
            <span>翻译历史</span>
          </button>
        </div>
      </div>
      <script>
        const { ipcRenderer } = require('electron');
        const translateBtn = document.getElementById('translateBtn');
        const historyBtn = document.getElementById('historyBtn');
        const closeBtn = document.getElementById('closeBtn');
        const miniPanel = document.getElementById('miniPanel');
        
        // 关闭按钮功能 - 隐藏到托盘
        closeBtn.onclick = () => {
          ipcRenderer.send('hide-mini-panel');
        };
        
        // 翻译按钮功能
        translateBtn.onclick = () => {
          ipcRenderer.send('trigger-translate');
        };
        
        // 历史记录按钮功能
        historyBtn.onclick = () => {
          ipcRenderer.send('show-history');
        };
        
        // 窗口拖拽功能
        let isDragging = false;
        let startX, startY;
        
        miniPanel.addEventListener('mousedown', (e) => {
          // 如果点击的是按钮，不触发拖拽
          if (e.target.tagName === 'BUTTON' || e.target.closest('button')) {
            return;
          }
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
          ipcRenderer.send('move-mini-panel', { x: deltaX, y: deltaY });
        });
        
        document.addEventListener('mouseup', () => {
          isDragging = false;
        });
      </script>
    </body>
    </html>
  `)}`);

  // 设置窗口位置（屏幕右上角）
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width, height } = primaryDisplay.workAreaSize;
  const x = width - 220;
  const y = 20;
  
  miniPanelWindow.setPosition(x, y);
  console.log(`[PANEL] Mini control panel position: x=${x}, y=${y}, screen size: ${width}x${height}`);

  // 允许鼠标事件
  miniPanelWindow.setIgnoreMouseEvents(false);

  // 窗口关闭事件
  miniPanelWindow.on('closed', () => {
    miniPanelWindow = null;
  });
  
  // 窗口准备好后确保显示
  miniPanelWindow.once('ready-to-show', () => {
    miniPanelWindow.show();
    miniPanelWindow.focus();
    console.log('[PANEL] Mini control panel ready');
  });

  return miniPanelWindow;
}

/**
 * 显示主控制弹窗
 */
function showMiniControlPanel() {
  try {
    const panel = createMiniControlPanel();
    if (panel && !panel.isDestroyed()) {
      panel.show();
      panel.focus();
      // 确保窗口在最前面
      panel.setAlwaysOnTop(true, 'screen-saver');
      console.log('[PANEL] Mini control panel displayed');
    } else {
      console.error('[ERROR] Failed to create mini control panel');
    }
  } catch (error) {
    console.error('[ERROR] Error showing mini control panel:', error.message);
  }
}

/**
 * 隐藏主控制弹窗
 */
function hideMiniControlPanel() {
  if (miniPanelWindow && !miniPanelWindow.isDestroyed()) {
    miniPanelWindow.hide();
  }
}

/**
 * 切换主控制弹窗显示/隐藏
 */
function toggleMiniControlPanel() {
  if (miniPanelWindow && !miniPanelWindow.isDestroyed() && miniPanelWindow.isVisible()) {
    hideMiniControlPanel();
  } else {
    showMiniControlPanel();
  }
}

/**
 * 销毁主控制弹窗
 */
function destroyMiniControlPanel() {
  if (miniPanelWindow && !miniPanelWindow.isDestroyed()) {
    miniPanelWindow.destroy();
    miniPanelWindow = null;
  }
}

module.exports = {
  createMiniControlPanel,
  showMiniControlPanel,
  hideMiniControlPanel,
  toggleMiniControlPanel,
  destroyMiniControlPanel,
  getMiniControlPanel: () => miniPanelWindow
};

