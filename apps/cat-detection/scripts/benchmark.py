import os
import time
import cv2
import numpy as np
import onnxruntime as ort
from ultralytics import YOLO

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(SCRIPT_DIR)

IMAGE_DIR = os.path.join(PROJECT_ROOT, "images")
MODELS = {
    "YOLOv11 (PyTorch)": os.path.join(PROJECT_ROOT, "models", "best.pt"),
    "YOLOv11 ONNX": os.path.join(PROJECT_ROOT, "models", "best.onnx"),
    "YOLOv11 INT8 ONNX": os.path.join(PROJECT_ROOT, "models", "best_int8.onnx"),
}


def preprocess_image(image_path: str) -> np.ndarray:
    img = cv2.imread(image_path)
    img = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
    img = cv2.resize(img, (640, 640))
    img = img.astype(np.float32) / 255.0
    img = np.transpose(img, (2, 0, 1))
    return np.expand_dims(img, axis=0)


def benchmark_model(model_name: str, model, image_files: list[str], is_onnx: bool = False) -> float:
    times = []
    for image_path in image_files:
        img = preprocess_image(image_path)
        start = time.time()
        if is_onnx:
            model.run(None, {model.get_inputs()[0].name: img})
        else:
            model.predict(image_path)
        times.append(time.time() - start)
    avg = sum(times) / len(times)
    print(f"{model_name} - Avg: {avg:.4f}s")
    return avg


if __name__ == "__main__":
    image_files = sorted(
        os.path.join(IMAGE_DIR, f) for f in os.listdir(IMAGE_DIR) if f.endswith(".jpg")
    )
    if not image_files:
        print(f"No images found in {IMAGE_DIR}")
        raise SystemExit(1)

    pytorch_model = YOLO(MODELS["YOLOv11 (PyTorch)"])
    onnx_model = ort.InferenceSession(MODELS["YOLOv11 ONNX"], providers=["CPUExecutionProvider"])
    onnx_int8_model = ort.InferenceSession(MODELS["YOLOv11 INT8 ONNX"], providers=["CPUExecutionProvider"])

    results = {
        "YOLOv11 (PyTorch)": benchmark_model("YOLOv11 (PyTorch)", pytorch_model, image_files),
        "YOLOv11 ONNX": benchmark_model("YOLOv11 ONNX", onnx_model, image_files, is_onnx=True),
        "YOLOv11 INT8 ONNX": benchmark_model("YOLOv11 INT8 ONNX", onnx_int8_model, image_files, is_onnx=True),
    }

    print("\nBenchmarking Complete!")
    for name, t in results.items():
        print(f"  {name}: {t:.4f}s per image")
