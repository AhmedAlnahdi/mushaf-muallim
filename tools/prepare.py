"""Build two private teaching pages from QPC v1. Source files remain outside the site.
Run python tools/prepare.py /path/to/input-cache from repo root with fonttools.
The picks are reviewed contour indices, not inferred positions for other pages.
"""
import sys, hashlib, re, json, urllib.request
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
HERE=Path(__file__).parent
HASHES=json.loads((HERE/'hashes.json').read_text())
EXTRAS={
381:{1:'9',2:'3',5:'1',14:'2',31:'21',51:'f',52:'9',55:'9',59:'5',61:'3',72:'1',75:'8',80:'9',82:'5',85:'3',86:'1',97:'98',99:'5',108:'7'},
484:{1:'68',7:'7',9:'9',10:'7',14:'8',19:'3',21:'68',26:'4',28:'8',37:'4',38:'4',40:'9',41:'9',45:'54',46:'5',47:'5',48:'76',62:'7',65:'5',66:'7',71:'9',73:'0',76:'1',78:'5',85:'65',93:'7',94:'0',100:'5',103:'3',107:'4',110:'1',114:'4',121:'2',122:'6',124:'6'}}
BASIC='ًٌٍَُِّْٖۡٗٞ'
EXTRA='ٰٓۢۦۥ'
def source(folder,file,url):
 path=folder/file
 if not path.exists():urllib.request.urlretrieve(url,path)
 if hashlib.sha256(path.read_bytes()).hexdigest()!=HASHES[file]:
  raise ValueError(f"Input changed: {file}. Review contour picks before rebuilding.")
 return path
def get(page,folder):
 f=TTFont(source(folder,'v'+str(page),f'https://raw.githubusercontent.com/nuqayah/qpc-fonts/master/mushaf/QCF_P{page:03d}.TTF'))
 cm=f.getBestCmap();gs=f.getGlyphSet()
 data=source(folder,'old'+str(page),f'https://api.quran.com/api/v4/verses/by_page/{page}?words=true&word_fields=code_v1,v1_page,line_number,text_qpc_hafs&per_page=50&mushaf=1')
 a=[]
 for v in json.load(open(data))['verses']:
  for w in v['words']:
   assert w['v1_page']==page
   code=w['code_v1'].replace(' ','')
   width=sum(f['hmtx'][cm[ord(c)]][0] for c in code)
   path='';boxes=[]
   x=width
   for j,c in enumerate(code):
    name=cm[ord(c)];g=f['glyf'][name];x-=f['hmtx'][name][0]
    pen=SVGPathPen(gs);gs[name].draw(pen);path+=f'<path transform="translate({x})" d="{pen.getCommands()}"/>'
    if w['char_type_name']!='word' or (j and '۞' not in w['text_qpc_hafs']) or ('۞' in w['text_qpc_hafs'] and not j):continue
    co,ends,_=g.getCoordinates(f['glyf']);i=0
    for e in ends:
     xs,ys=zip(*co[i:e+1]);i=e+1
     if max(xs)-min(xs)<100 or max(ys)-min(ys)<85:continue
     boxes.append([x+min(xs),-max(ys),max(xs)-min(xs),max(ys)-min(ys)])
   a.append(dict(id=v['verse_key']+':'+str(w['position']),text=w['text_qpc_hafs'],line=w['line_number'],end=w['char_type_name']!='word',width=width,path=path,boxes=boxes))
 return a
def bounds(boxes):
 x=min(t[0] for t in boxes);y=min(t[1] for t in boxes)
 return [x,y,max(t[0]+t[2] for t in boxes)-x,max(t[1]+t[3] for t in boxes)-y]
def page_data(page,folder):
 data=get(page,folder)
 picks=(HERE/f'picks{page}').read_text().split()
 ws=[t for t in data if not t['end']]
 assert len(ws)==len(picks)==len(set(t['id'] for t in ws))
 for i,(t,row) in enumerate(zip(ws,picks)):
  boxes=t.pop('boxes');t['box']=bounds(boxes);t['marks']=[]
  primary=[s.strip('[]') for s in re.findall(r'\[\w+\]|\w',row)]
  extra=list(EXTRAS[page].get(i,''))
  indices=set()
  for pos,c in enumerate(t['text']):
   if c in BASIC: ids=primary.pop(0)
   elif c in EXTRA: ids=extra.pop(0)
   else:continue
   assert not set(ids).intersection(indices);indices.update(ids)
   box=bounds([boxes[int(n,16)] for n in ids])
   x,y,w,h=box
   if c=='ّ':assert 250<w<500 and 190<h<400
   if c=='ۡ':assert 300<w<520 and 200<h<350
   if c=='ِ':assert -145<y<650 and 400<w<720
   if c=='َ':assert y<=-900 and w>h
   if c=='ُ':assert 450<w<720 and 500<h<720
   if c=='ٰ':assert w<300 and h>300
   if c=='ٓ':assert w>420 and h<400
   t['marks'].append([pos,*box])
  assert not primary and not extra
  for c in 'َُِۡ':
   order=[x+w/2 for pos,x,y,w,h in t['marks'] if t['text'][pos]==c]
   assert order==sorted(order,reverse=True)
 for i,t in enumerate(data):
  if t['end']:
   del t['boxes'];continue
  t['last']=i+1==len(data) or data[i+1]['end']
 for line in range(1,16):
  row=[t for t in data if t['line']==line]
  total=sum(t['width'] for t in row)
  assert 28000<total<30500
  cursor=total
  for t in row:
   cursor-=t['width'];t['x']=cursor;t['y']=2650+(line-1)*3450;t['total']=total
 print(page,len(ws),'words',sum(len(t["marks"]) for t in ws),'selectable marks',sum(c in BASIC for t in ws for c in t['text']),'basic')
 return data
if __name__=='__main__':
 cache=Path(sys.argv[1]);cache.mkdir(exist_ok=True)
 for p in (381,484):
  data=page_data(p,cache)
  Path(f'dist/{p}.json').write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')))
