@echo off
chcp 65001 >nul
setlocal
set "SRC=%~dp0"
set "DEST=%USERPROFILE%\Projects\youtube-dabing-cz"
set "REPO=https://github.com/Konigsmark/youtube-dabing-cz.git"
set "LOG=%~dp0push-log.txt"

echo ==== %DATE% %TIME% ==== > "%LOG%"
where git >nul 2>nul || (echo GIT_MISSING >> "%LOG%" & exit /b 1)

REM /MIR = presne zrcadlo (kopiruje i maze), aby DEST vzdy odpovidal SRC.
REM /XD .git = nikdy nesahej na historii v cilove slozce.
REM /XF ... = vubec nekopiruj citlive soubory a log.
robocopy "%SRC%." "%DEST%" /MIR /XD ".git" /XF "YT API Youtube.txt" "*.key" ".env" "push-log.txt" "*api*.txt" "*API*.txt" >> "%LOG%" 2>&1
cd /d "%DEST%" || (echo NO_DEST >> "%LOG%" & exit /b 1)

if not exist ".git" git init >> "%LOG%" 2>&1
git config user.name "Frantisek Konigsmark"
git config user.email "konigsmark@seznam.cz"
git remote remove origin >nul 2>nul
git remote add origin "%REPO%"
git branch -M main

REM --- pojistka: odeber citlive soubory z pracovni kopie (kdyby prece jen prosly) ---
del /q "YT API Youtube.txt" 2>nul
del /q "*.key" 2>nul
del /q ".env" 2>nul

git fetch origin >> "%LOG%" 2>&1
REM postav CISTY commit nad origin/main (zahodi lokalni commity vc. omylem pridaneho klice)
git reset --soft origin/main >> "%LOG%" 2>&1
git rm --cached --ignore-unmatch "YT API Youtube.txt" "push-log.txt" >> "%LOG%" 2>&1
git add -A >> "%LOG%" 2>&1

echo --- ZMENY V COMMITU (git status) --- >> "%LOG%"
git status --short >> "%LOG%" 2>&1

git -c commit.gpgsign=false commit -m "update %DATE% %TIME%" >> "%LOG%" 2>&1

echo --- PUSH --- >> "%LOG%"
git push origin main >> "%LOG%" 2>&1
echo PUSH_EXIT=%ERRORLEVEL% >> "%LOG%"

echo --- KONTROLA (co je opravdu v HEAD) --- >> "%LOG%"
git log -1 --oneline >> "%LOG%" 2>&1
git show --stat --oneline HEAD >> "%LOG%" 2>&1
echo --- verze v manifest.json (HEAD) --- >> "%LOG%"
git show HEAD:manifest.json | findstr /C:"version" >> "%LOG%" 2>&1
echo --- kontrola, ze je v repu capture-worklet.js --- >> "%LOG%"
git ls-files src/capture-worklet.js >> "%LOG%" 2>&1
echo DONE >> "%LOG%"
