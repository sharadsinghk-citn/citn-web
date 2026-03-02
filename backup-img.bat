@echo off
title CITN Weekly Backup Script

echo ========================================
echo        CITN PROJECT BACKUP STARTED
echo ========================================

cd /d E:\citn-web

echo.
echo Adding all changes...
git add .

echo.
echo Checking for changes...

git diff --cached --quiet
if %errorlevel%==0 (
    echo No changes to commit.
) else (
    echo.
    echo Committing changes...
    git commit -m "WEEKLY IMAGE UPDATE - %date%"
    
    echo.
    echo Pushing to GitHub...
    git push origin main
    
    echo.
    echo Backup Successfully Completed!
)

echo ========================================
pause