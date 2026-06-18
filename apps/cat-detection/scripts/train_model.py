import subprocess
import shutil
import json
import yaml
import os

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(SCRIPT_DIR)
ROBOFLOW_FOLDER = os.path.join(PROJECT_ROOT, "roboflow_model")
OUTPUT_FOLDER = os.path.join(PROJECT_ROOT, "runs/detect/train")
BEST_PT = os.path.join(OUTPUT_FOLDER, "weights/best.pt")
GIT_MODEL_PATH = os.path.join(PROJECT_ROOT, "models", "best.pt")

YOLO_MODEL = "yolo11n.pt"
YOLO_DATA = os.path.join(ROBOFLOW_FOLDER, "data.yaml")
EPOCHS = 100
IMG_SIZE = 640
BATCH_SIZE = 16
DEVICE = "0"


def _run(cmd: list[str]) -> None:
    print(f"Running: {' '.join(cmd)}")
    subprocess.run(cmd, check=True, cwd=PROJECT_ROOT)


def download_dataset(version_id: str) -> None:
    _run(["roboflow", "download", "-f", "yolov11", "-l", ROBOFLOW_FOLDER, version_id])


def train_model() -> None:
    _run([
        "yolo", "train",
        f"model={YOLO_MODEL}",
        f"data={YOLO_DATA}",
        f"epochs={EPOCHS}",
        f"imgsz={IMG_SIZE}",
        f"batch={BATCH_SIZE}",
        f"device={DEVICE}",
    ])


def copy_best_weights() -> None:
    if os.path.exists(BEST_PT):
        shutil.copy(BEST_PT, GIT_MODEL_PATH)
        print(f"Copied best.pt to {GIT_MODEL_PATH}")
    else:
        print("best.pt not found!")


def git_commit_and_push() -> None:
    subprocess.run(["git", "add", "models/best.pt"], check=True, cwd=PROJECT_ROOT)
    subprocess.run(["git", "commit", "-m", "Update trained model"], check=True, cwd=PROJECT_ROOT)
    subprocess.run(["git", "push"], check=True, cwd=PROJECT_ROOT)


def get_latest_version_id(project_slug: str = "cat-detector-ahb1w") -> str | None:
    result = subprocess.run(
        ["roboflow", "project", "get", project_slug],
        capture_output=True,
        text=True,
    )
    if result.returncode != 0:
        print("Error:", result.stderr)
        return None
    data = json.loads(result.stdout)
    return max(data["versions"], key=lambda v: v["created"])["id"]


def patch_data_yaml(yaml_path: str) -> None:
    with open(yaml_path) as f:
        data = yaml.safe_load(f)
    current_dir = os.path.abspath(os.path.dirname(yaml_path))
    data['train'] = os.path.join(current_dir, 'train', 'images')
    data['val'] = os.path.join(current_dir, 'valid', 'images')
    data['test'] = os.path.join(current_dir, 'test', 'images')
    with open(yaml_path, 'w') as f:
        yaml.dump(data, f)


if __name__ == "__main__":
    latest_id = get_latest_version_id()
    if latest_id is None:
        raise SystemExit("Could not determine latest Roboflow version ID")

    print("Latest version ID:", latest_id)
    download_dataset(latest_id)
    patch_data_yaml(YOLO_DATA)
    train_model()
    copy_best_weights()
    git_commit_and_push()
