import json,re
from pathlib import Path
import numpy as np
from scipy.spatial.distance import cdist
from fontTools.svgLib.path import parse_path
from fontTools.pens.recordingPen import RecordingPen

def contours(d):
 for s in re.findall('M[^Z]+Z',d):
  pen=RecordingPen();parse_path(s,pen)
  coords=np.array([(x,-y) for op,points in pen.value for (x,y) in points])
  l,t=coords.min(0);w,h=coords.max(0)-[l,t]
  if w<220 or w>850 or h<280 or h>900 or t>-480:continue
  yield np.array([l,t,w,h],int), (coords-[l,t])/[w,h]
def candidate(t,ref):
 if 'ٌ' not in t['text']:return
 cs=list(contours(t["d"]))
 def score(v,p):
  d=cdist(v,p)
  return np.sqrt(np.mean(np.r_[d.min(axis=0),d.min(axis=1)]**2))
 best=999;rect=None
 for i,(a,af) in enumerate(cs):
  x,y,w,h=a
  for j,(b,bf) in enumerate(cs):
   if i==j:continue
   u,v,r,s=b
   if not (0<v-y<560 and -.22<(x-u)/w<.56 and .52<r/w<1.8 and .5<s/h<1.8 and u<2100):continue
   box=[int(min(x,u)),int(y),int(max(x+w,u+r)-min(x,u)),int(max(y+h,v+s)-y)]
   if not (340<box[2]<865 and 490<box[3]<1110):continue
   k=max(score(af,ref[0]),score(bf,ref[1]))
   if k<best:best=k;rect=box
 return best,rect
def repair(rows):
 # In 2:10:8 the two printed pieces are a small arc and a damma.
 # Fit both normalized contours together. Keep the previous guess when
 # there is no close match, and never override a human decision.
 template=next(t for t in rows if t['id']=='2:10:8')
 ref=[f for b,f in contours(template['d']) if b[0] in (804,727)]
 assert len(ref)==2
 changed=0
 for t in rows:
  for m in t['marks']:
   if len(m)!=5 or t['text'][m[0]]!='ٌ' or (m[3]<=1180 and m[4]<=1150):continue
   error,box=candidate(t,ref)
   if error<.09:
    m[1:]=box
    changed+=1
 return changed
if __name__=='__main__':
 pages=[Path('dist/check')/f'{p}.json' for p in range(1,605)]
 data=[json.loads(p.read_text()) for p in pages]
 print('Updated',repair([t for page in data for t in page]),'dammatan proposals')
 for path,rows in zip(pages,data):
  path.write_text(json.dumps(rows,ensure_ascii=False,separators=(',',':')))
