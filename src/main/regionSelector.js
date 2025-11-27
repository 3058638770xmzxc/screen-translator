// 屏幕区域选择器
const { BrowserWindow, screen } = require('electron');

let selectorWindow = null;
let selectionData = null;
let isSelecting = false;

/**
 * 创建区域选择窗口
 */
function createRegionSelector() {
  if (selectorWindow && !selectorWindow.isDestroyed()) {
    selectorWindow.focus();
    return selectorWindow;
  }

  const displays = screen.getAllDisplays();
  const primaryDisplay = screen.getPrimaryDisplay();
  
  // 获取所有显示器的边界
  let minX = 0, minY = 0, maxX = 0, maxY = 0;
  displays.forEach(display => {
    const bounds = display.bounds;
    minX = Math.min(minX, bounds.x);
    minY = Math.min(minY, bounds.y);
    maxX = Math.max(maxX, bounds.x + bounds.width);
    maxY = Math.max(maxY, bounds.y + bounds.height);
  });

  selectorWindow = new BrowserWindow({
    x: minX,
    y: minY,
    width: maxX - minX,
    height: maxY - minY,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    movable: false,
    focusable: true,
    show: false, // 先不显示，等加载完成后再显示
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      webSecurity: false,
      enableRemoteModule: true
    }
  });

  // 加载选择器HTML
  selectorWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(`
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        html, body {
          width: 100vw;
          height: 100vh;
          overflow: hidden;
          cursor: crosshair;
          background: transparent;
          user-select: none;
        }
        /* 半透明覆盖层 - 覆盖整个屏幕 */
        .overlay-background {
          position: fixed;
          top: 0;
          left: 0;
          width: 100vw;
          height: 100vh;
          background: rgba(0, 0, 0, 0.3);
          z-index: 1;
          pointer-events: auto;
          cursor: crosshair;
        }
        .selection-box {
          position: absolute;
          border: 2px solid #667eea;
          background: rgba(102, 126, 234, 0.1);
          pointer-events: none;
          z-index: 10;
          box-shadow: 0 0 0 9999px rgba(0, 0, 0, 0.3);
        }
        .selection-info {
          position: absolute;
          background: rgba(102, 126, 234, 0.9);
          color: white;
          padding: 8px 12px;
          border-radius: 4px;
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Microsoft YaHei', sans-serif;
          font-size: 12px;
          pointer-events: none;
          white-space: nowrap;
          z-index: 1000;
        }
        .hint {
          position: fixed;
          top: 20px;
          left: 50%;
          transform: translateX(-50%);
          background: rgba(0, 0, 0, 0.8);
          color: white;
          padding: 12px 24px;
          border-radius: 8px;
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Microsoft YaHei', sans-serif;
          font-size: 14px;
          z-index: 1001;
          pointer-events: none;
        }
        .confirm-button {
          position: absolute;
          background: #4caf50;
          color: white;
          border: none;
          padding: 10px 20px;
          border-radius: 6px;
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Microsoft YaHei', sans-serif;
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
          z-index: 1002;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
          pointer-events: auto;
          transition: all 0.2s;
        }
        .confirm-button:hover {
          background: #45a049;
          transform: scale(1.05);
        }
        .confirm-button:active {
          transform: scale(0.95);
        }
      </style>
    </head>
    <body>
      <!-- 半透明覆盖层 - 确保整个屏幕都可以点击 -->
      <div class="overlay-background" id="overlayBackground"></div>
      <div class="hint">拖拽选择要翻译的区域 | ESC 取消</div>
      <div class="selection-box" id="selectionBox" style="display: none;"></div>
      <div class="selection-info" id="selectionInfo" style="display: none;"></div>
      <button class="confirm-button" id="confirmButton" style="display: none;">✓ 完成</button>
      <script>
        const { ipcRenderer } = require('electron');
        const overlayBackground = document.getElementById('overlayBackground');
        const selectionBox = document.getElementById('selectionBox');
        const selectionInfo = document.getElementById('selectionInfo');
        const confirmButton = document.getElementById('confirmButton');
        let isSelecting = false;
        let startX = 0, startY = 0;
        let currentX = 0, currentY = 0;
        let selectedRegion = null;

        function sendSelection() {
          if (!selectedRegion) {
            console.warn('[REGION] No region selected');
            return;
          }
          
          console.log('[REGION] Preparing to send selected region (window coords):', JSON.stringify(selectedRegion));
          
          // 通过 IPC 获取窗口位置，因为 remote 模块已被废弃
          // 主进程会在收到 region-selected 消息时自动计算屏幕绝对坐标
          // 这里先发送窗口内坐标，主进程会负责转换
          const windowInfo = {
            windowCoords: selectedRegion, // 窗口内坐标
            timestamp: Date.now()
          };
          
          console.log('[REGION] Sending region selection info:', JSON.stringify(windowInfo));
          
          // 发送给主进程，让主进程计算屏幕绝对坐标
          ipcRenderer.send('region-selected', windowInfo);
        }

        // 鼠标按下 - 整个覆盖层都可以响应
        overlayBackground.addEventListener('mousedown', (e) => {
          // 如果点击的是确认按钮，不处理选择逻辑
          if (e.target === confirmButton || confirmButton.contains(e.target)) {
            return;
          }
          
          isSelecting = true;
          startX = e.clientX;
          startY = e.clientY;
          currentX = e.clientX;
          currentY = e.clientY;
          selectedRegion = null;
          selectionBox.style.display = 'block';
          selectionInfo.style.display = 'block';
          confirmButton.style.display = 'none';
          updateSelection();
          e.preventDefault();
          e.stopPropagation();
        }, true);
        
        // 也在body上添加监听器，确保任何地方都能响应
        document.body.addEventListener('mousedown', (e) => {
          // 如果点击的是确认按钮，不处理选择逻辑
          if (e.target === confirmButton || confirmButton.contains(e.target)) {
            return;
          }
          
          isSelecting = true;
          startX = e.clientX;
          startY = e.clientY;
          currentX = e.clientX;
          currentY = e.clientY;
          selectedRegion = null;
          selectionBox.style.display = 'block';
          selectionInfo.style.display = 'block';
          confirmButton.style.display = 'none';
          updateSelection();
          e.preventDefault();
          e.stopPropagation();
        }, true);

        // 鼠标移动
        document.addEventListener('mousemove', (e) => {
          if (!isSelecting) return;
          currentX = e.clientX;
          currentY = e.clientY;
          updateSelection();
          e.preventDefault();
        }, true);

        // 鼠标释放 - 在整个文档上监听
        document.addEventListener('mouseup', (e) => {
          // 如果点击的是确认按钮，不处理选择完成逻辑
          if (e.target === confirmButton || confirmButton.contains(e.target)) {
            if (isSelecting) {
              isSelecting = false;
            }
            return;
          }
          
          if (!isSelecting) return;
          isSelecting = false;
          
          const left = Math.min(startX, currentX);
          const top = Math.min(startY, currentY);
          const width = Math.abs(currentX - startX);
          const height = Math.abs(currentY - startY);
          
          // 如果选择区域太小，忽略
          if (width < 10 || height < 10) {
            selectionBox.style.display = 'none';
            selectionInfo.style.display = 'none';
            confirmButton.style.display = 'none';
            selectedRegion = null;
            return;
          }
          
          // 保存选择区域
          selectedRegion = { x: left, y: top, width: width, height: height };
          
          // 显示确认按钮
          confirmButton.style.display = 'block';
          confirmButton.style.left = (left + width - 80) + 'px';
          confirmButton.style.top = (top + height + 10) + 'px';
          
          e.preventDefault();
        }, true);

        // 双击确认选择
        window.addEventListener('dblclick', (e) => {
          if (selectedRegion && !isSelecting) {
            sendSelection();
          }
        });

        // 确认按钮点击 - 使用捕获阶段，确保在body事件之前处理
        confirmButton.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          console.log('[REGION] Confirm button clicked');
          sendSelection();
          // 不要关闭窗口，让主进程处理
          return false;
        }, true);
        
        // 确认按钮鼠标按下事件
        confirmButton.addEventListener('mousedown', (e) => {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          console.log('[REGION] Confirm button pressed');
          return false;
        }, true);

        // ESC键取消 - 使用window确保能捕获键盘事件
        window.addEventListener('keydown', (e) => {
          console.log('[REGION] Key pressed:', e.key);
          if (e.key === 'Escape' || e.keyCode === 27) {
            console.log('[REGION] ESC key pressed, cancelling selection');
            ipcRenderer.send('region-select-cancel');
            e.preventDefault();
            e.stopPropagation();
          }
        }, true);

        function updateSelection() {
          const left = Math.min(startX, currentX);
          const top = Math.min(startY, currentY);
          const width = Math.abs(currentX - startX);
          const height = Math.abs(currentY - startY);
          
          selectionBox.style.left = left + 'px';
          selectionBox.style.top = top + 'px';
          selectionBox.style.width = width + 'px';
          selectionBox.style.height = height + 'px';
          
          selectionInfo.style.left = (left + width / 2) + 'px';
          selectionInfo.style.top = (top - 30) + 'px';
          selectionInfo.style.transform = 'translateX(-50%)';
          selectionInfo.textContent = \`\${width} × \${height} 像素\`;
        }
      </script>
    </body>
    </html>
  `)}`);

  // 确保窗口可以接收鼠标事件和键盘事件
  selectorWindow.setIgnoreMouseEvents(false);
  selectorWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  
  // 等待窗口加载完成后再显示
  selectorWindow.webContents.once('did-finish-load', () => {
    if (selectorWindow && !selectorWindow.isDestroyed()) {
      selectorWindow.show();
      selectorWindow.focus();
      // 确保窗口可以获得焦点以接收键盘事件
      selectorWindow.setFocusable(true);
      selectorWindow.setIgnoreMouseEvents(false);
    }
  });
  
  // 确保窗口始终可以获得焦点
  selectorWindow.on('blur', () => {
    if (selectorWindow && !selectorWindow.isDestroyed()) {
      selectorWindow.focus();
    }
  });

  selectorWindow.on('closed', () => {
    selectorWindow = null;
    isSelecting = false;
    selectionData = null;
  });

  return selectorWindow;
}

// 标记是否可以关闭窗口
let canCloseWindow = false;

/**
 * 显示区域选择器
 */
function showRegionSelector() {
  // 如果窗口已经存在且未关闭，先关闭它再重新创建
  if (selectorWindow && !selectorWindow.isDestroyed()) {
    canCloseWindow = true;
    selectorWindow.close();
    selectorWindow = null;
  }
  
  // 重置状态
  isSelecting = false;
  selectionData = null;
  canCloseWindow = false;
  
  // 创建新的选择器窗口
  const selector = createRegionSelector();
  
  // 如果窗口已经加载完成，直接显示
  if (selector.webContents.isLoading()) {
    selector.webContents.once('did-finish-load', () => {
      if (selector && !selector.isDestroyed()) {
        selector.show();
        selector.focus();
        selector.setIgnoreMouseEvents(false, { forward: false });
      }
    });
  } else {
    selector.show();
    selector.focus();
    selector.setIgnoreMouseEvents(false, { forward: false });
  }
}

/**
 * 隐藏区域选择器
 */
function hideRegionSelector() {
  canCloseWindow = true;
  if (selectorWindow && !selectorWindow.isDestroyed()) {
    selectorWindow.close();
  }
  selectorWindow = null;
  isSelecting = false;
  selectionData = null;
  canCloseWindow = false;
}

/**
 * 获取选择的数据
 */
function getSelectionData() {
  return selectionData;
}

module.exports = {
  showRegionSelector,
  hideRegionSelector,
  getSelectionData,
  getSelectorWindow: () => selectorWindow
};

