#!/bin/bash
APP_DIR="${APP_DIR:-/home/pi/cat-detector-monorepo/apps/cat-detection}"
LOG_DIR="$APP_DIR/logs"

mkdir -p "$LOG_DIR"

echo "Starting script at $(date)" >> "$LOG_DIR/autostart.log"

# Navigate to the working directory
cd "$APP_DIR" || { echo "Failed to change directory" >> "$LOG_DIR/autostart.log"; exit 1; }

# Activate Python virtual environment
echo "Activating virtual environment..." >> "$LOG_DIR/autostart.log"
source "$APP_DIR/.venv/bin/activate" || { echo "Failed to activate virtual environment" >> "$LOG_DIR/autostart.log"; exit 1; }

# Update the repository (optional)
echo "Updating repository..." >> "$LOG_DIR/autostart.log"
git pull origin main >> "$LOG_DIR/autostart.log" 2>&1

# Start the Python script and log its output
echo "Starting cat_detection.py..." >> "$LOG_DIR/autostart.log"
python "$APP_DIR/cat_detection.py" >> "$LOG_DIR/python-output.log" 2>&1
