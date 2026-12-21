"""Prepare the local QPC V1 and chapter cache for the audit. Run from repo root."""
from pathlib import Path
import sys, zipfile, json, urllib.request
from collections import defaultdict
root=Path(sys.argv[1])
root.mkdir(parents=True,exist_ok=True)
(root/'chapters').mkdir(exist_ok=True)
rev='8a4f39d563ea69c994416a1692827e38156c548d'
def fetch(path,url):
 if not path.exists():
  tmp=path.with_suffix('.part')
  urllib.request.urlretrieve(url,tmp)
  tmp.replace(path)
 return path
if not all((root/f'v{p}').is_file() for p in range(1,605)):
 z=fetch(root/'zip.dat',f'https://codeload.github.com/nuqayah/qpc-fonts/zip/{rev}')
 with zipfile.ZipFile(z) as archive:
  assert archive.comment.decode()==rev
  fonts={k.split('/')[-1]:k for k in archive.namelist() if '/mushaf/' in k}
  for p in range(1,605):
   (root/f'v{p}').write_bytes(archive.read(fonts[f'QCF_P{p:03d}.TTF']))
api='https://api.quran.com/api/v4/'
fetch(root/'suras.json',api+'chapters')
pages=defaultdict(list)
verses=set()
for i in range(1,115):
 url=api+f'verses/by_chapter/{i}?words=true&word_fields=code_v1,v1_page,line_number,text_qpc_hafs&per_page=300&mushaf=1'
 d=json.loads(fetch(root/'chapters'/str(i),url).read_bytes())
 assert not d['pagination']['next_page'] and len(d['verses'])==d['pagination']['total_records']
 for v in d['verses']:
  key=v['verse_key']
  assert key.startswith(str(i)+':') and key not in verses
  verses.add(key)
  for w in v['words']:
   w['key']=key+':'+str(w['position'])
   pages[w['v1_page']].append(w)
assert len(verses)==6236 and len(pages)==604
for p,rows in pages.items():
 (root/f'words{p}').write_text(json.dumps(rows,ensure_ascii=False))
 old=root/f'old{p}'
 if old.exists():
  prev=[w for v in json.loads(old.read_bytes())['verses'] for w in v['words']]
  fields=['text_qpc_hafs','line_number','code_v1']
  assert len(rows)==len(prev) and all(a[k]==b[k] for a,b in zip(rows,prev) for k in fields)
print('Cached',len(verses),'verses in',len(pages),'pages')
