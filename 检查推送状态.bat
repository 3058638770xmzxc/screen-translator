@echo off
chcp 65001 >nul
echo ========================================
echo 检查Git状态
echo ========================================
git status
echo.
echo ========================================
echo 检查分支信息
echo ========================================
git branch -vv
echo.
echo ========================================
echo 检查远程仓库
echo ========================================
git remote -v
echo.
echo ========================================
echo 检查最近的提交
echo ========================================
git log --oneline -3
echo.
echo ========================================
echo 如果看到 "Your branch is up to date with 'origin/main'"
echo 说明推送成功！
echo ========================================
echo.
echo 或者访问以下URL验证：
echo https://github.com/3058638770xmzxc/screen-translator
echo.
pause

