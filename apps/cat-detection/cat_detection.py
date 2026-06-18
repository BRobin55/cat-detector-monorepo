import cv2
import os
import time
from ultralytics import YOLO
from picamera2 import Picamera2

from cat_detection_action import CatDetectionAction

_HERE = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH = os.path.join(_HERE, "models", "best_ncnn_model")

model = YOLO(MODEL_PATH, task="detect")

CAM_WIDTH = 640
CAM_HEIGHT = 640
YOLO_IMAGE_SIZE = 320

picam2 = Picamera2()
picam2.preview_configuration.main.size = (CAM_WIDTH, CAM_HEIGHT)
picam2.preview_configuration.main.format = "RGB888"
picam2.preview_configuration.align()
picam2.configure("preview")
picam2.start()

detector = CatDetectionAction()
prev_time = time.time()


def visualize(results, fps):
    annotated = results[0].plot()
    cv2.putText(annotated, f"FPS: {fps:.2f}", (10, 30),
                cv2.FONT_HERSHEY_SIMPLEX, 1, (0, 255, 0), 2)
    cv2.imshow("Camera", annotated)


try:
    while True:
        frame = picam2.capture_array()

        curr_time = time.time()
        fps = 1.0 / (curr_time - prev_time)
        prev_time = curr_time

        results = model(frame, imgsz=YOLO_IMAGE_SIZE, verbose=False)
        detector.process(frame, results)

        time.sleep(0.01)

        if cv2.waitKey(1) == ord("q"):
            break

except KeyboardInterrupt:
    print("Stopped by user")

finally:
    cv2.destroyAllWindows()
    picam2.stop()
