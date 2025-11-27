# GitHub 上传指南

## 准备工作

1. **确保已安装 Git**
   ```bash
   git --version
   ```

2. **配置 Git 用户信息**（如果还没配置）
   ```bash
   git config --global user.name "Your Name"
   git config --global user.email "your.email@example.com"
   ```

## 上传步骤

### 步骤1：初始化Git仓库（如果还没有）

```bash
cd C:\Users\LENOVO\Desktop\translate
git init
```

### 步骤2：添加所有文件

```bash
git add .
```

### 步骤3：提交更改

```bash
git commit -m "Initial commit: Screen Translator with OCR and translation features"
```

### 步骤4：在GitHub上创建仓库

1. 登录 [GitHub](https://github.com)
2. 点击右上角的 "+" 号，选择 "New repository"
3. 填写仓库信息：
   - **Repository name**: `screen-translator`（或你喜欢的名称）
   - **Description**: `A lightweight screen translation tool with OCR recognition and real-time translation`
   - **Visibility**: 选择 Public（公开）或 Private（私有）
   - **不要**勾选 "Initialize this repository with a README"（因为我们已经有了）
4. 点击 "Create repository"

### 步骤5：连接远程仓库并推送

GitHub会显示仓库URL，格式类似：`https://github.com/YOUR_USERNAME/screen-translator.git`

```bash
# 添加远程仓库（请替换 YOUR_USERNAME 为你的GitHub用户名）
git remote add origin https://github.com/YOUR_USERNAME/screen-translator.git

# 推送代码到GitHub
git branch -M main
git push -u origin main
```

### 步骤6：更新README中的仓库URL

编辑 `README.md` 和 `package.json`，将 `YOUR_USERNAME` 替换为实际的GitHub用户名。

## 后续更新

如果代码有更新，使用以下命令：

```bash
# 查看更改
git status

# 添加更改
git add .

# 提交更改
git commit -m "描述你的更改"

# 推送到GitHub
git push
```

## 注意事项

1. **不要上传敏感信息**：
   - API密钥
   - 个人配置
   - `node_modules/` 文件夹（已在.gitignore中）

2. **已忽略的文件**：
   - `node_modules/` - 依赖包
   - `debug-images/` - 调试文件
   - `build/` - 构建输出
   - `dist/` - 打包输出
   - `tesseract-cache/` - OCR缓存

3. **首次推送可能需要登录**：
   - 如果提示需要认证，GitHub现在推荐使用 Personal Access Token
   - 或者使用 GitHub Desktop 客户端

## 使用 GitHub Desktop（推荐新手）

如果你不熟悉命令行，可以使用 [GitHub Desktop](https://desktop.github.com/)：

1. 下载并安装 GitHub Desktop
2. 登录你的GitHub账号
3. 点击 "File" -> "Add Local Repository"
4. 选择项目文件夹
5. 点击 "Publish repository" 上传到GitHub

