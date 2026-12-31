#!/usr/bin/env python3
"""Naturalne mapy Królestw: official GUGiK 2026 BDOO (derived from BDOT10k 2025) + NMT.
Dependencies: Python 3.10+, Pillow, NumPy, lxml; curl executable. Network only to public GUGiK endpoints.
Usage: python krolestwa-mapy-naturalne.py --coverage-dir gospodarka/geography-coverage --maps-manifest gospodarka/maps.json --output-dir /path/to/generated --work-dir /path/to/cache
Output contains 16 regional JSON + 16 WebP. Never writes into input coverage-dir. No publication.
"""
import argparse,collections,concurrent.futures,gc,io,json,math,pathlib,re,subprocess,sys,time,urllib.parse,urllib.request,zipfile
from lxml import etree
from PIL import Image,ImageDraw,ImageFilter
import numpy as np
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--coverage-dir',required=True,type=pathlib.Path,help='Existing regional JSON with PRG bboxes and paths')
parser.add_argument('--maps-manifest',required=True,type=pathlib.Path,help='Original four detailed maps manifest')
parser.add_argument('--output-dir',required=True,type=pathlib.Path,help='New separate output folder')
parser.add_argument('--work-dir',required=True,type=pathlib.Path,help='Download and generated intermediate cache')
parser.add_argument('--reuse-downloads',action='store_true',help='Reuse complete cached GUGiK archives/relief if present')
args=parser.parse_args();P=args.work_dir.resolve();src=args.coverage_dir.resolve();OUT=args.output_dir.resolve()
if src==OUT:parser.error('Output directory must differ from coverage-dir')
P.mkdir(parents=True,exist_ok=True);OUT.mkdir(parents=True,exist_ok=True)
codes=sorted(f.stem for f in src.glob('*.json') if re.fullmatch(r'\d{2}',f.stem));assert len(codes)==16
RES=100.;X0=100000.;Y0=850000.

def fetch_archive(code):
 p=P/(code+'.zip');good=False
 if args.reuse_downloads and p.exists():
  try:
   with zipfile.ZipFile(p) as z:good=bool(z.namelist())
  except:pass
 if not good:
  u='https://opendata.geoportal.gov.pl/bdoo/2026/PL.PZGiK.201.'+code+'.zip';p2=p.with_suffix('.tmp');subprocess.run(['curl','-sL','--retry','2','--max-time','150',u,'-o',str(p2)],check=True)
  with zipfile.ZipFile(p2) as z: assert z.namelist()
  p2.replace(p)
 print(code,'zip',p.stat().st_size,flush=True)
 return code

def extent(code):
 x=json.load(open(src/(code+'.json')));v=list(x['counties'].values())+list(x['gminas'].values());b=[min(c['bbox'][0] for c in v),min(c['bbox'][1] for c in v),max(c['bbox'][2] for c in v),max(c['bbox'][3] for c in v)]; px=(math.floor((b[0]-X0)/RES),math.floor((Y0-b[3])/RES),math.ceil((b[2]-X0)/RES),math.ceil((Y0-b[1])/RES)); bb=[X0+px[0]*RES,Y0-px[3]*RES,X0+px[2]*RES,Y0-px[1]*RES];return x,bb,px

def fetch_relief(code):
 x,b,px=extent(code);w=px[2]-px[0];h=px[3]-px[1];width=min(1400,w);height=round(width*h/w);u='https://mapy.geoportal.gov.pl/wss/service/PZGIK/NMT/GRID1/WMS/ShadedRelief?'+urllib.parse.urlencode({'VERSION':'1.1.1','SERVICE':'WMS','REQUEST':'GetMap','SRS':'EPSG:2180','BBOX':','.join(map(str,b)),'WIDTH':width,'HEIGHT':height,'LAYERS':'Raster','STYLES':'','FORMAT':'image/png','TRANSPARENT':'FALSE'});p=P/(code+'-relief.png')
 if args.reuse_downloads and p.exists():
  try:
   cached=Image.open(p);assert cached.size==(width,height);return code
  except (OSError,AssertionError):pass
 for n in range(3):
  try:
   with urllib.request.urlopen(u,timeout=60) as r:d=r.read()
   im=Image.open(io.BytesIO(d)).convert('L');assert im.size==(width,height);assert len(im.getcolors(256))>30;im.save(p);print(code,'NMT',im.size,p.stat().st_size,flush=True);return code
  except Exception as e:print(code,'retry NMT',str(e),flush=True);time.sleep(1)
 raise RuntimeError(code)

W=8000;H=8000;G='{http://www.opengis.net/gml/3.2}';O='{urn:gugik:specyfikacje:gmlas:bazaDanychObiektowTopograficznych10k:2.0}'
# Whole country grid: 100 m pixels; origin EPSG2180 easting100 km northing850 km. All regional view extents enclosed.
assert all(extent(c)[2][2]<=W and extent(c)[2][3]<=H for c in codes)
PALETTE={0:(234,221,182),1:(231,208,139),2:(211,208,158),3:(119,153,100),4:(188,159,148),5:(91,161,190),6:(201,192,159),7:(175,192,151)}
# BDOO classes generalized from genuine BDOT10k. PTZB is built-up generic, not industrial. PTTR kind explicit arable vs grass; no extrapolated crop type.
LAYER_SPECS={1:('PTTR',lambda f:f.findtext(O+'rodzaj')=='uprawa na gruntach ornych'),2:('PTTR',lambda f:f.findtext(O+'rodzaj')!='uprawa na gruntach ornych'),3:('PTLZ',lambda f:True),4:('PTZB',lambda f:True),5:('PTWP',lambda f:True),6:('PTGN',lambda f:True),7:('PTUT',lambda f:True)}
count=collections.Counter();sources=collections.defaultdict(list)
def features(code,layer):
 p=P/(code+'.zip');assert p.exists(),str(p)
 with zipfile.ZipFile(p) as z:
  name=next((x for x in z.namelist() if f'OT_{layer}_' in x),None)
  if name is None:return
  with z.open(name) as f:
   for e,el in etree.iterparse(f,events=('end',),tag=G+'featureMember',huge_tree=True):
    if len(el):yield el[0]
    el.clear()
    while el.getprevious() is not None: del el.getparent()[0]
def coords(el):
 q=el.find('.//'+G+'posList')
 if q is None or not q.text:return []
 arr=np.fromstring(q.text,sep=' ',dtype=np.float64)
 if len(arr)%2:raise ValueError('bad coords')
 arr=arr.reshape((-1,2));
 if not (np.all(np.isfinite(arr)) and arr[:,0].min()>-50000 and arr[:,0].max()<1000000 and arr[:,1].min()>-50000 and arr[:,1].max()<1000000):raise ValueError('unexpected coordinates')
 return list(zip(np.round((arr[:,0]-X0)/RES).astype(int).tolist(),np.round((Y0-arr[:,1])/RES).astype(int).tolist()))
def paint_poly(f,draw):
 c=0
 for p in f.iter(G+'Polygon'):
  outer=p.find(G+'exterior');a=coords(outer) if outer is not None else []
  if len(set(a))<3:continue
  draw.polygon(a,fill=255);c+=1
  for hole in p.findall(G+'interior'):
   aa=coords(hole)
   if len(set(aa))>=3:draw.polygon(aa,fill=0)
 return c

def global_masks():
 cls=Image.new('L',(W,H),0)
 # Paint natural classes in deterministic order; water drawn last for visible river/lake boundaries.
 for clsid in (1,2,6,7,3,4,5):
  layer,match=LAYER_SPECS[clsid];mask=Image.new('L',(W,H));draw=ImageDraw.Draw(mask)
  for code in codes:
   n=0
   for f in features(code,layer):
    if match(f):n+=paint_poly(f,draw)
   count[layer+':'+str(clsid)]+=n;sources[code].append((layer,clsid,n))
  cls.paste(clsid,(0,0),mask);del draw,mask;gc.collect();print('class',clsid,layer,count[layer+':'+str(clsid)],flush=True)
 roads=Image.new('L',(W,H));rd=ImageDraw.Draw(roads);rivers=Image.new('L',(W,H));rv=ImageDraw.Draw(rivers)
 keep={'autostrada','droga ekspresowa','droga główna ruchu przyśpieszonego','droga główna'}
 for code in codes:
  n=0
  for f in features(code,'SKDR'):
   if f.findtext(O+'klasaDrogi') not in keep:continue
   for l in f.iter(G+'LineStringSegment'):
    a=coords(l)
    if len(a)>1:rd.line(a,fill=255,width=1);n+=1
  count['roads']+=n
  n=0
  for f in features(code,'SWRS'):
   for l in f.iter(G+'LineStringSegment'):
    a=coords(l)
    if len(a)>1:rv.line(a,fill=255,width=1);n+=1
  count['rivers']+=n
 print('lines',count['roads'],count['rivers'],flush=True)
 cls.save(P/'classes.png');roads.save(P/'roads.png');rivers.save(P/'rivers.png');(P/'class-audit.json').write_text(json.dumps({'counts':count,'regions':sources},ensure_ascii=False));return cls,roads,rivers

def normalize_rings(path):
 # Existing PRG geometry Mx,yLx,y...Z; holes may exist; use even-odd mask via XOR per path ring.
 for match in re.findall(r'M([^Z]+)Z',path):
  a=[tuple(map(int,p)) for p in re.findall(r'(-?\d+),(-?\d+)',match)]
  if len(a)>2:yield a

def rec_points(rec,raw,bb):
 box=rec['bbox']; dx=box[2]-box[0];dy=box[3]-box[1]; b=(round((box[0]-bb[0])/RES),round((bb[3]-box[3])/RES),round((box[2]-bb[0])/RES),round((bb[3]-box[1])/RES));
 if b[2]<=b[0] or b[3]<=b[1]:return {}
 # Resample real class grid to standard view width/height preserving nearest-neighbor categories.
 arr=np.asarray(raw.crop(b).resize((870,725),Image.Resampling.NEAREST));mask=np.zeros((725,870),dtype=bool)
 for ring in normalize_rings(rec['path']):
  a=Image.new('1',(870,725));ImageDraw.Draw(a).polygon(ring,fill=1);mask^=np.asarray(a,dtype=bool)
 if not mask.any():return {}
 # Require point well inside boundary and class; choose most homogeneous patch, prefer separation from other landmarks.
 inside=np.asarray(Image.fromarray((mask*255).astype('uint8')).filter(ImageFilter.MinFilter(13)))>0
 out={};used=[]
 for label,cl in [('tartak',3),('farma',1)]:
  valid=(arr==cl)&inside
  if not valid.any():continue
  density=np.asarray(Image.fromarray((valid*255).astype('uint8')).filter(ImageFilter.GaussianBlur(radius=8)))
  yy,xx=np.where(valid);scores=density[yy,xx].astype(float)
  if used:
   near=np.min(np.stack([np.hypot(xx-x,yy-y) for x,y in used]),axis=0);scores+=25*np.minimum(near/150,1);scores[near<55]=-1
  if scores.max()<10:continue
  i=int(scores.argmax());a=[int(xx[i]),int(yy[i])];used.append(a);out[label]=a
 return out

def main():
 cls,roads,rivers=global_masks()
 lut=np.array([PALETTE[i] for i in range(len(PALETTE))],dtype='float32')
 for code in codes:
  x,bb,px=extent(code);raw=cls.crop(px);arr=np.array(raw);base=lut[arr];ww,hh=raw.size
  # Actual mapped roads are deliberately quiet, not dense labels.
  rr=np.array(roads.crop(px),dtype='float32')/255*.40;base=base*(1-rr[:,:,None])+np.array([164,133,98],dtype='float32')*rr[:,:,None]
  rw=np.array(rivers.crop(px),dtype='float32')/255*.45;base=base*(1-rw[:,:,None])+np.array([91,161,190],dtype='float32')*rw[:,:,None]
  p=P/(code+'-relief.png');assert p.exists(),str(p);rel=np.array(Image.open(p).convert('L').resize((ww,hh),Image.Resampling.LANCZOS),dtype='float32');shade=np.clip((rel-180)/255*.54+1,.73,1.19);shade[(rel==0)|(rel==255)]=1 # extents outside DEM may be unobserved, no false hillshade
  base=np.clip(base*shade[:,:,None],0,255).astype('uint8');im=Image.fromarray(base);filename=code+'.webp';im.save(OUT/filename,quality=84,method=5)
  x.pop('fallback',None);x['overview']={'bbox':bb,'width':ww,'height':hh,'image':'gospodarka/geography-coverage/'+filename,'source':'GUGiK BDOO 2026 (uogólnienie BDOT10k 2025) + rzeczywiste cieniowanie NMT; autorska kompozycja bez etykiet, 100 m/piksel.','date':'2026-12-31','projection':'EPSG:2180','style':'natural-pszczyński-v5','palette':{'forest':'#779964','water':'#5ba1be','arable':'#e7d08b','grass':'#d3d09e','built':'#bc9f94','other':'#eaddb6'}}
  # County points based on explicit classes, no fabrication for absent data (do not claim a real facility).
  pts=0
  for id,rec in x['counties'].items():
   rec.pop('points',None);rec.pop('landPoints',None);rec.pop('originalPoints',None);p=rec_points(rec,raw,bb)
   if p:rec['points']=p;pts+=1
  (OUT/(code+'.json')).write_text(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n');print(code,ww,hh,'bytes',(OUT/filename).stat().st_size,'counties with points',pts,'classes',dict(collections.Counter(arr.ravel())),flush=True)

def validate_class_anchors():
 ref=Image.open(P/'classes.png');counts=collections.Counter();bytes_=0
 for code in codes:
  p=OUT/(code+'.json');x=json.loads(p.read_text());prior=json.loads((src/(code+'.json')).read_text());o=x['overview'];im=Image.open(OUT/(code+'.webp'));assert im.size==(o['width'],o['height']);assert len(im.resize((300,300)).getcolors(999999))>100;assert 'BDOO' in o['source'] and 'NMT' in o['source'] and 'CORINE' not in o['source'];bytes_+=(OUT/(code+'.webp')).stat().st_size
  for group in ('counties','gminas'):
   assert set(x[group])==set(prior[group]);
   for k,v in x[group].items():
    bb=v['bbox'];b=o['bbox'];assert bb[0]>=b[0] and bb[1]>=b[1] and bb[2]<=b[2] and bb[3]<=b[3],k;assert v['bbox']==prior[group][k]['bbox'] and v['path']==prior[group][k]['path'];counts[group]+=1
    if not v.get('points'):continue
    mask=np.zeros((725,870),dtype=bool)
    for match in re.findall(r'M([^Z]+)Z',v['path']):
     a=[tuple(map(int,p)) for p in re.findall(r'(-?\d+),(-?\d+)',match)]
     if len(a)>2:
      m=Image.new('1',(870,725));ImageDraw.Draw(m).polygon(a,fill=1);mask^=np.asarray(m,dtype=bool)
    valid={}
    for name,(xx,yy) in v['points'].items():
     assert 0<=xx<870 and 0<=yy<725 and mask[yy,xx],(k,name)
     e=bb[0]+xx/870*(bb[2]-bb[0]); n=bb[3]-yy/725*(bb[3]-bb[1]); px=int((e-X0)/RES);py=int((Y0-n)/RES);cl=3 if name=='tartak' else 1
     if ref.getpixel((px,py))==cl:valid[name]=[xx,yy];counts[name]+=1
     else:counts['rejected-offset']+=1
    if valid:v['points']=valid
    else:v.pop('points',None)
  p.write_text(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n')
 assert counts['counties']==380 and counts['gminas']==2479;print('PASS',counts,'image bytes',bytes_)

def add_land_candidates():
 cls=np.asarray(Image.open(P/'classes.png'));rivers=np.asarray(Image.open(P/'rivers.png')); water=Image.fromarray(((cls==5)|(rivers>0)).astype('uint8')*255);buffer=np.asarray(water.filter(ImageFilter.MaxFilter(3)))>0
 S=5; W=174;H=145
 counts=collections.Counter();nvec=[]
 def contour(v):
  mask=np.zeros((H,W),dtype=bool)
  for match in re.findall(r'M([^Z]+)Z',v['path']):
   a=[(float(x)/S,float(y)/S) for x,y in re.findall(r'(-?\d+),(-?\d+)',match)]
   if len(a)>2:
    m=Image.new('1',(W,H));ImageDraw.Draw(m).polygon(a,fill=1);mask^=np.asarray(m,dtype=bool)
  return mask

 def candidates(v):
  bb=v['bbox'];mask=contour(v);inner=np.asarray(Image.fromarray((mask*255).astype('uint8')).filter(ImageFilter.MinFilter(5)))>0
  def grid(step,margin,buf):
   yy,xx=np.meshgrid(np.arange(step//2,725,step),np.arange(step//2,870,step),indexing='ij');a=np.column_stack((xx.ravel(),yy.ravel()));a=a[margin[a[:,1]//S,a[:,0]//S]]
   if not len(a):return a
   ex=bb[0]+a[:,0]/870*(bb[2]-bb[0]);ny=bb[3]-a[:,1]/725*(bb[3]-bb[1]);px=((ex-X0)/RES).astype(int);py=((Y0-ny)/RES).astype(int);classes=cls[py,px];good=np.isin(classes,[1,2,3,4,6,7]) & (rivers[py,px]==0)
   if buf:good&=~buffer[py,px]
   return a[good]
  a=grid(32,inner,True)
  if len(a)<65:a=grid(20,inner,True)
  if len(a)<25:a=grid(15,inner,False)
  if len(a)<12:a=grid(12,mask,False)
  if len(a)>120:
   # Select evenly-spread candidates using deterministic farthest-point sampling, not random.
   a=a.astype(np.int32);i=int(np.argmin(np.sum((a-[435,362])**2,axis=1)));sel=[i];d=np.sum((a-a[i])**2,axis=1).astype(float)
   for _ in range(119):
    i=int(d.argmax());sel.append(i);d=np.minimum(d,np.sum((a-a[i])**2,axis=1));d[sel]=-1
   a=a[sel]
  return a.astype(int).tolist()
 for code in codes:
  p=OUT/(code+'.json');x=json.loads(p.read_text());
  for group in ('counties','gminas'):
   for k,v in x[group].items():
    a=candidates(v);v['landPoints']=a;counts[group]+=1;counts['points']+=len(a);nvec.append((len(a),k))
  p.write_text(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n');print(code,'land points',sum(len(v['landPoints']) for group in ('counties','gminas') for v in x[group].values()),flush=True)
 print('counts',counts,'lowest',sorted(nvec)[:20],flush=True)

def validate_land_candidates():
 cls=np.asarray(Image.open(P/'classes.png'));rivers=np.asarray(Image.open(P/'rivers.png'));orig=json.loads(args.maps_manifest.read_text())['counties'];counts=collections.Counter();mins=[]
 def inside(path,a):
  ok=np.zeros(len(a),dtype=bool)
  if not len(a):return ok
  x=a[:,0].astype(float);y=a[:,1].astype(float)
  for match in re.findall(r'M([^Z]+)Z',path):
   ring=[tuple(map(float,p)) for p in re.findall(r'(-?\d+),(-?\d+)',match)]
   if len(ring)<3:continue
   q=np.zeros(len(a),dtype=bool);j=len(ring)-1
   for i,(xi,yi) in enumerate(ring):
    xj,yj=ring[j]
    if yi!=yj:q^=((yi>y)!=(yj>y)) & (x < (xj-xi)*(y-yi)/(yj-yi)+xi)
    j=i
   ok^=q
  return ok
 def valid(v,a):
  a=np.asarray(a,dtype=int).reshape((-1,2));
  if not len(a):return a
  bb=v['bbox']; ex=bb[0]+a[:,0]/870*(bb[2]-bb[0]);ny=bb[3]-a[:,1]/725*(bb[3]-bb[1]);px=((ex-X0)/RES).astype(int);py=((Y0-ny)/RES).astype(int);good=np.isin(cls[py,px],[1,2,3,4,6,7])&(rivers[py,px]==0)&inside(v['path'],a);return a[good]
 for code in codes:
  p=OUT/(code+'.json');x=json.loads(p.read_text());
  for group in ('counties','gminas'):
   for k,v in x[group].items():
    a=v.get('landPoints',[]);a0=len(a);a=valid(v,a).tolist();counts['discarded']+=a0-len(a)
    points={}
    for name,pt in v.get('points',{}).items():
     arr=valid(v,[pt])
     if len(arr):points[name]=pt;counts['classPoints']+=1
    if points:v['points']=points
    elif 'points' in v:v.pop('points')
    anchor={}
    if group=='counties' and k in orig:
     m=orig[k];b=m['bbox'];bb=v['bbox']
     for name,(xx,yy) in m['points'].items():
      ex=b[0]+xx/m['width']*(b[2]-b[0]);ny=b[3]-yy/m['height']*(b[3]-b[1]);pt=[round((ex-bb[0])/(bb[2]-bb[0])*870),round((bb[3]-ny)/(bb[3]-bb[1])*725)]
      if len(valid(v,[pt])):anchor[name]=pt;counts['originalPoints']+=1
      else:counts['originalRejected']+=1
     v['originalPoints']=anchor
    for pt in list(points.values())+list(anchor.values()):
     if pt not in a:a.append(pt)
    v['landPoints']=a;counts[group]+=1;counts['totalCandidates']+=len(a);mins.append((len(a),k))
  p.write_text(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n')
  print(code,'verified',flush=True)
 print('PASS',counts,'lowest',sorted(mins)[:30],flush=True)

if __name__=='__main__':
 with concurrent.futures.ThreadPoolExecutor(max_workers=8) as e:list(e.map(fetch_archive,codes))
 with concurrent.futures.ThreadPoolExecutor(max_workers=5) as e:list(e.map(fetch_relief,codes))
 main()
 validate_class_anchors()
 add_land_candidates()
 validate_land_candidates()
