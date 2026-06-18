#!/bin/bash
echo "Starting script at $(date)" >> /home/pi/cat-detection/logs/autostart.log

# Navigate to the working directory
cd /home/pi/cat-detection || { echo "Failed to change directory" >> /home/pi/cat-detection/logs/autostart.log; exit 1; }

# Activate Python virtual environment
echo "Activating virtual environment..." >> /home/pi/cat-detection/logs/autostart.log
source /home/pi/cat-detection/.venv/bin/activate || { echo "Failed to activate virtual environment" >> /home/pi/cat-detection/logs/autostart.log; exit 1; }

# Update the repository (optional)
echo "Updating repository..." >> /home/pi/cat-detection/logs/autostart.log
git pull origin main >> /home/pi/cat-detection/logs/autostart.log 2>&1

# Start the Python script and log its output
echo "Starting cat_detection.py..." >> /home/pi/cat-detection/logs/autostart.log
python /home/pi/cat-detection/cat_detection.py >> /home/pi/cat-detection/logs/python-output.log 2>&1