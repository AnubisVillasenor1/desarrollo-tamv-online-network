import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import json
from app.main import app
from pathlib import Path
Path('contracts/openapi.json').write_text(json.dumps(app.openapi(),ensure_ascii=False,indent=2))
print('contracts/openapi.json')
