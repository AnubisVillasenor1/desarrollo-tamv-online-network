"""Optional S3-compatible encrypted blob store. No cloud compute or cloud IAM agent dependency."""
from pathlib import Path
from .core import TransferError

class S3BackupStore:
    def __init__(self,bucket,prefix='tamv/backups',client=None):
        if client is None:
            import boto3
            client=boto3.client('s3')
        self.client=client;self.bucket=bucket;self.prefix=prefix.strip('/')
    def upload(self,backup_file:Path):
        backup_file=Path(backup_file)
        if backup_file.suffix!='.json':raise TransferError('INVALID_BACKUP_FILE')
        key=f'{self.prefix}/{backup_file.name}'
        self.client.upload_file(str(backup_file),self.bucket,key,ExtraArgs={'ServerSideEncryption':'AES256'})
        return key
    def download(self,backup_id:str,destination:Path):
        import uuid
        uid=str(uuid.UUID(backup_id));destination=Path(destination);destination.mkdir(parents=True,exist_ok=True)
        target=destination/f'{uid}.json'
        self.client.download_file(self.bucket,f'{self.prefix}/{uid}.json',str(target));target.chmod(0o600)
        return target
