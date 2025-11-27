// 展示管理器 - 根据设置显示翻译结果
const { BrowserWindow, screen } = require('electron');
const path = require('path');
const Store = require('electron-store');

const store = new Store();

/**
 * 获取展示设置
 */
function getDisplaySettings() {
  const settings = store.get('settings', {});
  const display = settings.display || {};
  
  return {
    defaultMode: display.defaultMode || 'window',
    fontSize: display.fontSize || 14,
    theme: display.theme || 'light'
  };
}

/**
 * 根据展示模式显示翻译结果
 */
function showTranslationResultByMode(translationData) {
  const displaySettings = getDisplaySettings();
  const mode = displaySettings.defaultMode;
  
  switch (mode) {
    case 'overlay':
      showOverlayMode(translationData, displaySettings);
      break;
    case 'popup':
      showPopupMode(translationData, displaySettings);
      break;
    case 'sidebar':
      showSidebarMode(translationData, displaySettings);
      break;
    case 'window':
    default:
      showWindowMode(translationData, displaySettings);
      break;
  }
}

/**
 * 覆盖模式 - 在原文字上方显示
 */
function showOverlayMode(translationData, settings) {
  // 使用弹窗模式作为基础，但可以后续扩展为真正的覆盖模式
  showWindowMode(translationData, settings);
}

/**
 * 悬浮提示模式 - 小提示框
 */
function showPopupMode(translationData, settings) {
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width } = primaryDisplay.workAreaSize;
  
  let popupWindow = new BrowserWindow({
    width: 400,
    height: 150,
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

  // 右上角显示
  popupWindow.setPosition(width - 420, 20);

  const themeColors = settings.theme === 'dark' ? {
    bg: 'rgba(30, 30, 30, 0.95)',
    text: '#fff',
    border: '#555'
  } : {
    bg: 'rgba(255, 255, 255, 0.95)',
    text: '#333',
    border: '#ddd'
  };

  popupWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(`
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
        .popup-container {
          background: ${themeColors.bg};
          border: 1px solid ${themeColors.border};
          border-radius: 8px;
          padding: 12px;
          box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
          backdrop-filter: blur(10px);
        }
        .popup-text {
          color: ${themeColors.text};
          font-size: ${settings.fontSize}px;
          line-height: 1.6;
          word-wrap: break-word;
        }
        .popup-close {
          position: absolute;
          top: 4px;
          right: 4px;
          width: 20px;
          height: 20px;
          background: rgba(0, 0, 0, 0.2);
          border: none;
          border-radius: 50%;
          color: ${themeColors.text};
          cursor: pointer;
          font-size: 12px;
        }
      </style>
    </head>
    <body>
      <div class="popup-container" style="position: relative;">
        <button class="popup-close" onclick="window.close()">×</button>
        <div class="popup-text">${escapeHtml(translationData.translatedText || '翻译结果为空')}</div>
      </div>
      <script>
        setTimeout(() => {
          window.close();
        }, 5000); // 5秒后自动关闭
      </script>
    </body>
    </html>
  `)}`);

  popupWindow.show();
  
  registerWindow(popupWindow);
  
  // 5秒后自动关闭
  setTimeout(() => {
    if (popupWindow && !popupWindow.isDestroyed()) {
      popupWindow.close();
    }
  }, 5000);
}

/**
 * 侧边栏模式
 */
function showSidebarMode(translationData, settings) {
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width, height } = primaryDisplay.workAreaSize;
  
  let sidebarWindow = new BrowserWindow({
    width: 400,
    height: height - 40,
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    transparent: false,
    resizable: true,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      webSecurity: false
    }
  });

  // 右侧显示
  sidebarWindow.setPosition(width - 420, 20);

  const themeColors = settings.theme === 'dark' ? {
    bg: '#1e1e1e',
    text: '#fff',
    border: '#555',
    headerBg: '#2d2d2d'
  } : {
    bg: '#ffffff',
    text: '#333',
    border: '#ddd',
    headerBg: '#f5f5f5'
  };

  sidebarWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(`
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Microsoft YaHei', sans-serif;
          background: ${themeColors.bg};
          color: ${themeColors.text};
          height: 100vh;
          overflow: hidden;
          display: flex;
          flex-direction: column;
        }
        .sidebar-header {
          background: ${themeColors.headerBg};
          padding: 12px 16px;
          border-bottom: 1px solid ${themeColors.border};
          display: flex;
          justify-content: space-between;
          align-items: center;
        }
        .sidebar-title {
          font-size: 14px;
          font-weight: 600;
        }
        .sidebar-close {
          width: 24px;
          height: 24px;
          background: rgba(0, 0, 0, 0.1);
          border: none;
          border-radius: 50%;
          color: ${themeColors.text};
          cursor: pointer;
        }
        .sidebar-content {
          flex: 1;
          padding: 16px;
          overflow-y: auto;
        }
        .original {
          margin-bottom: 16px;
          padding: 12px;
          background: rgba(0, 0, 0, 0.05);
          border-left: 3px solid #667eea;
          border-radius: 4px;
          font-size: ${settings.fontSize - 1}px;
        }
        .translated {
          padding: 12px;
          background: rgba(76, 175, 80, 0.1);
          border-left: 3px solid #4caf50;
          border-radius: 4px;
          font-size: ${settings.fontSize}px;
          font-weight: 500;
          line-height: 1.6;
          word-wrap: break-word;
        }
      </style>
    </head>
    <body>
      <div class="sidebar-header">
        <div class="sidebar-title">翻译结果</div>
        <button class="sidebar-close" onclick="window.close()">×</button>
      </div>
      <div class="sidebar-content">
        <div class="original">${escapeHtml(translationData.originalText || '')}</div>
        <div class="translated">${escapeHtml(translationData.translatedText || '')}</div>
      </div>
    </body>
    </html>
  `)}`);

  sidebarWindow.show();
  
  registerWindow(sidebarWindow);
}

/**
 * 弹窗模式 - 独立窗口（当前使用的模式）
 */
function showWindowMode(translationData, settings) {
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width, height } = primaryDisplay.workAreaSize;
  
  let resultWindow = new BrowserWindow({
    width: 600,
    height: 400,
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    transparent: false,
    resizable: true,
    backgroundColor: settings.theme === 'dark' ? '#1e1e1e' : '#ffffff',
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      webSecurity: false
    }
  });

  resultWindow.setPosition(
    Math.floor((width - 600) / 2),
    Math.floor((height - 400) / 2)
  );

  const themeColors = settings.theme === 'dark' ? {
    bg: '#1e1e1e',
    text: '#fff',
    border: '#555',
    headerBg: 'rgba(45, 45, 45, 0.9)',
    originalBg: '#2d2d2d',
    translatedBg: 'rgba(76, 175, 80, 0.2)',
    translatedText: '#81c784'
  } : {
    bg: '#ffffff',
    text: '#333',
    border: '#ddd',
    headerBg: 'rgba(102, 126, 234, 0.1)',
    originalBg: '#f5f5f5',
    translatedBg: '#e8f5e9',
    translatedText: '#2e7d32'
  };

  // 确保窗口在内容加载完成后再显示
  resultWindow.once('ready-to-show', () => {
    console.log('[RESULT] Result window ready to show');
    resultWindow.show();
    resultWindow.focus();
    console.log('[RESULT] Result window displayed and focused');
  });

  resultWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(`
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>翻译结果</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Microsoft YaHei', sans-serif;
          background: ${settings.theme === 'dark' ? '#1e1e1e' : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'};
          color: ${themeColors.text};
          height: 100vh;
          overflow: hidden;
          display: flex;
          flex-direction: column;
        }
        .header {
          background: ${settings.theme === 'dark' ? themeColors.headerBg : 'rgba(255, 255, 255, 0.2)'};
          padding: 12px 16px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          backdrop-filter: blur(10px);
        }
        .header-title {
          color: ${settings.theme === 'dark' ? themeColors.text : 'white'};
          font-size: 16px;
          font-weight: 600;
        }
        .close-btn {
          width: 28px;
          height: 28px;
          background: rgba(255, 255, 255, 0.3);
          border: none;
          border-radius: 50%;
          color: ${settings.theme === 'dark' ? themeColors.text : 'white'};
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
          padding: 20px;
          overflow-y: auto;
          background: ${themeColors.bg};
        }
        .result-section {
          margin-bottom: 24px;
        }
        .result-label {
          font-size: 12px;
          color: ${settings.theme === 'dark' ? '#999' : '#999'};
          margin-bottom: 8px;
          text-transform: uppercase;
          letter-spacing: 1px;
        }
        .original-text {
          padding: 16px;
          background: ${themeColors.originalBg};
          border-left: 4px solid #667eea;
          border-radius: 8px;
          line-height: 1.8;
          color: ${themeColors.text};
          font-size: ${settings.fontSize}px;
          white-space: pre-wrap;
          word-wrap: break-word;
        }
        .translated-text {
          padding: 16px;
          background: ${themeColors.translatedBg};
          border-left: 4px solid #4caf50;
          border-radius: 8px;
          line-height: 1.8;
          color: ${themeColors.translatedText};
          font-size: ${settings.fontSize}px;
          font-weight: 500;
          white-space: pre-wrap;
          word-wrap: break-word;
        }
        .meta-info {
          display: flex;
          gap: 16px;
          margin-top: 16px;
          padding-top: 16px;
          border-top: 1px solid ${themeColors.border};
          font-size: 12px;
          color: ${settings.theme === 'dark' ? '#999' : '#666'};
        }
        .meta-item {
          display: flex;
          align-items: center;
          gap: 4px;
        }
        ::-webkit-scrollbar {
          width: 8px;
        }
        ::-webkit-scrollbar-track {
          background: ${settings.theme === 'dark' ? '#2d2d2d' : '#f1f1f1'};
        }
        ::-webkit-scrollbar-thumb {
          background: ${settings.theme === 'dark' ? '#555' : '#888'};
          border-radius: 4px;
        }
        ::-webkit-scrollbar-thumb:hover {
          background: ${settings.theme === 'dark' ? '#777' : '#555'};
        }
      </style>
    </head>
    <body>
      <div class="header">
        <div class="header-title">✨ 翻译结果</div>
        <button class="close-btn" id="closeBtn">×</button>
      </div>
      <div class="content">
        <div class="result-section">
          <div class="result-label">原文</div>
          <div class="original-text" id="originalText">${escapeHtml(translationData.originalText || '未识别到文字')}</div>
        </div>
        <div class="result-section">
          <div class="result-label">翻译</div>
          <div class="translated-text" id="translatedText">${escapeHtml(translationData.translatedText || '翻译结果为空')}</div>
        </div>
        <div class="meta-info">
          <div class="meta-item">
            <span>🌐</span>
            <span>语言: ${translationData.detectedLanguage || '未知'}</span>
          </div>
          ${translationData.confidence ? `<div class="meta-item">
            <span>📊</span>
            <span>置信度: ${translationData.confidence.toFixed(0)}%</span>
          </div>` : ''}
        </div>
      </div>
      <script>
        const { ipcRenderer } = require('electron');
        
        document.getElementById('closeBtn').onclick = () => {
          ipcRenderer.send('close-result-window');
        };
        
        // 使窗口可拖拽
        let isDragging = false;
        let startX, startY;
        
        document.querySelector('.header').addEventListener('mousedown', (e) => {
          if (e.target.id === 'closeBtn') return;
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
          ipcRenderer.send('move-result-window', { x: deltaX, y: deltaY });
        });
        
        document.addEventListener('mouseup', () => {
          isDragging = false;
        });
        
        // ESC键关闭窗口
        document.addEventListener('keydown', (e) => {
          if (e.key === 'Escape') {
            ipcRenderer.send('close-result-window');
          }
        });
      </script>
    </body>
    </html>
  `)}`);

  // 添加错误处理
  resultWindow.webContents.on('did-fail-load', (event, errorCode, errorDescription) => {
    console.error('[ERROR] Result window failed to load:', errorCode, errorDescription);
  });

  resultWindow.webContents.on('crashed', () => {
    console.error('[ERROR] Result window crashed');
  });
  
  registerWindow(resultWindow);
  
  console.log('[RESULT] Result window created, waiting for ready-to-show event');

  return resultWindow;
}

/**
 * HTML转义
 */
function escapeHtml(text) {
  if (!text) return '';
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
    .replace(/\n/g, '<br>');
}

// 存储所有创建的展示窗口
const displayWindows = [];

// 记录窗口以便统一管理
function registerWindow(window) {
  if (window) {
    displayWindows.push(window);
    window.on('closed', () => {
      const index = displayWindows.indexOf(window);
      if (index > -1) {
        displayWindows.splice(index, 1);
      }
    });
  }
}

// 关闭所有展示窗口
function closeAllDisplayWindows() {
  displayWindows.forEach(win => {
    if (win && !win.isDestroyed()) {
      try {
        win.close();
      } catch (e) {
        // 忽略关闭错误
      }
    }
  });
  displayWindows.length = 0;
}

module.exports = {
  showTranslationResultByMode,
  getDisplaySettings,
  closeAllDisplayWindows
};

