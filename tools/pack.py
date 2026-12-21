"""Group review data for static hosting. Run after fit_tanween.py."""
import json
from pathlib import Path
import sys

source = Path(sys.argv[1] if len(sys.argv)>1 else 'dist/check')
for first in range(1,605,30):
    group = {str(i):json.loads((source/f'{i}.json').read_text(encoding='utf8')) for i in range(first,min(605,first+30))}
    target = Path('dist/check')/f'batch-{(first+29)//30}.json'
    target.write_text(json.dumps(group,ensure_ascii=False,separators=(',',':')),encoding='utf8')
    assert json.loads(target.read_text(encoding='utf8')) == group
