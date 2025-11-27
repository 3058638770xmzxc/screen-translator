@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ========================================
echo 验证Git推送结果
echo ========================================
echo.

echo 检查Git状态:
git status
echo.

echo 检查远程仓库:
git remote -v
echo.

echo 检查分支信息:
git branch -vv
echo.

echo ========================================
echo 验证结果说明:
echo ========================================
echo.
echo 如果看到 "Your branch is up to date with 'origin/main'"
echo 说明推送成功！
echo.
echo 或者访问以下URL验证:
echo https://github.com/3058638770xmzxc/screen-translator
echo.
echo 如果能看到文件列表，说明推送成功！
echo.
pause

