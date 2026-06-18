import os
import boto3
from dotenv import load_dotenv
from logger import get_logger

_HERE = os.path.dirname(os.path.abspath(__file__))

load_dotenv(os.path.join(_HERE, ".env"))

BUCKET_NAME = os.environ['AWS_BUCKET_NAME']
BUCKET_PATH = 'uploads/'

s3 = boto3.client(
    's3',
    aws_access_key_id=os.environ['AWS_ACCESS_KEY_ID'],
    aws_secret_access_key=os.environ['AWS_SECRET_ACCESS_KEY'],
    region_name=os.environ.get('AWS_REGION', 'eu-central-1'),
)

aws_logger = get_logger("aws", os.path.join(_HERE, "logs", "aws.log"))


def upload_to_s3(file_path: str, file_name: str) -> None:
    if not os.path.exists(file_path):
        aws_logger.error(f"File {file_path} not found, skipping upload.")
        return
    s3.upload_file(file_path, BUCKET_NAME, BUCKET_PATH + file_name + ".jpg")
    aws_logger.info(f"Upload successful: {file_name}")
