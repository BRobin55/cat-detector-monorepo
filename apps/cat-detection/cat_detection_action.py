import os
import cv2
from uuid import uuid4
from pydub import AudioSegment
from pydub.playback import play

from aws import upload_to_s3
from logger import get_logger
from utils import get_timestamp_in_deciseconds

CONF_THRESHOLD = 0.7
CONFIRMATION_COUNT = 5
_HERE = os.path.dirname(os.path.abspath(__file__))
IMAGE_DIR = os.path.join(_HERE, "temp_images")
SOUND_PATH = os.path.join(_HERE, "assets", "scare_sound.wav")
ACTION_LOG_PATH = os.path.join(_HERE, "logs", "action.log")


class CatDetectionAction:
    def __init__(
        self,
        image_dir: str = IMAGE_DIR,
        sound_path: str = SOUND_PATH,
        conf_threshold: float = CONF_THRESHOLD,
        confirmation_count: int = CONFIRMATION_COUNT,
    ):
        os.makedirs(image_dir, exist_ok=True)
        self.image_dir = image_dir
        self.sound = AudioSegment.from_wav(sound_path)
        self.conf_threshold = conf_threshold
        self.confirmation_count = confirmation_count
        self._stranger_streak = 0
        self._logger = get_logger("action", ACTION_LOG_PATH)

    def process(self, frame, results) -> None:
        detected_objects = results[0].boxes.cls.tolist()
        confidence_scores = results[0].boxes.conf.tolist()

        stranger_detected = False

        for obj_id, conf in zip(detected_objects, confidence_scores):
            label = f"class{int(obj_id)}"
            conf = round(conf, 2)
            self._logger.info(f"Detected: {label} with confidence {conf}")

            if label == "class1" and conf > self.conf_threshold:
                stranger_detected = True

            if conf < self.conf_threshold:
                self._save_and_upload(frame, label, conf)

        if stranger_detected:
            self._stranger_streak += 1
            self._logger.info(
                f"Stranger cat streak: {self._stranger_streak}/{self.confirmation_count}"
            )
            if self._stranger_streak >= self.confirmation_count:
                self._logger.info("Stranger cat CONFIRMED! Taking action.")
                self._save_and_upload(frame, "class1", 1.0)
                play(self.sound)
                self._stranger_streak = 0
        else:
            self._stranger_streak = 0

    def _save_and_upload(self, frame, label: str, conf: float) -> None:
        timestamp = get_timestamp_in_deciseconds()
        file_name = f"{timestamp}_{label}_{conf}_{uuid4().hex[:8]}"
        file_path = os.path.join(self.image_dir, f"{file_name}.jpg")
        cv2.imwrite(file_path, frame)
        upload_to_s3(file_path, file_name)
