import cv2
import os
from uuid import uuid4
from picamera2 import Picamera2

from aws import upload_to_s3
from utils import get_timestamp_in_deciseconds

_HERE = os.path.dirname(os.path.abspath(__file__))
IMAGE_PATH = os.path.join(_HERE, "temp_images", "current_frame.jpg")


def main() -> None:
    os.makedirs(os.path.dirname(IMAGE_PATH), exist_ok=True)

    picam2 = Picamera2()
    picam2.preview_configuration.main.size = (640, 640)
    picam2.preview_configuration.main.format = "RGB888"
    picam2.configure("preview")
    picam2.start()

    previous_frame = None

    try:
        while True:
            frame = picam2.capture_array()
            gray = cv2.cvtColor(frame, cv2.COLOR_RGB2GRAY)
            gray = cv2.GaussianBlur(gray, (21, 21), 0)

            if previous_frame is None:
                previous_frame = gray
                continue

            frame_diff = cv2.absdiff(previous_frame, gray)
            thresh = cv2.threshold(frame_diff, 25, 255, cv2.THRESH_BINARY)[1]
            thresh = cv2.dilate(thresh, None, iterations=2)

            contours, _ = cv2.findContours(
                thresh.copy(), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE
            )
            motion_detected = any(cv2.contourArea(c) > 1000 for c in contours)

            if motion_detected:
                print("Motion detected!")
                cv2.imwrite(IMAGE_PATH, frame)
                upload_to_s3(
                    IMAGE_PATH,
                    f"{get_timestamp_in_deciseconds()}_{uuid4().hex[:8]}",
                )

            previous_frame = gray

            if cv2.waitKey(1) & 0xFF == ord("q"):
                break

    except KeyboardInterrupt:
        print("Stopped.")

    finally:
        cv2.destroyAllWindows()
        picam2.stop()


if __name__ == "__main__":
    main()
