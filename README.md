# Screen Translator

一个轻量级的屏幕翻译工具，支持OCR识别和实时翻译。通过简单的屏幕截图选择，即可快速翻译屏幕上的文字内容。

## ✨ 特性

- 🎯 **轻量简洁** - 小巧的控制面板，不占用过多系统资源
- 📸 **屏幕截图翻译** - 选择屏幕任意区域进行翻译
- 🔍 **OCR文字识别** - 基于 Tesseract.js 的高精度文字识别
- 🌐 **多语言支持** - 支持英文、中文、日文识别和翻译
- 📚 **翻译历史** - 自动保存最近50条翻译记录
- ⚡ **快速响应** - 优化的OCR识别速度和程序响应速度
- 🎨 **美观界面** - 现代化的弹窗设计
- 🔧 **系统托盘** - 最小化到系统托盘，右键菜单快速配置

## 📋 功能状态

### ✅ 已实施功能

1. **核心功能**
   - ✅ 屏幕区域选择与截图
   - ✅ OCR文字识别（基于Tesseract.js）
   - ✅ 多语言识别（英文、中文、日文）
   - ✅ 实时翻译（百度翻译API）
   - ✅ 翻译结果弹窗显示
   - ✅ 翻译历史记录（最近50条）
   - ✅ 系统托盘图标和右键菜单

2. **OCR优化功能**
   - ✅ 图片预处理（二值化、降噪、锐化）
   - ✅ 高分辨率放大（最大6倍）
   - ✅ 多策略识别（3种页面分割模式）
   - ✅ 文本分段识别（方案B）
   - ✅ 暗色图片亮度增强
   - ✅ 空白检测优化

3. **用户体验**
   - ✅ 快捷键支持（Ctrl+Shift+T, Ctrl+Shift+P）
   - ✅ 翻译结果复制功能
   - ✅ 错误提示和调试日志
   - ✅ API配置界面

### ⚠️ 待优化功能

1. **OCR识别准确率**
   - ⚠️ **英语识别率较高** - 当前英语识别准确率约85-90%
   - ⚠️ **日语识别率较低** - 当前日语识别准确率约70-80%，需要进一步优化
   - ⚠️ **中文识别率中等** - 当前中文识别准确率约75-85%
   - ⚠️ **混合文本识别** - 英文+日文+中文混合文本识别准确率有待提升

2. **功能增强**
   - ⚠️ 文字区域提取功能（方案B的完整实现）
   - ⚠️ 分段识别优化（动态切换语言包）
   - ⚠️ 后处理文本修正（常见错误字典）
   - ⚠️ 更多翻译API支持（腾讯、有道）

## 📦 安装

### 前置要求

- **Node.js** 16+ 
- **npm** 或 **yarn**
- **Git**（用于克隆仓库）

### 安装步骤

1. **克隆仓库**
```bash
git clone https://github.com/3058638770xmzxc/screen-translator.git
cd screen-translator
```

> ⚠️ **注意**：仓库地址已配置为 `3058638770xmzxc/screen-translator`

2. **安装依赖**
```bash
npm install
```

> 💡 **提示**：首次安装可能需要几分钟，因为需要下载 Tesseract.js 的语言包

3. **启动应用**
```bash
npm start
```

## 🚀 使用说明

### 首次使用

1. **启动应用**
   - 运行 `npm start` 后，应用会在系统托盘显示图标
   - 控制面板会自动弹出

2. **配置翻译API**
   - 右键点击系统托盘图标
   - 选择"配置翻译API"
   - 输入百度翻译API密钥（见下方详细配置教程）

3. **开始翻译**
   - 点击控制面板的"翻译"按钮
   - 或使用快捷键 `Ctrl+Shift+T`
   - 拖拽选择要翻译的屏幕区域
   - 双击或点击"完成"按钮确认选择
   - 等待识别和翻译完成

### 快捷键

- `Ctrl+Shift+T` - 快速触发翻译（选择区域）
- `Ctrl+Shift+P` - 显示/隐藏控制面板
- `ESC` - 关闭翻译结果窗口或取消区域选择

### 查看翻译历史

- 点击控制面板的"历史记录"按钮
- 查看最近50条翻译记录
- 可以删除单条记录或清空所有记录

## 🔧 详细配置教程

### 配置百度翻译API

#### 步骤1：注册百度翻译账号

1. 访问 [百度翻译开放平台](https://fanyi-api.baidu.com/)
2. 点击右上角"立即使用"或"注册"
3. 使用百度账号登录（如果没有账号需要先注册）

#### 步骤2：创建应用

1. 登录后，进入"管理控制台"
2. 点击"创建应用"
3. 填写应用信息：
   - **应用名称**：任意名称（如：Screen Translator）
   - **应用类型**：选择"通用翻译API"
   - **服务类型**：选择"文本翻译"
4. 点击"提交"创建应用

#### 步骤3：获取API密钥

1. 创建应用后，在应用列表中可以看到：
   - **APP ID**：一串数字（如：20201234567890）
   - **密钥**：一串字母数字组合（如：abc123def456ghi789）
2. 复制这两个值

#### 步骤4：在软件中配置

1. 启动应用
2. 右键点击系统托盘图标
3. 选择"配置翻译API"
4. 在配置窗口中：
   - **API类型**：选择"百度翻译"
   - **API密钥**：输入格式为 `APP ID:密钥`
   - 例如：`20201234567890:abc123def456ghi789`
5. 点击"保存"按钮

#### 步骤5：验证配置

1. 配置完成后，尝试翻译一段文字
2. 如果翻译成功，说明配置正确
3. 如果出现错误，请检查：
   - API密钥格式是否正确（必须是 `APP ID:密钥` 格式）
   - APP ID 和密钥是否复制完整
   - 网络连接是否正常
   - 百度翻译API服务是否正常

### API配额说明

- **免费版**：每月200万字符免费额度
- **超出后**：需要付费或等待下月重置
- **查看配额**：在百度翻译开放平台的控制台查看

### 常见问题

**Q: 提示"API配置错误"怎么办？**
- A: 检查API密钥格式是否正确，必须是 `APP ID:密钥` 格式，中间用冒号分隔

**Q: 翻译失败怎么办？**
- A: 检查网络连接、API密钥是否正确、API配额是否用完

**Q: 如何查看API使用情况？**
- A: 登录百度翻译开放平台，在控制台查看使用统计

## 🛠️ 开发指南

### 项目结构

```
screen-translator/
├── src/
│   ├── main/                    # Electron主进程
│   │   ├── main.js              # 主进程入口
│   │   ├── miniControlPanel.js  # 控制面板窗口
│   │   ├── historyWindow.js     # 历史记录窗口
│   │   ├── resultWindow.js      # 翻译结果窗口
│   │   ├── settingsWindow.js    # 设置窗口
│   │   ├── regionSelector.js    # 区域选择器
│   │   ├── screenCaptureHelper.js # 屏幕捕获辅助
│   │   ├── displayManager.js    # 显示管理器
│   │   ├── preload.js           # 预加载脚本
│   │   └── background.html      # 后台窗口HTML
│   ├── services/                # 核心服务
│   │   ├── ocrService.js        # OCR识别服务
│   │   ├── translateManager.js  # 翻译管理器
│   │   └── translationService.js # 翻译API服务
│   ├── App.js                   # React后台进程
│   └── index.js                 # React入口
├── assets/                      # 资源文件
│   ├── icon.png                 # 应用图标
│   └── tray-icon.png            # 托盘图标
├── public/                      # 公共文件
│   └── index.html               # HTML模板
├── debug-images/                # 调试图片（开发用，已忽略）
├── package.json                 # 项目配置
├── README.md                    # 本文件
├── LICENSE                      # MIT许可证
└── .gitignore                   # Git忽略文件
```

### 开发模式

```bash
# 启动React开发服务器和Electron（推荐）
npm run dev

# 仅启动React开发服务器
npm run dev:react

# 构建生产版本
npm run build

# 打包Electron应用
npm run build:electron
```

### 开发注意事项

1. **端口占用**：如果3000端口被占用，请参考 `解决端口占用.md`
2. **调试日志**：开发模式下会在 `debug-images/` 目录保存调试图片和日志
3. **OCR语言包**：首次使用会自动下载语言包，需要网络连接

### 代码规范

- 使用 ES6+ 语法
- 遵循 ESLint 规则
- 注释使用中文
- 函数和变量使用英文命名

## 📝 技术栈

- **Electron** - 跨平台桌面应用框架
- **React** - UI框架（用于后台进程）
- **Tesseract.js** - OCR文字识别引擎
- **Axios** - HTTP请求库
- **electron-store** - 数据持久化
- **crypto-js** - 加密库（用于API签名）

## 🐛 已知问题

1. **日语识别准确率较低**
   - 问题：日语文字（特别是平假名和片假名）识别准确率约70-80%
   - 原因：Tesseract.js对日语的优化不够，混合文本识别困难
   - 解决方案：正在实施方案B（分离语言识别）来提升准确率

2. **暗色图片识别困难**
   - 问题：暗色背景的图片识别准确率较低
   - 已优化：已添加亮度增强功能，但仍有改进空间

3. **GPU进程错误**
   - 问题：启动时可能出现 `GPU process exited unexpectedly` 警告
   - 影响：不影响功能，可以忽略

## 🤝 贡献

欢迎提交 Issue 和 Pull Request！

### 贡献指南

1. Fork 本仓库
2. 创建特性分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 开启 Pull Request

### 贡献方向

- 提升日语OCR识别准确率
- 优化图片预处理算法
- 添加更多翻译API支持
- 改进用户界面
- 修复Bug

## 📄 许可证

MIT License - 详见 [LICENSE](LICENSE) 文件

## 🙏 致谢

- [Tesseract.js](https://github.com/naptha/tesseract.js) - OCR引擎
- [Electron](https://www.electronjs.org/) - 桌面应用框架
- [百度翻译API](https://fanyi-api.baidu.com/) - 翻译服务
- [React](https://reactjs.org/) - UI框架

## 📧 联系方式

如有问题或建议，请提交 [Issue](https://github.com/3058638770xmzxc/screen-translator/issues)。
