@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ========================================
echo 配置SSH方式推送（推荐，绕过HTTPS限制）
echo ========================================
echo.

echo 步骤1: 检查SSH密钥
if exist "%USERPROFILE%\.ssh\id_ed25519.pub" (
    echo SSH密钥已存在
    type "%USERPROFILE%\.ssh\id_ed25519.pub"
    echo.
    echo 请复制上面的公钥内容，然后：
    echo 1. 访问 https://github.com/settings/keys
    echo 2. 点击 "New SSH key"
    echo 3. 粘贴公钥并保存
    echo.
    pause
) else (
    echo SSH密钥不存在，正在生成...
    ssh-keygen -t ed25519 -C "3058638770@qq.com" -f "%USERPROFILE%\.ssh\id_ed25519" -N ""
    echo.
    echo SSH密钥已生成！
    echo 公钥内容：
    type "%USERPROFILE%\.ssh\id_ed25519.pub"
    echo.
    echo 请复制上面的公钥内容，然后：
    echo 1. 访问 https://github.com/settings/keys
    echo 2. 点击 "New SSH key"
    echo 3. 粘贴公钥并保存
    echo.
    pause
)
echo.

echo 步骤2: 修改远程仓库为SSH方式
git remote set-url origin git@github.com:3058638770xmzxc/screen-translator.git
echo 远程仓库已改为SSH方式
echo.

echo 步骤3: 测试SSH连接
ssh -T git@github.com
echo.

echo 步骤4: 推送到GitHub
git push -u origin main
echo.

if errorlevel 1 (
    echo ========================================
    echo 推送失败！
    echo ========================================
    echo.
    echo 请确保：
    echo 1. SSH密钥已添加到GitHub
    echo 2. SSH连接测试成功
    echo 3. 网络连接正常
    echo ========================================
) else (
    echo ========================================
    echo 推送成功！
    echo ========================================
    echo.
    echo 请访问以下URL验证:
    echo https://github.com/3058638770xmzxc/screen-translator
    echo ========================================
)
echo.
pause

