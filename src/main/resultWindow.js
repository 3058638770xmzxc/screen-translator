// 翻译结果显示窗口 - 在原页面上显示翻译结果
const { BrowserWindow, screen } = require('electron');

let resultWindow = null;

/**
 * 创建翻译结果显示窗口
 */
function createResultWindow() {
  // 如果已存在，先关闭
  if (resultWindow && !resultWindow.isDestroyed()) {
    resultWindow.close();
  }

  const primaryDisplay = screen.getPrimaryDisplay();
  const { width, height } = primaryDisplay.workAreaSize;

  resultWindow = new BrowserWindow({
    width: 500,
    height: 400,
    minWidth: 400,
    minHeight: 300,
    maxWidth: 800,
    maxHeight: 600,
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
  resultWindow.setPosition(
    Math.floor((width - 500) / 2),
    Math.floor((height - 400) / 2)
  );

  resultWindow.on('closed', () => {
    resultWindow = null;
  });

  return resultWindow;
}

/**
 * 显示翻译结果
 */
function showTranslationResult(translationData) {
  const resultWin = createResultWindow();

  // 加载结果页面HTML
  resultWin.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(`
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>翻译结果</title>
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
        .header-title {
          color: white;
          font-size: 16px;
          font-weight: 600;
        }
        .header-actions {
          display: flex;
          gap: 8px;
          align-items: center;
        }
        .copy-btn, .close-btn {
          width: 28px;
          height: 28px;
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
        .copy-btn:hover, .close-btn:hover {
          background: rgba(255, 255, 255, 0.5);
          transform: scale(1.1);
        }
        .close-btn:hover {
          transform: rotate(90deg) scale(1.1);
        }
        .content {
          flex: 1;
          padding: 20px;
          overflow-y: auto;
          background: white;
        }
        .result-section {
          margin-bottom: 20px;
          position: relative;
        }
        .result-label {
          font-size: 12px;
          color: #999;
          margin-bottom: 8px;
          text-transform: uppercase;
          letter-spacing: 1px;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }
        .copy-section-btn {
          font-size: 11px;
          color: #667eea;
          background: transparent;
          border: 1px solid #667eea;
          border-radius: 4px;
          padding: 2px 8px;
          cursor: pointer;
          transition: all 0.2s;
        }
        .copy-section-btn:hover {
          background: #667eea;
          color: white;
        }
        .original-text, .translated-text {
          padding: 16px;
          border-radius: 8px;
          line-height: 1.8;
          font-size: 15px;
          white-space: pre-wrap;
          word-wrap: break-word;
          cursor: text;
          user-select: text;
          position: relative;
        }
        .original-text {
          background: #f5f5f5;
          border-left: 4px solid #667eea;
          color: #333;
        }
        .translated-text {
          background: #e8f5e9;
          border-left: 4px solid #4caf50;
          color: #2e7d32;
          font-size: 16px;
          font-weight: 500;
        }
        .copy-success {
          position: absolute;
          top: 8px;
          right: 8px;
          background: #4caf50;
          color: white;
          padding: 4px 8px;
          border-radius: 4px;
          font-size: 11px;
          animation: fadeInOut 2s;
        }
        @keyframes fadeInOut {
          0%, 100% { opacity: 0; transform: translateY(-10px); }
          20%, 80% { opacity: 1; transform: translateY(0); }
        }
        .meta-info {
          display: flex;
          gap: 16px;
          margin-top: 16px;
          padding-top: 16px;
          border-top: 1px solid #eee;
          font-size: 12px;
          color: #666;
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
        <div class="header-title">✨ 翻译结果</div>
        <div class="header-actions">
          <button class="copy-btn" id="copyAllBtn" title="复制全部">📋</button>
          <button class="close-btn" id="closeBtn" title="关闭">×</button>
        </div>
      </div>
      <div class="content">
        <div class="result-section">
          <div class="result-label">
            <span>原文</span>
            <button class="copy-section-btn" data-copy="original">复制</button>
          </div>
          <div class="original-text" id="originalText">${escapeHtml(translationData.originalText || '未识别到文字')}</div>
        </div>
        <div class="result-section">
          <div class="result-label">
            <span>翻译</span>
            <button class="copy-section-btn" data-copy="translated">复制</button>
          </div>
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
        const { clipboard } = require('electron');
        
        const originalText = ${JSON.stringify(translationData.originalText || '未识别到文字')};
        const translatedText = ${JSON.stringify(translationData.translatedText || '翻译结果为空')};
        
        // 复制文本到剪贴板
        function copyToClipboard(text, targetElement) {
          if (!text || text.trim() === '') return;
          
          // 使用Electron的clipboard API
          const { clipboard } = require('electron');
          clipboard.writeText(text);
          
          // 显示复制成功提示
          const successTip = document.createElement('div');
          successTip.className = 'copy-success';
          successTip.textContent = '已复制！';
          targetElement.style.position = 'relative';
          targetElement.appendChild(successTip);
          
          setTimeout(() => {
            successTip.remove();
          }, 2000);
        }
        
        // 关闭按钮
        document.getElementById('closeBtn').onclick = () => {
          ipcRenderer.send('close-result-window');
        };
        
        // 复制全部按钮
        document.getElementById('copyAllBtn').onclick = () => {
          const allText = \`原文：\${originalText}\\n\\n译文：\${translatedText}\`;
          copyToClipboard(allText, document.querySelector('.content'));
        };
        
        // 复制原文按钮
        document.querySelector('[data-copy="original"]').onclick = (e) => {
          e.stopPropagation();
          copyToClipboard(originalText, document.getElementById('originalText'));
        };
        
        // 复制译文按钮
        document.querySelector('[data-copy="translated"]').onclick = (e) => {
          e.stopPropagation();
          copyToClipboard(translatedText, document.getElementById('translatedText'));
        };
        
        // ESC键关闭窗口
        document.addEventListener('keydown', (e) => {
          if (e.key === 'Escape') {
            ipcRenderer.send('close-result-window');
          }
        });
        
        // 使窗口可拖拽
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
          ipcRenderer.send('move-result-window', { x: deltaX, y: deltaY });
        });
        
        document.addEventListener('mouseup', () => {
          isDragging = false;
        });
        
        // 自动调整窗口大小（根据内容）
        setTimeout(() => {
          const content = document.querySelector('.content');
          const contentHeight = content.scrollHeight;
          const minHeight = 300;
          const maxHeight = 600;
          const newHeight = Math.min(Math.max(contentHeight + 100, minHeight), maxHeight);
          
          // 通过IPC调整窗口大小
          ipcRenderer.send('resize-result-window', { height: newHeight });
        }, 100);
      </script>
    </body>
    </html>
  `)}`);

  resultWin.show();
  resultWin.focus();
}

/**
 * 关闭结果显示窗口
 */
function closeResultWindow() {
  if (resultWindow && !resultWindow.isDestroyed()) {
    resultWindow.close();
    resultWindow = null;
  }
}

/**
 * HTML转义（Node.js环境）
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

module.exports = {
  showTranslationResult,
  closeResultWindow,
  getResultWindow: () => resultWindow
};

