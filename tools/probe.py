"""Estimate automation potential. Only compares predicted contour indices with
the reviewed indices on the OTHER sample page. A count match is not a proof.
This prototype never writes predictions to the served page data.
Requires numpy, scipy and fonttools, run from repository root.
"""
from prepare import *
from collections import Counter,defaultdict
from scipy.spatial.distance import cdist
import numpy as np

def feature(x,y):
    x=np.array(x,float);y=np.array(y,float)
    w=x.max()-x.min();h=y.max()-y.min()
    attrs=[np.log(w),np.log(h),y.mean()/860]
    xy=np.column_stack([(x-x.min())/w,(y-y.min())/h])
    xy=np.vstack([xy,xy[0]])
    d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(xy,axis=0),axis=1))]
    pts=np.linspace(0,d[-1],72,endpoint=False)
    curve=np.array([np.interp(pts,d,z) for z in xy.T]).T
    grid=np.array([(i/7,j/7) for i in range(8) for j in range(8)])
    return np.r_[attrs,cdist(grid,curve).min(axis=1)]

def parts(c):
    return {'ٗ':'ََ','ً':'ََ','ٌ':'ُُ','ٞ':'ُُ','ٖ':'ِِ','ٍ':'ِِ'}.get(c,c)

def collect(p,folder):
    ws=[t for t in get(p,folder) if not t['end']]
    f=TTFont(folder/('v'+str(p)));cm=f.getBestCmap()
    data=json.load(open(folder/('old'+str(p))))
    letters=[w['code_v1'].replace(' ','') for v in data['verses'] for w in v['words'] if w['char_type_name']=='word']
    truth=p in EXTRAS
    if truth:picks=(HERE/f'picks{p}').read_text().split()
    for i,(w,chars) in enumerate(zip(ws,letters)):
        w['expected']=[c for c in w["text"] if c in BASIC+EXTRA]
        w['features']=[];w['targets']={}
        if truth:
            a=[s.strip('[]') for s in re.findall(r'\[\w+\]|\w',picks[i])]
            b=list(EXTRAS[p].get(i,''))
            for j,c in enumerate(w['expected']):
                ix=a.pop(0) if c in BASIC else b.pop(0)
                for v in ix:w['targets'][int(v,16)]=(j,parts(c)[0])
        ch=chars[-1] if '۞' in w['text'] else chars[0]
        co,ends,_=f['glyf'][cm[ord(ch)]].getCoordinates(f['glyf'])
        start=0
        for end in ends:
            xs,ys=zip(*co[start:end+1]);start=end+1
            if max(xs)-min(xs)<100 or max(ys)-min(ys)<85:continue
            w['features'].append(feature(xs,ys))
        assert len(w['features'])==len(w['boxes'])
    return ws

def probe(train,ws):
    labels=[];features=[]
    for t in train:
        for j,v in enumerate(t['features']):
            labels.append(t['targets'].get(j,(None,'-'))[1]);features.append(v)
    passed=0;correct=0;accepted_marks=0;total=0;exact=0;review=[]
    for w in ws:
        want=w['expected']
        total+=len(want)
        expected=Counter(''.join(parts(c) for c in want))
        if not w['features']:continue
        predicted=[labels[j] for j in cdist(w['features'],features).argmin(axis=1)]
        pred=defaultdict(list)
        for j,c in enumerate(predicted):
            if c!='-':pred[c].append(j)
        if not want or {k:len(v) for k,v in pred.items()}!=expected:
            review.append(w['id']);continue
        for v in pred.values():v.sort(key=lambda j:-(w['boxes'][j][0]+w['boxes'][j][2]/2))
        passed+=1;accepted_marks+=len(want)
        ok=True
        for j,c in enumerate(want):
            got={pred[letter].pop(0) for letter in parts(c)}
            if got=={k for k,v in w['targets'].items() if j==v[0]}:correct+=1
            else:ok=False
        exact+=int(ok)
    print('matches expected counts',passed,'/',len(ws),'words,',accepted_marks,'/',total,'marks. Flagged:',len(review))
    if any(w['targets'] for w in ws):print('matches manual labels among passing words',exact,'/',passed,'words,',correct,'/',accepted_marks,'marks.')
if __name__=='__main__':
    folder=Path(sys.argv[1]); data={p:collect(p,folder) for p in (381,484,3,255,599)}
    for p in data:
        print('Page',p);probe([w for k in [381,484] if k!=p for w in data[k]],data[p])
