@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ========================================
echo 使用Token推送到GitHub
echo ========================================
echo.

echo 步骤1: 检查当前状态
git status
echo.

echo 步骤2: 配置远程仓库（使用Token）
git remote remove origin 2>nul
git remote add origin https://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@github.com/3058638770xmzxc/screen-translator.git
echo 远程仓库已配置
echo.

echo 步骤3: 检查远程连接
git ls-remote origin
echo.

echo 步骤4: 推送到GitHub
echo 正在推送，请稍候...
git push -u origin main --verbose
echo.

if errorlevel 1 (
    echo ========================================
    echo 推送失败！请检查：
    echo 1. 网络连接是否正常
    echo 2. Token是否有效
    echo 3. 远程仓库是否存在
    echo ========================================
) else (
    echo ========================================
    echo 推送成功！
    echo ========================================
    echo.
    echo 步骤5: 移除URL中的Token（安全考虑）
    git remote set-url origin https://github.com/3058638770xmzxc/screen-translator.git
    echo Token已从URL中移除
    echo.
    echo 请访问以下URL验证:
    echo https://github.com/3058638770xmzxc/screen-translator
    echo ========================================
)
echo.
pause

