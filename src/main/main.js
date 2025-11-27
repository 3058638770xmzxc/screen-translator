const { app, BrowserWindow, ipcMain, systemPreferences, globalShortcut, Tray, Menu, nativeImage, desktopCapturer, screen } = require('electron');
const path = require('path');
const Store = require('electron-store');
const fs = require('fs');
const http = require('http');
const { showOverlayWindow, hideOverlayWindow, destroyOverlayWindow, getOverlayWindow } = require('./overlayWindow');
const { showTranslationResult, closeResultWindow, getResultWindow } = require('./resultWindow');
const { showRegionSelector, hideRegionSelector, getSelectionData, getSelectorWindow } = require('./regionSelector');
const { showTranslationResultByMode } = require('./displayManager');
const { captureScreenRegion } = require('./screenCaptureHelper');
const { showMiniControlPanel, hideMiniControlPanel, toggleMiniControlPanel, destroyMiniControlPanel, getMiniControlPanel } = require('./miniControlPanel');
const { showHistoryWindow, closeHistoryWindow, destroyHistoryWindow, getHistoryWindow } = require('./historyWindow');
const { showSettingsWindow, destroySettingsWindow } = require('./settingsWindow');

// 配置存储
const store = new Store();

// 保持对窗口对象的全局引用
let mainWindow = null; // 隐藏的后台窗口，用于处理翻译逻辑
let tray = null;

// 创建隐藏的后台窗口（用于处理翻译逻辑，不显示给用户）
function createBackgroundWindow() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    return mainWindow;
  }

  mainWindow = new BrowserWindow({
    width: 400,
    height: 300,
    show: false, // 始终隐藏
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
      webSecurity: false
    },
    skipTaskbar: true // 不在任务栏显示
  });

  // 加载后台处理页面
  // 优先使用打包后的React应用，如果不存在则使用简单HTML
  const buildPath = path.join(__dirname, '../../build/index.html');
  const backgroundHtmlPath = path.join(__dirname, 'background.html');
  
  // 检查是否存在打包后的文件
  if (fs.existsSync(buildPath)) {
    // 使用打包后的React应用
    mainWindow.loadFile(buildPath).catch(err => {
      console.log('加载打包文件失败，使用后台HTML页面:', err.message);
      mainWindow.loadFile(backgroundHtmlPath);
    });
  } else {
    // 开发模式：尝试连接React开发服务器，快速失败
    const isDev = process.env.NODE_ENV === 'development' || 
                  !process.env.NODE_ENV || 
                  process.env.ELECTRON_IS_DEV === '1';
    
    if (isDev) {
      // 快速尝试连接，如果失败立即使用备用方案
      const testUrl = 'http://localhost:3000';
      const http = require('http');
      
      // 快速检查服务器是否可用（不阻塞）
      const req = http.get(testUrl, { timeout: 500 }, (res) => {
        // 服务器可用，加载React应用
        mainWindow.loadURL(testUrl).catch(() => {
          mainWindow.loadFile(backgroundHtmlPath);
        });
      });
      
      req.on('error', () => {
        // 服务器不可用，使用备用HTML
        console.log('React开发服务器未运行，使用后台HTML页面');
        mainWindow.loadFile(backgroundHtmlPath);
      });
      
      req.on('timeout', () => {
        req.destroy();
        console.log('连接React开发服务器超时，使用后台HTML页面');
        mainWindow.loadFile(backgroundHtmlPath);
      });
      
      req.setTimeout(500); // 500ms超时
    } else {
      // 生产模式但没有打包文件，使用简单HTML
      mainWindow.loadFile(backgroundHtmlPath);
    }
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // 窗口始终隐藏
  mainWindow.hide();
  
  return mainWindow;
}

// 创建托盘图标
function createTrayIcon() {
  const size = 16;
  const canvas = Buffer.alloc(size * size * 4);
  for (let i = 0; i < canvas.length; i += 4) {
    canvas[i] = 102;
    canvas[i + 1] = 126;
    canvas[i + 2] = 234;
    canvas[i + 3] = 255;
  }
  return nativeImage.createFromBuffer(canvas, { width: size, height: size });
}

function createTray() {
  let trayIcon = null;
  try {
    // 获取图标路径（支持开发和生产环境）
    // 在开发模式下，__dirname指向src/main，需要向上两级到项目根目录
    // 在生产模式下，可能需要不同的路径
    const appPath = app.getAppPath();
    let iconPath = path.join(appPath, 'assets', 'tray-icon.png');
    
    // 如果不存在，尝试其他可能的路径
    if (!fs.existsSync(iconPath)) {
      iconPath = path.join(__dirname, '../../assets/tray-icon.png');
    }
    if (!fs.existsSync(iconPath)) {
      iconPath = path.join(appPath, 'assets', 'icon.png');
    }
    if (!fs.existsSync(iconPath)) {
      iconPath = path.join(__dirname, '../../assets/icon.png');
    }
    
    if (fs.existsSync(iconPath)) {
      try {
        console.log('[TRAY] Attempting to load icon from:', iconPath);
        trayIcon = nativeImage.createFromPath(iconPath);
        
        // 检查图标是否有效
        if (!trayIcon || trayIcon.isEmpty()) {
          throw new Error('图标文件为空或无效');
        }
        
        // 调整图标大小以适应系统托盘（通常16x16或22x22）
        // Windows和Linux通常使用16x16，macOS使用22x22
        const size = process.platform === 'darwin' ? 22 : 16;
        const resizedIcon = trayIcon.resize({ width: size, height: size });
        
        // 检查调整后的图标是否有效
        if (resizedIcon && !resizedIcon.isEmpty()) {
          trayIcon = resizedIcon;
          console.log('[TRAY] Icon loaded successfully from:', iconPath);
        } else {
          throw new Error('图标调整大小后无效');
        }
      } catch (e) {
        console.warn('[TRAY] Failed to load icon file, using default:', e.message);
        console.warn('[TRAY] Error details:', e);
        trayIcon = createTrayIcon();
      }
    } else {
      console.warn('[TRAY] Icon file not found at any path, using default icon');
      console.warn('[TRAY] Tried paths:', [
        path.join(appPath, 'assets', 'tray-icon.png'),
        path.join(__dirname, '../../assets/tray-icon.png'),
        path.join(appPath, 'assets', 'icon.png'),
        path.join(__dirname, '../../assets/icon.png')
      ]);
      trayIcon = createTrayIcon();
    }
    
    tray = new Tray(trayIcon);
    console.log('[TRAY] Tray icon created successfully');
  } catch (e) {
    console.error('[ERROR] Failed to create tray:', e.message);
    try { 
      trayIcon = createTrayIcon(); 
      tray = new Tray(trayIcon);
      console.log('[TRAY] Using fallback default icon');
    } catch (e2) { 
      console.error('[ERROR] Cannot create tray:', e2.message); 
      return; 
    }
  }

  const contextMenu = Menu.buildFromTemplate([
    {
      label: '显示控制面板',
      click: () => {
        showMiniControlPanel();
      }
    },
    {
      type: 'separator'
    },
    {
      label: '配置翻译API',
      click: () => {
        showSettingsWindow();
      }
    },
    {
      type: 'separator'
    },
    {
      label: '退出',
      click: () => {
        app.quit();
      }
    }
  ]);

  tray.setContextMenu(contextMenu);
  tray.setToolTip('屏幕翻译工具');

  // 点击托盘图标显示/隐藏主控制弹窗
  tray.on('click', () => {
    toggleMiniControlPanel();
  });
}

// 注册全局快捷键
function registerGlobalShortcuts() {
  // Ctrl+Shift+T: 显示区域选择器（触发翻译）
  globalShortcut.register('CommandOrControl+Shift+T', () => {
    console.log('[SHORTCUT] Ctrl+Shift+T pressed - Show region selector');
    showRegionSelector();
  });

  // Ctrl+Shift+P: 显示/隐藏主控制弹窗
  globalShortcut.register('CommandOrControl+Shift+P', () => {
    console.log('[SHORTCUT] Ctrl+Shift+P pressed - Toggle control panel');
    toggleMiniControlPanel();
  });

  // Ctrl+Shift+H: 显示历史记录（将在历史记录弹窗创建后实现）
  // globalShortcut.register('CommandOrControl+Shift+H', () => {
  //   console.log('快捷键 Ctrl+Shift+H 触发');
  //   // 将在后续步骤中实现
  // });
}

// 当Electron完成初始化并准备创建浏览器窗口时调用
app.whenReady().then(() => {
  console.log('[INFO] Electron app ready');
  
  // 创建隐藏的后台窗口（用于处理翻译逻辑）
  createBackgroundWindow();
  
  // 创建托盘
  createTray();
  console.log('[INFO] System tray created');
  
  // 注册全局快捷键
  registerGlobalShortcuts();
  console.log('[INFO] Global shortcuts registered');
  
  // 延迟显示主控制弹窗，确保所有初始化完成
  setTimeout(() => {
    console.log('[INFO] Showing mini control panel...');
    showMiniControlPanel();
  }, 500);

  app.on('activate', () => {
    // macOS 激活时显示主控制弹窗
    if (BrowserWindow.getAllWindows().length === 0) {
      createBackgroundWindow();
      showMiniControlPanel();
    } else {
      showMiniControlPanel();
    }
  });
});

// 当所有窗口关闭时退出（除了 macOS）
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// 在应用退出前注销所有快捷键
app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  destroyOverlayWindow();
  destroyMiniControlPanel();
  destroyHistoryWindow();
  destroySettingsWindow();
});

// IPC 通信处理
ipcMain.handle('get-store', (event, key) => {
  return store.get(key);
});

ipcMain.handle('set-store', (event, key, value) => {
  store.set(key, value);
  return true;
});

ipcMain.handle('delete-store', (event, key) => {
  store.delete(key);
  return true;
});

// 获取应用版本
ipcMain.handle('get-app-version', () => {
  return app.getVersion();
});

// 获取平台信息
ipcMain.handle('get-platform', () => {
  return process.platform;
});

// 触发翻译（后台翻译，不显示主窗口）
// 注意：这个处理器已经废弃，现在只在 region-selected 中直接发送
// 保留此处理器以避免错误，但不执行任何操作
ipcMain.on('trigger-translate-background', (event, options = {}) => {
  console.log('[WARN] trigger-translate-background received (deprecated handler)');
  console.log('[WARN] This should not be called directly. Translation is triggered from region-selected.');
  // 不再转发，因为 region-selected 已经直接发送了
});

// 显示悬浮窗
ipcMain.on('show-overlay', () => {
  showOverlayWindow();
});

// 隐藏悬浮窗
ipcMain.on('hide-overlay', () => {
  hideOverlayWindow();
});

// 关闭悬浮窗
ipcMain.on('close-overlay', () => {
  hideOverlayWindow();
});

// 触发翻译（通过悬浮窗按钮）
ipcMain.on('trigger-overlay-translate', () => {
  console.log('[TRANSLATE] Trigger from overlay window');
  showRegionSelector();
});

// 触发翻译（通过主控制弹窗按钮）
ipcMain.on('trigger-translate', () => {
  console.log('[TRANSLATE] Trigger from control panel');
  showRegionSelector();
});

// 触发翻译结果显示（已废弃，现在只通过token机制显示）
// 保留此处理器以避免错误，但不执行任何操作
ipcMain.on('translation-result', (event, result) => {
  console.log('[INFO] Translation result received (deprecated interface, ignored):', result);
  // No longer display results directly, only through translation-complete-token
});

// 显示翻译结果悬浮窗（已废弃，现在只通过token机制显示）
// 保留此处理器以避免错误，但不执行任何操作
ipcMain.on('show-translation-result', (event, translationData) => {
  // Ignore "translation in progress" errors, don't show window
  if (translationData && translationData.error && translationData.error.includes('Translation in progress')) {
    console.log('[INFO] Translation in progress, ignoring display request');
    return;
  }
  
  console.log('[INFO] Show translation result request received (deprecated interface, ignored, only through token):', translationData);
  // 不再直接显示结果，只通过 translation-complete-token 显示
  // 只有当翻译完成且通过token验证后才会显示结果
});

// 关闭结果窗口 - 关闭所有类型的展示窗口
ipcMain.on('close-result-window', (event) => {
  // 关闭旧的结果窗口（如果有）
  closeResultWindow();
  // 关闭展示管理器创建的所有窗口
  const { closeAllDisplayWindows } = require('./displayManager');
  closeAllDisplayWindows();
});

// 移动结果窗口
ipcMain.on('move-result-window', (event, delta) => {
  const resultWin = getResultWindow();
  if (resultWin && !resultWin.isDestroyed()) {
    const pos = resultWin.getPosition();
    resultWin.setPosition(pos[0] + (delta.x || 0), pos[1] + (delta.y || 0));
  }
});

// 调整结果窗口大小
ipcMain.on('resize-result-window', (event, { height }) => {
  const resultWin = getResultWindow();
  if (resultWin && !resultWin.isDestroyed()) {
    const [width] = resultWin.getSize();
    resultWin.setSize(width, height);
  }
});

// 翻译状态管理（使用token机制）
const translationTokens = new Map(); // token -> { region, startTime }

// 区域选择相关IPC
ipcMain.on('region-selected', async (event, regionInfo) => {
  try {
    console.log('[REGION] Region selected');
    console.log('[REGION] Region info:', JSON.stringify(regionInfo));
    
    // 获取选择器窗口位置
    const selectorWindow = getSelectorWindow();
    if (!selectorWindow || selectorWindow.isDestroyed()) {
      console.error('[ERROR] Selector window not found');
      hideRegionSelector();
      return;
    }
    
    // 获取窗口内坐标
    const windowCoords = regionInfo.windowCoords || regionInfo;
    
    // 获取窗口在屏幕上的位置
    const winPos = selectorWindow.getPosition();
    console.log('[REGION] Selector window position:', winPos);
    console.log('[REGION] Window coords:', JSON.stringify(windowCoords));
    
    // 计算屏幕绝对坐标
    const screenRegion = {
      x: winPos[0] + windowCoords.x,
      y: winPos[1] + windowCoords.y,
      width: windowCoords.width,
      height: windowCoords.height
    };
    
    console.log('[REGION] Screen absolute coords:', JSON.stringify(screenRegion));
    
    // 验证坐标是否有效
    const displays = screen.getAllDisplays();
    let isValid = false;
    for (const display of displays) {
      const bounds = display.bounds;
      if (screenRegion.x >= bounds.x && 
          screenRegion.y >= bounds.y && 
          screenRegion.x < bounds.x + bounds.width && 
          screenRegion.y < bounds.y + bounds.height) {
        isValid = true;
        console.log('[REGION] Region in display:', { id: display.id, bounds: display.bounds });
        break;
      }
    }
    
    if (!isValid) {
      console.warn('[WARN] Region may be outside all displays, but continuing...');
    }
    
    // 立即捕获屏幕（在选择器关闭之前），避免窗口切换影响
    console.log('[CAPTURE] Starting screen capture...');
    
    // 确保选择器窗口隐藏，避免影响捕获
    if (selectorWindow && !selectorWindow.isDestroyed()) {
      selectorWindow.hide();
    }
    
    // 等待一小段时间，确保窗口已隐藏
    await new Promise(resolve => setTimeout(resolve, 100));
    
    const imageDataUrl = await captureScreenRegion(screenRegion);
    console.log('[CAPTURE] Screen capture completed, data length:', imageDataUrl ? imageDataUrl.length : 0);
    
    // 验证图片数据
    if (!imageDataUrl || imageDataUrl.length < 100) {
      console.error('[ERROR] Invalid image data');
      hideRegionSelector();
      return;
    }
    
    // 生成token
    const translationToken = `t_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    // 保存token和捕获的图片数据
    translationTokens.set(translationToken, {
      region: screenRegion,
      imageDataUrl,
      startTime: Date.now()
    });
    
    // 关闭选择器
    hideRegionSelector();
    
    // 确保后台窗口存在（始终隐藏）
    if (!mainWindow || mainWindow.isDestroyed()) {
      createBackgroundWindow();
    }
    
    // 发送翻译请求（只传递图片数据，不传递坐标，避免窗口切换导致坐标变化）
    if (mainWindow && !mainWindow.isDestroyed()) {
      // 验证imageDataUrl
      console.log('[IPC] Preparing to send image data to renderer');
      console.log('[IPC] imageDataUrl length:', imageDataUrl ? imageDataUrl.length : 0);
      console.log('[IPC] imageDataUrl prefix:', imageDataUrl ? imageDataUrl.substring(0, 50) : 'N/A');
      
      if (!imageDataUrl || imageDataUrl.length < 100) {
        console.error('[ERROR] Invalid imageDataUrl');
        hideRegionSelector();
        return;
      }
      
      const dataToSend = {
        token: translationToken,
        imageDataUrl  // 只传递已捕获的图片数据，不传递坐标
      };
      
      console.log('[IPC] Preparing to send data to renderer:');
      console.log('[IPC] - token:', translationToken);
      console.log('[IPC] - imageDataUrl length:', dataToSend.imageDataUrl ? dataToSend.imageDataUrl.length : 0);
      console.log('[IPC] - imageDataUrl prefix:', dataToSend.imageDataUrl ? dataToSend.imageDataUrl.substring(0, 50) : 'N/A');
      console.log('[IPC] - mainWindow exists:', !!(mainWindow && !mainWindow.isDestroyed()));
      console.log('[IPC] - mainWindow.webContents exists:', !!(mainWindow && mainWindow.webContents));
      
      mainWindow.webContents.send('trigger-translate-background', dataToSend);
      
      console.log('[IPC] Image data sent to renderer process');
    }
  } catch (error) {
    console.error('[ERROR] Screen capture failed:', error.message);
    console.error('[ERROR] Stack:', error.stack);
    hideRegionSelector();
  }
});

ipcMain.on('region-select-cancel', (event) => {
  console.log('[REGION] Region selection cancelled');
  // 用户取消了区域选择
  hideRegionSelector();
});

ipcMain.on('move-overlay', (event, { x, y }) => {
  const overlay = getOverlayWindow();
  if (overlay) {
    overlay.setPosition(x, y);
  }
});

// 主控制弹窗相关IPC
ipcMain.on('hide-mini-panel', () => {
  hideMiniControlPanel();
});

ipcMain.on('show-mini-panel', () => {
  showMiniControlPanel();
});

ipcMain.on('move-mini-panel', (event, { x, y }) => {
  const panel = getMiniControlPanel();
  if (panel && !panel.isDestroyed()) {
    const pos = panel.getPosition();
    panel.setPosition(pos[0] + (x || 0), pos[1] + (y || 0));
  }
});

// 显示历史记录
ipcMain.on('show-history', () => {
  console.log('[HISTORY] Show history window requested');
  showHistoryWindow();
});

// 关闭历史记录窗口
ipcMain.on('close-history-window', () => {
  closeHistoryWindow();
});

// 移动历史记录窗口
ipcMain.on('move-history-window', (event, { x, y }) => {
  const win = getHistoryWindow();
  if (win && !win.isDestroyed()) {
    const pos = win.getPosition();
    win.setPosition(pos[0] + (x || 0), pos[1] + (y || 0));
  }
});

// 显示历史记录详情（点击历史记录项时）
ipcMain.on('show-history-detail', (event, record) => {
  console.log('[HISTORY] Show history detail:', JSON.stringify(record));
  // 使用结果窗口显示详情
  const resultData = {
    originalText: record.originalText || 'No text detected',
    translatedText: record.translatedText || 'Translation result is empty',
    detectedLanguage: record.detectedLanguage || 'Unknown',
    confidence: 0
  };
  showTranslationResultByMode(resultData);
});

// 保存调试图片
ipcMain.handle('save-debug-image', async (event, dataUrl, filename) => {
  try {
    const fs = require('fs');
    const path = require('path');
    const debugDir = path.join(__dirname, '../../debug-images');
    
    if (!fs.existsSync(debugDir)) {
      fs.mkdirSync(debugDir, { recursive: true });
    }
    
    // 将base64转换为Buffer
    const base64Data = dataUrl.replace(/^data:image\/png;base64,/, '');
    const buffer = Buffer.from(base64Data, 'base64');
    const filePath = path.join(debugDir, filename);
    
    fs.writeFileSync(filePath, buffer);
    console.log(`[DEBUG] Saved debug image: ${filePath}`);
    return filePath;
  } catch (error) {
    console.error('[ERROR] Failed to save debug image:', error.message);
    return null;
  }
});

// 保存调试日志
ipcMain.handle('save-debug-log', async (event, logData) => {
  try {
    const fs = require('fs');
    const path = require('path');
    const debugDir = path.join(__dirname, '../../debug-images');
    
    if (!fs.existsSync(debugDir)) {
      fs.mkdirSync(debugDir, { recursive: true });
    }
    
    const timestamp = Date.now();
    const logPath = path.join(debugDir, `ocr_log_${timestamp}.json`);
    
    fs.writeFileSync(logPath, JSON.stringify(logData, null, 2), 'utf8');
    console.log(`[DEBUG] Saved OCR log: ${logPath}`);
    return logPath;
  } catch (error) {
    console.error('[ERROR] Failed to save log:', error.message);
    return null;
  }
});

// 屏幕捕获（简化版 - 复用辅助函数）
ipcMain.handle('capture-screen', async (event, region = null) => {
  try {
    if (region && region.x !== undefined && region.y !== undefined && region.width && region.height) {
      // 使用辅助函数捕获区域
      return await captureScreenRegion(region);
    } else {
      // 捕获整个主显示器
      const primaryDisplay = screen.getPrimaryDisplay();
      const sources = await desktopCapturer.getSources({
        types: ['screen'],
        thumbnailSize: primaryDisplay.size
      });
      
      if (sources.length === 0) {
        throw new Error('Failed to get screen source');
      }
      
      return sources[0].thumbnail.toDataURL();
    }
  } catch (error) {
    console.error('[ERROR] Screen capture failed:', error.message);
    throw error;
  }
});

// 翻译状态管理（使用token机制）
ipcMain.on('translation-started', (event, { token }) => {
  console.log(`[TRANSLATE] Translation started, token: ${token}`);
  translationTokens.set(token, { status: 'started', result: null });
});

ipcMain.on('translation-complete-token', (event, { token, result }) => {
  console.log(`[TRANSLATE] Translation complete token received, token: ${token}`);
  
  // 保存日志到文件（避免乱码）
  try {
    const fs = require('fs');
    const path = require('path');
    const debugDir = path.join(__dirname, '../../debug-images');
    if (!fs.existsSync(debugDir)) {
      fs.mkdirSync(debugDir, { recursive: true });
    }
    const logPath = path.join(debugDir, `translation_result_${Date.now()}.json`);
    fs.writeFileSync(logPath, JSON.stringify({
      timestamp: new Date().toISOString(),
      token: token,
      hasResult: !!result,
      result: result
    }, null, 2), 'utf8');
    console.log(`[DEBUG] Saved translation result log: ${logPath}`);
  } catch (e) {
    console.error('[ERROR] Failed to save log:', e.message);
  }
  
  // 检查结果是否有效
  if (!result) {
    console.warn('[WARN] Translation result is empty, not showing window');
    return;
  }
  
  // 处理错误情况
  if (result.error) {
    console.log('[INFO] Translation failed:', result.error);
    
    // 对于OCR错误，显示错误窗口
    if (result.error.includes('OCR') || result.error.includes('识别') || result.error.includes('未检测到文字')) {
      try {
        closeResultWindow();
        const errorData = {
          originalText: 'OCR识别失败',
          translatedText: result.error || '识别过程中发生错误，请重试',
          detectedLanguage: 'error',
          confidence: 0,
          error: result.error
        };
        showTranslationResultByMode(errorData);
        console.log('[ERROR] Error window displayed for OCR failure');
      } catch (e) {
        console.error('[ERROR] Failed to show error window:', e.message);
      }
    } else if (result.error.includes('Translation in progress') || result.error.includes('翻译正在进行中')) {
      // 对于"翻译正在进行中"，不显示窗口
      console.log('[INFO] Translation in progress, not showing window');
    } else {
      // 其他错误，显示错误窗口
      try {
        closeResultWindow();
        const errorData = {
          originalText: '翻译失败',
          translatedText: result.error || '翻译过程中发生错误',
          detectedLanguage: 'error',
          confidence: 0,
          error: result.error
        };
        showTranslationResultByMode(errorData);
        console.log('[ERROR] Error window displayed');
      } catch (e) {
        console.error('[ERROR] Failed to show error window:', e.message);
      }
    }
    
    // 清理token（如果存在）
    if (translationTokens.has(token)) {
      translationTokens.delete(token);
    }
    return;
  }
  
  // 检查是否有有效的翻译文本（必须是成功的结果）
  if (!result.translatedText || result.translatedText.trim() === '' || 
      result.translatedText === 'Translation result is empty' ||
      result.translatedText.includes('Translation in progress') ||
      result.translatedText === 'Translation failed') {
    console.log('[WARN] Translation result is invalid or empty, not showing window');
    console.log('[DEBUG] Result object:', JSON.stringify(result, null, 2));
    // 清理token（如果存在）
    if (translationTokens.has(token)) {
      translationTokens.delete(token);
    }
    return;
  }
  
  // 验证token（可选，如果不存在可能是旧的token，仍然可以显示结果）
  if (translationTokens.has(token)) {
    translationTokens.delete(token);
  }
  
  // 只有真正成功的结果才显示窗口
  try {
    // 先关闭旧的结果窗口（如果有）
    closeResultWindow();
    
    // 确保翻译数据格式正确
    const resultData = {
      originalText: result.originalText || 'No text detected',
      translatedText: result.translatedText,
      detectedLanguage: result.detectedLanguage || 'Unknown',
      confidence: result.confidence || 0,
      error: null // 成功的结果不应该有error
    };
    
    console.log('[TRANSLATE] Translation successful, preparing to show result window');
    console.log('[TRANSLATE] Result data:', {
      originalTextLength: resultData.originalText.length,
      translatedTextLength: resultData.translatedText.length,
      detectedLanguage: resultData.detectedLanguage
    });
    
    // 使用展示管理器，根据用户设置的展示模式显示
    showTranslationResultByMode(resultData);
    
    console.log('[TRANSLATE] Translation result window displayed');
  } catch (error) {
    console.error('[ERROR] Failed to show translation result:', error.message);
    console.error('[ERROR] Stack:', error.stack);
  }
});
