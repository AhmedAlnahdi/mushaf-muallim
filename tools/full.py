"""Run the original two-page classifier across QPC V1 in reading order."""
from probe import *
from concurrent.futures import ProcessPoolExecutor
import traceback,os
import scipy.optimize as so
folder=Path(sys.argv[1])
out=folder/'raw';out.mkdir(exist_ok=True)
labels=[];features=[]
for p in [381,484]:
 for t in collect(p,folder):
  for j,v in enumerate(t["features"]):
   labels.append(t['targets'].get(j,(None,'-'))[1]);features.append(v)
features=np.asarray(features)
labels=np.asarray(labels)
classes={c:np.where(labels==c)[0] for c in set(labels)}
def run(p):
 try:
  f=TTFont(folder/f'v{p}');cm=f.getBestCmap();gs=f.getGlyphSet()
  ws=json.loads((folder/f'words{p}').read_text())
  rows=[];a=[];off=0
  for w in ws:
   if w['char_type_name']!='word':continue
   text=w['text_qpc_hafs']; code=w['code_v1'].replace(' ','')
   t={'id':w['key'],'text':text,'l':w['line_number'],'p':p}
   rows.append(t)
   if not code or not all(ord(c) in cm for c in code):
    t['error']='missing';continue
   ch=code[-1] if '۞' in text else code[0]
   g=cm[ord(ch)];gl=f['glyf'][g]
   pen=SVGPathPen(gs);gs[g].draw(pen)
   t['d']=pen.getCommands();t['width']=f['hmtx'][g][0]
   co,ends,_=gl.getCoordinates(f['glyf']);start=0
   boxes=t['boxes']=[]
   for end in ends:
    xs,ys=zip(*co[start:end+1]);start=end+1
    if max(xs)-min(xs)<100 or max(ys)-min(ys)<85:continue
    boxes.append([min(xs),-max(ys),max(xs)-min(xs),max(ys)-min(ys)])
    a.append(feature(xs,ys))
  dists=cdist(a,features);matches=labels[dists.argmin(axis=1)]
  for t in rows:
   if 'error' in t:continue
   n=len(t['boxes']);pred=list(matches[off:off+n])
   t['pred']=''.join(pred)
   want=[c for c in t['text'] if c in BASIC+EXTRA]
   seq=''.join(parts(c) for c in want)
   expected=Counter(seq)
   got=Counter(c for c in pred if c!='-')
   t['pass']=bool(want and got==expected)
   if not t['pass']:
    t['miss']=''.join((expected-got).elements())
    t['extra']=''.join((got-expected).elements())
   proposed=defaultdict(list)
   if n and seq:
    if t['pass']:
     for j,c in enumerate(pred):proposed[c].append(j)
    else:
     costs=np.array([dists[off:off+n][:,classes[c]].min(axis=1) for c in seq])
     row,col=so.linear_sum_assignment(costs)
     for k,j in zip(row,col):
      if costs[k,j]<1.5:proposed[seq[k]].append(int(j))
    for indices in proposed.values():indices.sort(key=lambda j:-(t['boxes'][j][0]+t['boxes'][j][2]/2))
   t['marks']=[]
   for pos,c in enumerate(t['text']):
    if c not in BASIC+EXTRA: continue
    ids=[proposed[tok].pop(0) for tok in parts(c) if proposed[tok]]
    t['marks'].append([pos]+(bounds([t['boxes'][k] for k in ids]) if len(ids)==len(parts(c)) else []))
   off+=n
  assert off==len(a)
  (out/f'{p}.json').write_text(json.dumps(rows,ensure_ascii=False,separators=(',',':')))
  return (p,len(rows),sum(t.get('pass',False) for t in rows))
 except Exception:
  return(p,traceback.format_exc())
if __name__=='__main__':
 with ProcessPoolExecutor(6) as pool:
  for result in pool.map(run,[p for p in range(1,605) if not (out/f'{p}.json').exists()]):
   print(*result,flush=True)
