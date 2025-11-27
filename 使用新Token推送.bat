@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ========================================
echo 使用新Token推送到GitHub
echo ========================================
echo.

echo 步骤1: 添加所有文件
git add .
echo.

echo 步骤2: 提交更改
git commit -m "Add push scripts and documentation"
echo.

echo 步骤3: 配置远程仓库（使用新Token）
git remote remove origin 2>nul
git remote add origin https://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@github.com/3058638770xmzxc/screen-translator.git
echo 远程仓库已配置
echo.

echo 步骤4: 检查网络连接
ping -n 1 github.com >nul 2>&1
if errorlevel 1 (
    echo 警告: 无法连接到github.com，可能是网络问题
    echo 请检查：
    echo 1. 网络连接是否正常
    echo 2. 是否需要使用代理
    echo 3. 防火墙设置
    echo.
) else (
    echo 网络连接正常
    echo.
)
echo.

echo 步骤5: 推送到GitHub
echo 正在推送，请稍候...
git push -u origin main --verbose
echo.

if errorlevel 1 (
    echo ========================================
    echo 推送失败！
    echo ========================================
    echo.
    echo 可能的原因：
    echo 1. 网络连接问题 - 无法连接到GitHub
    echo 2. 代理设置问题 - 需要配置Git代理
    echo 3. 防火墙阻止 - 检查防火墙设置
    echo 4. Token权限问题 - 检查Token是否有repo权限
    echo.
    echo 解决方案：
    echo 1. 检查网络连接
    echo 2. 如果需要代理，配置Git代理：
    echo    git config --global http.proxy http://proxy.example.com:8080
    echo    git config --global https.proxy https://proxy.example.com:8080
    echo 3. 尝试使用GitHub Desktop客户端
    echo ========================================
) else (
    echo ========================================
    echo 推送成功！
    echo ========================================
    echo.
    echo 步骤6: 移除URL中的Token（安全考虑）
    git remote set-url origin https://github.com/3058638770xmzxc/screen-translator.git
    echo Token已从URL中移除
    echo.
    echo 请访问以下URL验证:
    echo https://github.com/3058638770xmzxc/screen-translator
    echo ========================================
)
echo.
pause

