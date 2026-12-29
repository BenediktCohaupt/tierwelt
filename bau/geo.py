"""Baut geo.json (Kontinente, Länder, Ozeane) und gebiete.json (Naturgebiete, Meere).
Quellen: Natural Earth (gemeinfrei), Waldökologische Naturräume © Thünen-Institut (dl-de/by-2-0)."""
import json,sys,re,numpy as np,shapely
from shapely.geometry import shape,box,Polygon
from shapely.ops import unary_union
D=sys.argv[1];OUT=sys.argv[2];SC=500
load=lambda n:json.load(open(f'{D}/{n}'))['features']
low=lambda f:{k.lower():v for k,v in f['properties'].items()}
def polys(g):
    if g.is_empty:return []
    if g.geom_type=='Polygon':return [g]
    return [p for x in getattr(g,'geoms',[]) for p in polys(x)]
def area(g): # km² (grob über den Breitengrad jedes Teils)
    return sum(p.area*12364*max(.02,np.cos(np.radians(p.centroid.y))) for p in polys(g))
def enc(ring):
    c=np.round(np.asarray(shapely.segmentize(ring,3).coords)[:,:2]*SC).astype(int);o=[];px=py=0
    for x,y in c.tolist():
        for d in (x-px,y-py):
            v=~(d<<1) if d<0 else d<<1
            while v>=32:o.append(chr((32|(v&31))+63));v>>=5
            o.append(chr(v+63))
        px,py=x,y
    return ''.join(o)
def geom(g,minkm=0):
    ps=sorted(polys(g),key=lambda p:-p.area);keep=[p for i,p in enumerate(ps) if i==0 or area(p)>=minkm]
    return [[enc(p.exterior)]+[enc(h) for h in p.interiors if area(Polygon(h))>=minkm] for p in keep]
def boxes(g,K=6,frac=.5,ziel=.88):
    """Zerlegt eine Fläche in wenige Rechtecke: iNaturalist kann nur Rechtecke abfragen, keine Umrisse."""
    x0,y0,x1,y1=g.bounds;s=max(x1-x0,y1-y0)/64
    nx=max(3,int(np.ceil((x1-x0)/s)));ny=max(3,int(np.ceil((y1-y0)/s)));dx=(x1-x0)/nx;dy=(y1-y0)/ny
    X,Y=np.meshgrid(x0+dx*(np.arange(nx)+.5),y0+dy*(np.arange(ny)+.5));shapely.prepare(g)
    a=shapely.contains_xy(g,X,Y);tot=a.sum();out=[]
    if tot<4:return [[round(v,3) for v in g.bounds]]
    done=0
    while len(out)<K and done<ziel*tot:
        h=np.zeros(nx,int);best=(0,)
        for j in range(ny):
            h=np.where(a[j],h+1,0);st=[]
            for i in range(nx+1):
                cur=h[i] if i<nx else 0;s0=i
                while st and st[-1][1]>=cur:
                    s0,hh=st.pop();A=hh*(i-s0)
                    if A>best[0]:best=(A,s0,i,j-hh+1,j+1)
                st.append((s0,cur))
        if best[0]<max(2,.02*tot):break
        _,i0,i1,j0,j1=best;a[j0:j1,i0:i1]=False;done+=best[0]
        out.append([round(float(v),3) for v in (x0+dx*i0,y0+dy*j0,x0+dx*i1,y0+dy*j1)])
    return out or [[round(v,3) for v in g.bounds]]
def mitte(g):
    p=max(polys(g),key=lambda p:p.area);c=shapely.maximum_inscribed_circle(p,tolerance=max(.02,(p.bounds[2]-p.bounds[0])/60)).coords[0];return [round(c[0],2),round(c[1],2)]
fix=lambda g:g if g.is_valid else g.buffer(0)
# ---------- Länder ----------
orte=json.load(open(f'{D}/orte.json'));cf=load('c10.json')
DROP={'Scarborough-Riff','Isla Brasilera','Bir Tawil','Dekelia','Akrotiri','Guantanamo Bay Naval Base'}
cf=[f for f in cf if low(f)['name_de'] not in DROP]
G=list(shapely.coverage_simplify([fix(shape(f['geometry'])) for f in cf],.02))
G=[fix(g) if not g.is_empty else fix(shape(f['geometry'])) for g,f in zip(G,cf)]
URAL=Polygon([(-30,85),(66,85),(66,69.5),(68,68.5),(66,67.5),(62,65.5),(59.3,62),(59.2,58),(58.5,54.5),(58,52),(61,51),(55,50.5),(51,51.5),(47,48),(48,45),(47.5,42.5),(44,42.3),(40,43.4),(36.6,45.2),(36.5,40),(-30,40)])
KN={'AF':('Afrika',97392),'EU':('Europa',97391),'AS':('Asien',97395),'NA':('Nordamerika',97394),'SA':('Südamerika',97389),'OC':('Australien & Ozeanien',97393),'AN':('Antarktis',None)}
CM={'Africa':'AF','Europe':'EU','Asia':'AS','North America':'NA','South America':'SA','Oceania':'OC','Antarctica':'AN'}
def teil(p,k,a3): # Überseegebiete dem richtigen Erdteil zuordnen
    c=p.representative_point();x,y=c.x,c.y
    if a3 in('FRA','NLD','USA','ESP','PRT'):
        if a3=='USA':return 'OC' if x<-150 and y<30 else 'NA'
        if y>34 and -32<x<40:return 'EU'
        if -92<x<-58 and y>10:return 'NA'
        if x<-40:return 'SA'
        if x>90 or x<-140:return 'OC'
        return 'AF'
    return k
kt={k:[] for k in KN};L=[]
for f,g in zip(cf,G):
    p=low(f);a3=p['adm0_a3'];k=CM.get(p['continent'])
    for q in polys(g):
        if a3=='RUS':
            e=q.intersection(URAL);kt['EU']+=polys(e);kt['AS']+=polys(q.difference(URAL))
        elif k:kt[teil(q,k,a3)].append(q)
    o=orte.get(a3);e={'id':'L'+a3,'n':{'TWN':'Taiwan'}.get(a3,p['name_de']),'c':[round(p['label_x'],2),round(p['label_y'],2)],'a':round(area(g)),'k':k or '','r':p['labelrank'],'g':geom(g,8)}
    if p.get('iso_a2_eh','-99')!='-99':e['f']=p['iso_a2_eh']
    if o:e['i']=o[0]
    else:e['q']=boxes(g)
    L.append(e)
K=[]
for k,ps in kt.items():
    g=fix(unary_union([p.buffer(.01) for p in ps])).simplify(.08)
    e={'id':'K'+k,'n':KN[k][0],'c':{'AF':[20,5],'EU':[18,50],'AS':[90,45],'NA':[-100,45],'SA':[-60,-12],'OC':[134,-25],'AN':[20,-83]}[k],'a':round(area(g)),'g':geom(g,400)}
    if KN[k][1]:e['i']=KN[k][1]
    else:e['q']=boxes(g)
    K.append(e)
# ---------- Meere ----------
SEAN={'North Atlantic Ocean':'Nordatlantik','South Atlantic Ocean':'Südatlantik','North Pacific Ocean':'Nordpazifik','South Pacific Ocean':'Südpazifik','SOUTHERN OCEAN':'Südlicher Ozean','INDIAN OCEAN':'Indischer Ozean','Arctic Ocean':'Arktischer Ozean'}
titel=lambda s:s.title() if s and s.isupper() and len(s)>3 else s
O=[];M=[];seen={}
for f in load('m.json'):
    p=low(f);n=SEAN.get(p['name']) or p.get('name_de') or p.get('name')
    if not n or p['featurecla'] in('river',):continue
    oz=p['featurecla']=='ocean';g=fix(shape(f['geometry'])).simplify(.08 if oz else .015)
    if g.is_empty:continue
    e={'n':titel(n),'c':mitte(g),'a':round(area(g)),'r':p['scalerank'],'q':boxes(g,8 if oz else 5),'g':geom(g,400 if oz else 5)}
    if oz:e['id']='O%d'%len(O);O.append(e)
    else:e['id']='M%d'%p['ne_id'];M.append(e)
OC={'Nordatlantik':[-40,32],'Südatlantik':[-15,-25],'Nordpazifik':[-160,28],'Südpazifik':[-125,-28],'Südlicher Ozean':[-90,-64],'Indischer Ozean':[78,-22],'Arktischer Ozean':[-160,80]}
for e in O:e['c']=OC[e['n']]
# ---------- Naturgebiete ----------
WEG={'Republik Karelien','Sklavenküste','Elfenbeinküste','Gold Coast','Goldküste','Pfefferküste','Banaadir','Harz','Erzgebirge'}
LIDX=shapely.STRtree(G);R=[]
def land(g):
    c=shapely.Point(mitte(g));i=LIDX.query(c,'intersects')
    if not len(i):i=[LIDX.nearest(c)]
    return L[int(i[0])]['id']
for f in load('r.json'):
    p=low(f);n=titel(p['name_de'] or p['name'])
    if p['featurecla']=='Continent' or n in WEG:continue
    g=fix(shape(f['geometry'])).simplify(.012)
    if g.is_empty:continue
    R.append({'id':'R%d'%p['ne_id'],'n':n,'c':mitte(g),'a':round(area(g)),'r':p['scalerank'],'l':land(g),'q':boxes(g),'g':geom(g,3)})
wg={}
for f in load('../wg.json'):wg.setdefault((f['properties']['wg_bu'],f['properties']['bez_bu_wg']),[]).append(fix(shape(f['geometry'])))
KURZ={'Jungmoränenlandschaft Schleswig-Holstein Ost / Nordwest-Mecklenburg':'Jungmoränenland Ostholstein',
 'Vogelsberg und östlich angrenzende Sandsteingebiete':'Vogelsberg','Frankenwald, Fichtelgebirge und Steinwald':'Frankenwald & Fichtelgebirge',
 'Oberrheinisches Tiefland und Rhein-Main-Ebene':'Oberrheinisches Tiefland','Schwäbisch-Bayerische Schotterplatten- und Altmoränenlandschaft':'Schwäbisch-Bayerische Schotterplatten',
 'Schwäbisch-Bayerische Jungmoräne und Molassevorberge':'Schwäbisch-Bayerisches Jungmoränenland','Südthüringisches-Oberfränkisches Trias-Hügelland':'Südthüringisch-Oberfränkisches Hügelland'}
ks=list(wg);gs=shapely.coverage_simplify([fix(unary_union(wg[k])) for k in ks],.012)
for (nr,n),g in zip(ks,gs):
    g=fix(g);m=re.search(r'\((?!Mittel-)(.+?)\)',n);n=KURZ.get(n) or re.sub(r'\s*\(.*?\)\s*','',n).strip()
    R.append({'id':'D%s'%nr,'n':n,'c':mitte(g),'a':round(area(g)),'r':5,'l':'LDEU','d':1,'q':boxes(g),'g':geom(g,3)})
w=lambda n,o:open(f'{OUT}/{n}','w').write(json.dumps(o,ensure_ascii=False,separators=(',',':')))
print('geo',w('geo.json',{'s':SC,'k':K,'l':L,'o':O}),'gebiete',w('gebiete.json',{'s':SC,'r':R,'m':M}))
print(len(K),len(L),len(O),len(R),len(M),'ohne Ort:',[x['n'] for x in L if 'i' not in x],'Rechtecke Harz',[x['q'] for x in R if x['n']=='Harz'],'doppelt',[n for n in {x['n'] for x in R} if sum(y['n']==n for y in R)>1][:30])
