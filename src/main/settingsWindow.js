// 配置窗口
const { BrowserWindow, screen } = require('electron');
const path = require('path');

let settingsWindow = null;

/**
 * 创建配置窗口
 */
function createSettingsWindow() {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.focus();
    return settingsWindow;
  }

  const primaryDisplay = screen.getPrimaryDisplay();
  const { width, height } = primaryDisplay.workAreaSize;

  settingsWindow = new BrowserWindow({
    width: 500,
    height: 400,
    minWidth: 450,
    minHeight: 350,
    frame: true,
    resizable: true,
    alwaysOnTop: false,
    backgroundColor: '#ffffff',
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      webSecurity: false
    },
    title: '配置翻译API',
    icon: path.join(__dirname, '../../assets/icon.png')
  });

  // 居中显示
  settingsWindow.setPosition(
    Math.floor((width - 500) / 2),
    Math.floor((height - 400) / 2)
  );

  // 加载配置页面HTML
  settingsWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(`
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>配置翻译API</title>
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
          padding: 16px 20px;
          backdrop-filter: blur(10px);
        }
        .header-title {
          color: white;
          font-size: 18px;
          font-weight: 600;
        }
        .content {
          flex: 1;
          padding: 24px;
          overflow-y: auto;
          background: white;
        }
        .form-group {
          margin-bottom: 20px;
        }
        .form-label {
          display: block;
          font-size: 14px;
          font-weight: 500;
          color: #333;
          margin-bottom: 8px;
        }
        .form-label .required {
          color: #e74c3c;
          margin-left: 4px;
        }
        .form-input {
          width: 100%;
          padding: 10px 12px;
          border: 2px solid #e0e0e0;
          border-radius: 6px;
          font-size: 14px;
          transition: all 0.3s;
          font-family: 'Consolas', 'Monaco', monospace;
        }
        .form-input:focus {
          outline: none;
          border-color: #667eea;
          box-shadow: 0 0 0 3px rgba(102, 126, 234, 0.1);
        }
        .form-hint {
          font-size: 12px;
          color: #666;
          margin-top: 6px;
          line-height: 1.5;
        }
        .form-hint a {
          color: #667eea;
          text-decoration: none;
        }
        .form-hint a:hover {
          text-decoration: underline;
        }
        .api-type-select {
          width: 100%;
          padding: 10px 12px;
          border: 2px solid #e0e0e0;
          border-radius: 6px;
          font-size: 14px;
          background: white;
          cursor: pointer;
          transition: all 0.3s;
        }
        .api-type-select:focus {
          outline: none;
          border-color: #667eea;
          box-shadow: 0 0 0 3px rgba(102, 126, 234, 0.1);
        }
        .button-group {
          display: flex;
          gap: 12px;
          margin-top: 24px;
          padding-top: 20px;
          border-top: 1px solid #e0e0e0;
        }
        .btn {
          flex: 1;
          padding: 12px 24px;
          border: none;
          border-radius: 6px;
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.3s;
        }
        .btn-primary {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
        }
        .btn-primary:hover {
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4);
        }
        .btn-secondary {
          background: #f5f5f5;
          color: #666;
        }
        .btn-secondary:hover {
          background: #e0e0e0;
        }
        .status-message {
          padding: 12px;
          border-radius: 6px;
          margin-top: 16px;
          font-size: 13px;
          display: none;
        }
        .status-message.success {
          background: #e8f5e9;
          color: #2e7d32;
          border: 1px solid #4caf50;
          display: block;
        }
        .status-message.error {
          background: #ffebee;
          color: #c62828;
          border: 1px solid #ef5350;
          display: block;
        }
        .example-box {
          background: #f5f5f5;
          border-left: 3px solid #667eea;
          padding: 12px;
          margin-top: 8px;
          border-radius: 4px;
          font-size: 12px;
          font-family: 'Consolas', 'Monaco', monospace;
          color: #666;
        }
      </style>
    </head>
    <body>
      <div class="header">
        <div class="header-title">⚙️ 配置翻译API</div>
      </div>
      <div class="content">
        <div class="form-group">
          <label class="form-label">
            翻译服务提供商
            <span class="required">*</span>
          </label>
          <select id="apiType" class="api-type-select">
            <option value="baidu">百度翻译API</option>
            <option value="tencent" disabled>腾讯翻译API（即将支持）</option>
            <option value="youdao" disabled>有道翻译API（即将支持）</option>
          </select>
          <div class="form-hint">
            当前仅支持百度翻译API，其他服务商将在后续版本中支持
          </div>
        </div>

        <div class="form-group">
          <label class="form-label">
            API密钥
            <span class="required">*</span>
          </label>
          <input 
            type="text" 
            id="apiKey" 
            class="form-input" 
            placeholder="请输入APP ID:密钥"
            autocomplete="off"
          />
          <div class="form-hint">
            格式：<code>APP ID:密钥</code><br>
            例如：<code>20201234567890:abc123def456</code>
          </div>
          <div class="example-box">
            获取方式：<br>
            1. 访问 <a href="https://fanyi-api.baidu.com/" target="_blank">百度翻译开放平台</a><br>
            2. 注册账号并创建应用<br>
            3. 获取 APP ID 和密钥<br>
            4. 按照格式填写：APP ID:密钥
          </div>
        </div>

        <div id="statusMessage" class="status-message"></div>

        <div class="button-group">
          <button class="btn btn-secondary" id="cancelBtn">取消</button>
          <button class="btn btn-primary" id="saveBtn">保存配置</button>
        </div>
      </div>

      <script>
        const { ipcRenderer } = require('electron');

        // 加载已保存的配置
        async function loadSettings() {
          try {
            const settings = await ipcRenderer.invoke('get-store', 'settings');
            if (settings && settings.api) {
              if (settings.api.translationAPI) {
                document.getElementById('apiType').value = settings.api.translationAPI;
              }
              if (settings.api.translationKey) {
                document.getElementById('apiKey').value = settings.api.translationKey;
              }
            }
          } catch (error) {
            console.error('加载配置失败:', error);
          }
        }

        // 保存配置
        async function saveSettings() {
          const apiType = document.getElementById('apiType').value;
          const apiKey = document.getElementById('apiKey').value.trim();

          // 验证
          if (!apiKey) {
            showMessage('请输入API密钥', 'error');
            return;
          }

          // 验证百度API密钥格式
          if (apiType === 'baidu') {
            if (!apiKey.includes(':')) {
              showMessage('API密钥格式错误，应为：APP ID:密钥', 'error');
              return;
            }
            const [appId, secretKey] = apiKey.split(':');
            if (!appId || !appId.trim() || !secretKey || !secretKey.trim()) {
              showMessage('API密钥格式错误，请确保APP ID和密钥都已填写', 'error');
              return;
            }
          }

          try {
            // 获取现有设置
            const settings = await ipcRenderer.invoke('get-store', 'settings') || {};
            
            // 更新API配置（目标语言固定为中文，不需要保存）
            settings.api = {
              translationAPI: apiType,
              translationKey: apiKey
            };

            // 保存
            await ipcRenderer.invoke('set-store', 'settings', settings);
            
            showMessage('配置保存成功！', 'success');
            
            // 2秒后关闭窗口
            setTimeout(() => {
              window.close();
            }, 1500);
          } catch (error) {
            console.error('保存配置失败:', error);
            showMessage('保存配置失败：' + error.message, 'error');
          }
        }

        // 显示消息
        function showMessage(message, type) {
          const statusEl = document.getElementById('statusMessage');
          statusEl.textContent = message;
          statusEl.className = 'status-message ' + type;
          
          if (type === 'success') {
            setTimeout(() => {
              statusEl.className = 'status-message';
            }, 3000);
          }
        }

        // 绑定事件
        document.getElementById('saveBtn').addEventListener('click', saveSettings);
        document.getElementById('cancelBtn').addEventListener('click', () => {
          window.close();
        });

        // 回车键保存
        document.getElementById('apiKey').addEventListener('keypress', (e) => {
          if (e.key === 'Enter') {
            saveSettings();
          }
        });

        // 加载配置
        loadSettings();
      </script>
    </body>
    </html>
  `)}`);

  settingsWindow.on('closed', () => {
    settingsWindow = null;
  });

  return settingsWindow;
}

/**
 * 显示配置窗口
 */
function showSettingsWindow() {
  const win = createSettingsWindow();
  if (win && !win.isDestroyed()) {
    win.show();
    win.focus();
  }
}

/**
 * 隐藏配置窗口
 */
function hideSettingsWindow() {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.hide();
  }
}

/**
 * 销毁配置窗口
 */
function destroySettingsWindow() {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.destroy();
    settingsWindow = null;
  }
}

module.exports = {
  createSettingsWindow,
  showSettingsWindow,
  hideSettingsWindow,
  destroySettingsWindow,
  getSettingsWindow: () => settingsWindow
};

