@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ========================================
echo 当前目录: %CD%
echo ========================================
echo.

echo ========================================
echo 步骤1: 初始化Git仓库
echo ========================================
if exist .git (
    echo Git仓库已存在
) else (
    echo 正在初始化Git仓库...
    git init
    if errorlevel 1 (
        echo 错误: Git初始化失败
        pause
        exit /b 1
    )
    echo Git仓库初始化成功
)
echo.

echo ========================================
echo 步骤2: 配置Git用户信息
echo ========================================
git config user.email "3058638770@qq.com"
git config user.name "xmzxc"
echo 用户信息配置完成
echo.

echo ========================================
echo 步骤3: 添加所有文件
echo ========================================
git add .
if errorlevel 1 (
    echo 警告: 添加文件时出现问题
) else (
    echo 文件添加完成
)
echo.

echo ========================================
echo 步骤4: 提交更改
echo ========================================
git commit -m "Initial commit: Screen Translator with OCR and translation features"
if errorlevel 1 (
    echo 警告: 提交时出现问题（可能没有新更改）
) else (
    echo 提交完成
)
echo.

echo ========================================
echo 步骤5: 配置远程仓库
echo ========================================
git remote remove origin 2>nul
git remote add origin https://github.com/3058638770xmzxc/screen-translator.git
if errorlevel 1 (
    echo 警告: 远程仓库配置可能已存在
) else (
    echo 远程仓库配置完成
)
echo.

echo ========================================
echo 步骤6: 设置主分支
echo ========================================
git branch -M main
echo 主分支设置完成
echo.

echo ========================================
echo 步骤7: 推送到GitHub
echo ========================================
echo 正在推送到GitHub...
echo 如果提示输入用户名，请输入: 3058638770xmzxc
echo 如果提示输入密码，请输入你的Personal Access Token
echo.
git push -u origin main
if errorlevel 1 (
    echo.
    echo ========================================
    echo 推送失败！可能的原因：
    echo 1. 需要认证 - 请使用Personal Access Token
    echo 2. 远程仓库不存在 - 请先在GitHub上创建仓库
    echo 3. 网络问题
    echo.
    echo 获取Token: https://github.com/settings/tokens
    echo ========================================
) else (
    echo.
    echo ========================================
    echo 推送成功！
    echo 请访问: https://github.com/3058638770xmzxc/screen-translator
    echo ========================================
)
echo.
pause

