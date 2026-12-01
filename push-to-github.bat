@echo off
chcp 65001 > nul
cd /d "c:\Users\LG\Documents\home"
echo ===================================================
echo   GitHub (https://github.com/ezer112-cell/money) 로
echo   코드를 업로드(Push)합니다.
echo ===================================================
git add -A
git commit -m "Update couple asset note"
git push -u origin main
echo.
echo 완료되었습니다! GitHub 페이지를 새로고침 해보세요.
pause
