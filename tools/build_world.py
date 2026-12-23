#!/usr/bin/env python3
"""Builds src/data/world.json: the Championship, League One, League Two and four leagues abroad.
usage: build_world.py <players.csv of LakshmiKanth11/EA_FC_ANALYSIS> <fixturedownload championship json> <fixturedownload league one json> <wikipedia championship raw> <wikipedia league one raw>
Overall ratings start from the public FC 27 list, moved onto this game's own scale. Nothing else from that list's attributes is used."""
import csv,json,re,sys,hashlib,collections,os,unicodedata,statistics,datetime
pl,fch,fl1,wch,wl1=sys.argv[1:6]
here=os.path.dirname(os.path.abspath(__file__)); T=(2026,12,22)
plain=lambda s:''.join(c for c in unicodedata.normalize('NFD',s.lower().replace('ø','o').replace('ı','i').replace('ß','ss').replace('ł','l')) if c.isalpha() or c==' ')
slug=lambda n:re.sub('[^A-Za-z]','',unicodedata.normalize('NFD',n)).lower()[:12]
C=[]
for l in open(here+'/clubs.txt',encoding='utf-8'):
    if l[0]=='#' or not l.strip(): continue
    lg,ea,i,n,s,c1,c2,std=l.rstrip('\n').split('|')
    C.append(dict(id=('g-' if lg in('ch','l1','l2') else 'e-')+slug(n),lg=lg,ea=ea,name=n,short=s,c1=c1,c2=c2,std=std))
assert len({c['id'] for c in C})==len(C)==148
LGN={'ch':'EFL Championship','l1':'EFL League One','l2':'EFL League Two','es':'LALIGA EA SPORTS','fr':"Ligue 1 McDonald's",'it':'Serie A Enilive','de':'Bundesliga'}
at={(LGN[c['lg']],c['ea']):c for c in C}
NAT={'Holland':'Netherlands','Korea Republic':'South Korea','Republic of Ireland':'Ireland','China PR':'China','Turkey':'Türkiye',"Côte d'Ivoire":'Ivory Coast','Czech Republic':'Czechia','Bosnia and Herzegovina':'Bosnia & Herzegovina','Congo DR':'DR Congo','Cape Verde Islands':'Cape Verde','Trinidad and Tobago':'Trinidad & Tobago'}
POS={'GK':'GK','CB':'CB','RB':'RB','LB':'LB','RWB':'RB','LWB':'LB','CDM':'DM','CM':'CM','CAM':'AM','RM':'RW','LM':'LW','RW':'RW','LW':'LW','ST':'ST','CF':'ST'}
def age(d): dd,m,y=map(int,d.split('-')); return T[0]-y-((m,dd)>T[1:])
h=lambda i,s:int(hashlib.md5(f'{i}{s}'.encode()).hexdigest()[:8],16)/0xffffffff
def rate(o,i):
    up=-0.9 if o<=80 else -0.9+(o-80)*.17
    return max(45,min(93,round(o+up+(h(i,'o')-.5)*1.5)))
P0=json.load(open(here+'/../src/data/league.json',encoding='utf-8'))['players']
have=collections.defaultdict(list)
for p in P0: have[plain(p['f'])].append(p['age'])
toks=[(set(plain(p['f']).split()),p['age'],p['f']) for p in P0]
nats=[]; rows=collections.defaultdict(list); drop=[]; maybe=[]; seen=set()
for r in csv.DictReader(open(pl,encoding='utf-8-sig')):
    c=at.get((r['league'],r['club']))
    if not c or not r['gender'].startswith('Men'): continue
    f=re.sub(r'\s+',' ',(r['first_name']+' '+r['last_name']).strip()); a=age(r['birthdate']); k=plain(f)
    assert r['player_id'] not in seen; seen.add(r['player_id'])
    if any(abs(a-x)<=1 for x in have.get(k,[])): drop.append((f,c['name'])); continue
    t=set(k.split())
    m=[x[2] for x in toks if abs(x[1]-a)<=1 and len(t&x[0])>=2 and (t<=x[0] or x[0]<=t)]
    if m: drop.append((f,c['name'],m)); continue
    m=[x[2] for x in toks if abs(x[1]-a)<=0 and len(t&x[0])>=2]
    if m: maybe.append((f,c['name'],m))
    n=NAT.get(r['nationality'],r['nationality'])
    if n not in nats: nats.append(n)
    pos=[]
    for q in [r['position']]+r['alternate_positions'].split():
        q=POS.get(q)
        if q and q not in pos and (q=='GK')==(r['position']=='GK'): pos.append(q)
    rows[c['id']].append(dict(id=int(r['player_id']),n=r['common_name'].strip() or r['last_name'].strip() or f,f=f,nat=nats.index(n),age=a,pos=pos[:3],ovr=rate(int(r['overall_rating']),r['player_id'])))
print('left out, now in the Premier League:',drop); print('CHECK:',maybe)
def cl(s):
    s=re.sub(r'<ref[^>]*/>|<ref.*?</ref>','',s,flags=re.S); s=re.sub(r'<br\s*/?\s*>',' ',s)
    for _ in range(3): s=re.sub(r'\{\{[^{}]*\}\}','',s)
    s=re.sub(r'\[\[(?:[^\]|]*\|)?([^\]]*)\]\]',r'\1',s); return re.sub(r'\s+',' ',re.sub(r"align=\"center\" *\||''+",'',s)).strip(' |')
def wiki(f):
    t=re.sub(r'<ref[^>]*/>|<ref.*?</ref>','',open(f,encoding='utf-8').read(),flags=re.S); S={};M={}
    a=t.index('Stadiums and locations'); b=t.index('Personnel and sponsoring'); e=t.index('Managerial changes',b)
    row=lambda s:[[cl(x) for x in re.split(r'\n\|',r) if x.strip()] for r in s.split('\n|-')]
    for c in row(t[a:b]):
        if len(c)>3 and re.search(r'\d{4}|\d,\d{3}',c[3]): S[c[0]]=(c[2],int(re.sub(r'\D','',c[3])))
    for c in row(t[b:e]):
        if len(c)>1: M[c[0]]=c[1]
    return S,M
NM={'Milton Keynes Dons':'MK Dons'}
info={}
for f in(wch,wl1):
    S,M=wiki(f)
    for k,(s,cap) in S.items(): info[NM.get(k,k)]=[s,cap,None]
    for k,m in M.items():
        if NM.get(k,k) in info: info[NM.get(k,k)][2]=m
FX={}
for lg,f in(('ch',fch),('l1',fl1)):
    by={c['name']:c['id'] for c in C if c['lg']==lg}; d=json.load(open(f)); L=[]
    med={}
    for x in d: med.setdefault(x['RoundNumber'],[]).append(x['DateUtc'])
    med={r:sorted(v)[6] for r,v in med.items()}
    turn={r:i+1 for i,r in enumerate(sorted(med,key=lambda r:(med[r][:10],r)))}   # matchdays in the order they are played
    if any(k!=v for k,v in turn.items()): print('matchdays put in date order',{k:v for k,v in turn.items() if k!=v})
    ord_=lambda s:datetime.date.fromisoformat(s[:10]).toordinal()
    for x in d:
        r=x['RoundNumber']; w=x['DateUtc']; s=x['HomeTeamScore']
        if abs(ord_(w)-ord_(med[r]))>5: w=med[r]   # a match moved to another week keeps its own matchday's date
        q=dict(r=turn[r],d=w[:10]+'T'+w[11:16],h=by[x['HomeTeam']],a=by[x['AwayTeam']])
        if s is not None: q['s']=[s,x['AwayTeamScore']]
        L.append(q)
    L.sort(key=lambda q:(q['r'],q['d'],q['h'])); assert len(L)==552 and len({(q['h'],q['a']) for q in L})==552
    n=collections.Counter(q['r'] for q in L if 's' in q); last=max(r for r in n if n[r]>=6)
    md=[min(q['d'] for q in L if q['r']==r) for r in range(1,47)]; print(lg,'last round',last,'postponed',[(r,12-n[r]) for r in range(1,last+1) if n[r]<12],'dates in order',md==sorted(md))
    FX[lg]=dict(last=last,rows=[[q['r'],q['d'],q['h'],q['a']]+q.get('s',[]) for q in L])
out=[]
for c in C:
    q=dict(id=c['id'],lg=c['lg'],name=c['name'],short=c['short'],c1=c['c1'],c2=c['c2'])
    if c['name'] in info:
        s,cap,m=info[c['name']]; q.update(std=s.replace("'",'’'),cap=round(cap,-2),mgr=('Vacant' if m in(None,'TBC') else m).replace("'",'’'))
    elif c['std']: q['std']=c['std']
    out.append(q)
    sq=rows[c['id']]; cnt=collections.Counter(p['n'] for p in sq)
    for p in sq:
        if cnt[p['n']]>1: p['n']=p['f'][0]+'.'+p['n']
    top=sorted((p['ovr'] for p in sq),reverse=True)[:11]
    print(c['lg'],c['name'],len(sq),'gk',sum(p['pos'][0]=='GK' for p in sq),round(sum(top)/11,1),q.get('std'),q.get('cap'),q.get('mgr'))
R={i:'\n'.join('|'.join(map(str,[p['id'],p['n'],'' if p['f']==p['n'] else p['f'],p['nat'],p['age'],','.join(p['pos']),p['ovr']])) for p in sorted(v,key=lambda p:-p['ovr'])) for i,v in rows.items()}
SRC=[dict(t='EA_FC_ANALYSIS (public FC 27 player list) — squads, ages, nationalities and positions outside the Premier League',u='https://github.com/LakshmiKanth11/EA_FC_ANALYSIS'),
dict(t='Fixture Download — Championship and League One fixtures and results',u='https://fixturedownload.com/'),
dict(t='Wikipedia — 2026/27 EFL Championship: stadiums and managers (CC BY-SA)',u='https://en.wikipedia.org/wiki/2026%E2%80%9327_EFL_Championship'),
dict(t='Wikipedia — 2026/27 EFL League One: stadiums and managers (CC BY-SA)',u='https://en.wikipedia.org/wiki/2026%E2%80%9327_EFL_League_One')]
NOTES=['Squads outside the Premier League are as listed in mid-September 2026, after the summer window closed.',
'Ratings outside the Premier League start from the public FC 27 list and are moved onto this game’s own scale. Values use the same formula for every league.',
'Championship and League One tables include real results up to 22 December 2026. League One matches that were postponed before then are settled by the game.']
json.dump(dict(ver='2026-12-22',nats=nats,clubs=out,sq=R,fx=FX,sources=SRC,notes=NOTES),open(here+'/../src/data/world.json','w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
print('players',sum(map(len,rows.values())),os.path.getsize(here+'/../src/data/world.json'))
