"""Produce the private review queue, per-page counts and export of proposals."""
import sys,json,csv,hashlib,random,collections,zipfile
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from prepare import BASIC,EXTRA
root=Path(sys.argv[1])
audit=root/'audit';audit.mkdir(exist_ok=True)
qdir=Path('dist/check');qdir.mkdir(exist_ok=True)
special='ۭ۪ۧ۠ۤ۬ۨ'
suras=['']+[v['name_arabic'] for v in json.loads((root/'suras.json').read_text())['chapters']]
keys={};summary=[];queue=[];ids=set();rare=collections.Counter();flags=collections.Counter()
# In these QPC V1 outlines the superscript alif and maddah are drawn
# with one continuous contour. Keep both Unicode offsets in backups.
fused=json.loads(Path(__file__).with_name('alif-contours.json').read_text())
def use_fused_alif(w):
 k,digest=fused.pop(w['id'])
 assert hashlib.sha256(w['d'].encode()).hexdigest().startswith(digest)
 x,y,b,h=w['boxes'][k]
 pos=w['text'].index('ٰٓ')
 # These auxiliary sub-boxes are only used for fine tuning individual parts.
 # Their union is the exact box of the printed outline.
 pair={pos:[x+round(.38*b),y+round(.34*h),round(.28*b),h-round(.34*h)],
       pos+1:[x,y,b,round(.46*h)]}
 # Reassign neighboring marks after removing the combined contour, so
 # the matcher no longer borrows a nearby vowel or letter to fill the gap.
 available=collections.defaultdict(list)
 for j,kind in enumerate(w['pred']):
  if j==k or kind=='-':continue
  if w['id']=='14:13:12' and j==2:kind='َ'
  available[kind].append(w['boxes'][j])
 for rows in available.values():rows.sort(key=lambda a:a[0]+a[2]/2)
 result=[]
 for m in w['marks']:
  i=m[0];kind=w['text'][i]
  if i in pair:box=pair[i]
  elif w['id']=='66:6:12' and kind=='ٌ':box=available['ُ'].pop()
  else:box=available[kind].pop()
  result.append([i]+box)
 assert not any(available.values()),w['id']
 w['marks']=result
def word_box(w):
 b=w['boxes']
 return [min(g[j] for g in b) for j in (0,1)]+[max(g[j]+g[j+2] for g in b) for j in (0,1)]
def combined(w,key):
 # Three entries span two printed words. The baseline matched the first glyph only.
 f=TTFont(root/('v'+str(w['p'])));cm=f.getBestCmap();gs=f.getGlyphSet()
 name=cm[ord(key['code_v1'].replace(' ','')[1])]
 adv=f['hmtx'][name][0];pen=SVGPathPen(gs);gs[name].draw(pen)
 for m in w['marks']:
  if len(m)==5:m[1]+=adv
 for b in w['boxes']:b[0]+=adv
 g=f['glyf'][name];w['boxes'].append([g.xMin,-g.yMax,g.xMax-g.xMin,g.yMax-g.yMin])
 w['second']=[adv,pen.getCommands()]
 w['marks']=[m if m[0]<w['text'].find(' ') else [m[0]] for m in w['marks']]
def serial(x):return json.dumps(x,ensure_ascii=False,separators=(',',':'))
def csvwrite(name,head,rows):
 with (audit/name).open('w',encoding='utf-8-sig',newline='') as file:
  writer=csv.writer(file);writer.writerow(head);writer.writerows(rows)
fp=(audit/'positions.jsonl').open('w')
stats=collections.Counter()
for p in range(1,605):
 words=json.loads((root/'raw'/f'{p}.json').read_text()); pg=json.loads((root/f'words{p}').read_text())
 ref={a['key']:a for a in pg};review=[]
 assert len(words)==sum(v['char_type_name']=='word' for v in pg)
 sample=random.Random(12781+p).choice([w['id'] for w in words if w['pass'] and not any(c in special for c in w['text'])])
 for w in words:
  assert w['id'] not in ids and w['p']==p and w['text']==ref[w['id']]['text_qpc_hafs']
  ids.add(w['id'])
  if w['id'] in ('2:181:3','8:6:4','37:130:3'):combined(w,ref[w['id']])
  if w['id'] in fused:use_fused_alif(w)
  standard=w['pass']
  idx=[j for j,c in enumerate(w['text']) if c in special]
  group='flag' if not standard else 'rare' if idx else 'sample' if w['id']==sample else 'pass'
  if not standard:flags.update([(w['miss'],w['extra'])])
  if idx: rare.update([w['text'][j] for j in idx])
  stats[group]+=1
  stats['targets']+=len(w['marks'])
  if not standard and any(len(m)<5 for m in w['marks']):stats['missing']+=1
  if not standard and not w['marks']:stats['empty']+=1
  data=dict(id=w['id'],page=p,line=w['l'],text=w['text'],queue=group,marks=w['marks'],extraSigns=idx)
  fp.write(serial(data)+'\n')
  if group=='pass':continue
  # In this specific QPC text the 26 U+06E4 codes mark sajdah words.
  # They stay in the inventory but the overline is not a vowel target.
  data['marks']=sorted(data['marks']+[[j] for j in idx if w['text'][j]!='ۤ']); data['box']=word_box(w);data['d']=w['d']
  if 'second' in w:data['second']=w['second']
  chapter,verse,pos=map(int,w['id'].split(':'))
  keys[w['id']]=[p,group,[m[0] for m in data['marks']]]
  review.append(data)
  queue.append([p,w['l'],suras[chapter],chapter,verse,pos,w['text'],group,len(data['marks']),sum(len(m)<5 for m in data['marks']),w['id']])
 n=sum(w['queue']=='flag' for w in review);s=sum(w['queue']=='rare' for w in review)
 summary.append([p,len(words),len(words)-n,n,s])
 (qdir/f'{p}.json').write_text(serial(review))
fp.close()
print(stats,rare,flags.most_common(8))
csvwrite('pages.csv',['Page','Words','Count check passed','Flagged','Additional rare signs (words)'],summary)
csvwrite('queue.csv',['Page','Line','Surah','Surah number','Ayah','Position','Word','Queue','Targets','Unplaced','Reference'],queue)
assert not fused and len(ids)==77429 and len(queue)==2491 and len(summary)==604
(qdir/'index.json').write_text(serial(dict(suras=suras,pages=summary,stats=stats,keys=keys)))
print(len({row[6] for row in queue if row[7]=='flag'}),sum(1 for a in summary if a[3]+a[4]>0),sum(1 for a in summary if not a[3]))
