const { contextBridge, ipcRenderer } = require('electron');

// 向渲染进程暴露安全的API
contextBridge.exposeInMainWorld('electronAPI', {
  // 存储相关
  getStore: (key) => ipcRenderer.invoke('get-store', key),
  setStore: (key, value) => ipcRenderer.invoke('set-store', key, value),
  deleteStore: (key) => ipcRenderer.invoke('delete-store', key),
  
  // 应用信息
  getAppVersion: () => ipcRenderer.invoke('get-app-version'),
  getPlatform: () => ipcRenderer.invoke('get-platform'),
  
  // 屏幕捕获
  captureScreen: (region) => ipcRenderer.invoke('capture-screen', region),
  
  // 保存调试图片
  saveDebugImage: (dataUrl, filename) => ipcRenderer.invoke('save-debug-image', dataUrl, filename),
  
  // 保存调试日志
  saveDebugLog: (logData) => ipcRenderer.invoke('save-debug-log', logData),
  
  // 发送消息到主进程
  send: (channel, data) => {
    const validChannels = [
      'trigger-overlay-translate',
      'hide-overlay',
      'close-overlay',
      'move-overlay',
      'translation-result',
      'show-main-window-for-result',
      'show-translation-result',
      'close-result-window',
      'move-result-window',
      'translation-started',
      'translation-complete-token'
    ];
    if (validChannels.includes(channel)) {
      ipcRenderer.send(channel, data);
    }
  },
  
  // 监听主进程消息
  on: (channel, callback) => {
    const validChannels = [
      'trigger-translate',
      'trigger-translate-background',
      'toggle-display-mode',
      'open-history',
      'open-settings',
      'translation-result',
      'navigate-to-home'
    ];
    if (validChannels.includes(channel)) {
      ipcRenderer.on(channel, (event, data) => {
        // 对于 trigger-translate-background，确保正确传递数据
        if (channel === 'trigger-translate-background') {
          console.log('[PRELOAD] Received trigger-translate-background, data:', {
            hasData: !!data,
            dataType: typeof data,
            hasImageDataUrl: !!(data && data.imageDataUrl),
            imageDataUrlLength: data && data.imageDataUrl ? data.imageDataUrl.length : 0,
            keys: data ? Object.keys(data) : []
          });
        }
        // 直接传递 data，而不是使用 ...args
        callback(data);
      });
    }
  },
  
  // 移除监听器
  removeListener: (channel, callback) => {
    ipcRenderer.removeListener(channel, callback);
  }
});



