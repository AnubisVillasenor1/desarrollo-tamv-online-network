import os
import pytest
from run_api import load_local_env

def test_env_parser_is_data_only_and_does_not_override_process_env(tmp_path, monkeypatch):
    path=tmp_path/".env"
    path.write_text("# safe config\nTAMV_PQC_API_ENABLED=true\nTOKEN='literal value'\n",encoding="utf-8")
    path.chmod(0o600)
    monkeypatch.setenv("TAMV_PQC_API_ENABLED","false")
    assert load_local_env(path)==1
    assert os.environ["TAMV_PQC_API_ENABLED"]=="false"
    assert os.environ["TOKEN"]=="literal value"

def test_env_parser_rejects_shell_syntax(tmp_path):
    path=tmp_path/".env"
    path.write_text("export TAMV_PQC_API_ENABLED=true\n",encoding="utf-8")
    path.chmod(0o600)
    with pytest.raises(ValueError,match="LOCAL_ENV_FILE_INVALID_LINE"):
        load_local_env(path)

def test_env_parser_requires_private_permissions(tmp_path):
    path=tmp_path/".env"
    path.write_text("TAMV_PQC_API_ENABLED=false\n",encoding="utf-8")
    path.chmod(0o644)
    if os.name != "nt":
        with pytest.raises(PermissionError,match="LOCAL_ENV_FILE_PERMISSIONS_REQUIRE_0600"):
            load_local_env(path)

def test_env_file_symlink_is_rejected(tmp_path):
    target=tmp_path/"real.env"
    target.write_text("TAMV_PQC_API_ENABLED=false\n",encoding="utf-8")
    target.chmod(0o600)
    alias=tmp_path/"alias.env"
    alias.symlink_to(target)
    with pytest.raises(PermissionError,match="LOCAL_ENV_FILE_SYMLINK"):
        load_local_env(alias)
