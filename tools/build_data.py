#!/usr/bin/env python3
"""Builds src/data/league.json from downloaded public datasets.
usage: build_data.py <FPL-Core data/2026-2027 dir> <vaastav players_raw.csv> <openfootball en.1.json>"""
import csv,json,re,sys,hashlib,collections,datetime,os
core,vaa,ofb=sys.argv[1:4]
here=os.path.dirname(os.path.abspath(__file__))
rd=lambda p:list(csv.DictReader(open(p,encoding='utf-8')))
AS_OF='2026-12-22'
f=lambda x:float(x) if x not in(None,'','None') else 0.0
REG={241:'England',73:'France',152:'Netherlands',30:'Brazil',200:'Spain',10:'Argentina',80:'Germany',244:'Wales',21:'Belgium',106:'Italy',173:'Portugal',206:'Sweden',104:'Ireland',243:'Scotland',54:'Ivory Coast',189:'Senegal',58:'Denmark',157:'Nigeria',161:'Norway',108:'Japan',207:'Switzerland',145:'Morocco',81:'Ghana',242:'Northern Ireland',83:'Greece',190:'Serbia',229:'United States',62:'Ecuador',107:'Jamaica',50:'DR Congo',219:'Türkiye',14:'Austria',230:'Uruguay',39:'Canada',225:'Ukraine',97:'Croatia',98:'Hungary',168:'Paraguay',3:'Algeria',38:'Cameroon',57:'Czechia',132:'Mali',63:'Egypt',13:'Australia',203:'Suriname',48:'Colombia',44:'Chile',195:'Slovenia',27:'Bosnia & Herzegovina',79:'Georgia',154:'New Zealand',172:'Poland',139:'Mexico',99:'Iceland',114:'South Korea',35:'Burkina Faso',78:'Gambia',217:'Trinidad & Tobago',105:'Israel',90:'Guinea-Bissau',103:'Iraq',2:'Albania',34:'Bulgaria',231:'Uzbekistan',194:'Slovakia',146:'Mozambique',92:'Haiti'}
# name, short, city, colours (primary, secondary), manager, stadium, capacity (approx.)
C={'ARS':('Arsenal','#db0007','#ffffff','Mikel Arteta','Emirates Stadium',60700),
'AVL':('Aston Villa','#7a003c','#95bfe5','Unai Emery','Villa Park',42900),
'BOU':('Bournemouth','#da291c','#111111','Marco Rose','Vitality Stadium',12400),
'BRE':('Brentford','#e30613','#ffffff','Keith Andrews','Gtech Community Stadium',17250),
'BHA':('Brighton','#0057b8','#ffffff','Fabian Hürzeler','Amex Stadium',31900),
'CHE':('Chelsea','#034694','#ffffff','Xabi Alonso','Stamford Bridge',40000),
'COV':('Coventry City','#59b7e8','#14233c','Frank Lampard','Coventry Building Society Arena',32600),
'CRY':('Crystal Palace','#1b458f','#c4122e','Thomas Frank','Selhurst Park',25200),
'EVE':('Everton','#003399','#ffffff','David Moyes','Hill Dickinson Stadium',52800),
'FUL':('Fulham','#f4f4f4','#111111','Álvaro Arbeloa','Craven Cottage',29600),
'HUL':('Hull City','#f5a12d','#111111','Sergej Jakirović','MKM Stadium',25600),
'IPS':('Ipswich Town','#3a64a3','#ffffff','Vacant (Gary O’Neil left 20 Dec)','Portman Road',30000),
'LEE':('Leeds United','#f7f7f7','#1d428a','Daniel Farke','Elland Road',37600),
'LIV':('Liverpool','#c8102e','#00b2a9','Andoni Iraola','Anfield',61300),
'MCI':('Manchester City','#6cabdd','#1c2c5b','Enzo Maresca','Etihad Stadium',53400),
'MUN':('Manchester United','#da291c','#fbe122','Mauricio Pochettino','Old Trafford',74200),
'NEW':('Newcastle United','#241f20','#ffffff','Matthias Jaissle','St James’ Park',52300),
'NFO':('Nottingham Forest','#dd0000','#ffffff','Oliver Glasner','City Ground',30400),
'TOT':('Tottenham Hotspur','#f5f5f5','#132257','Roberto De Zerbi','Tottenham Hotspur Stadium',62850),
'SUN':('Sunderland','#eb172b','#ffffff','Régis Le Bris','Stadium of Light',49000)}
G=max(int(d[2:]) for d in os.listdir(core+'/By Gameweek') if any(r['finished'].lower()=='true' and r['tournament']=='prem' for r in rd(f'{core}/By Gameweek/{d}/fixtures.csv')))
T={r['code']:r['short_name'] for r in rd(core+'/teams.csv')}
# fixtures
FX=[];xg=collections.defaultdict(lambda:[0,0,0])
for g in range(1,39):
  for r in rd(f'{core}/By Gameweek/GW{g}/fixtures.csv'):
    if r['tournament']!='prem':continue
    h,a=T[str(int(f(r['home_team'])))],T[str(int(f(r['away_team'])))]
    x=dict(r=g,d=r['kickoff_time'][:16],h=h,a=a)
    if r['finished'].lower()=='true':
      x['s']=[int(f(r['home_score'])),int(f(r['away_score']))]
      hx,ax=f(r['home_expected_goals_xg']),f(r['away_expected_goals_xg'])
      for t,u,v in((h,hx,ax),(a,ax,hx)): xg[t][0]+=u;xg[t][1]+=v;xg[t][2]+=1
    FX.append(x)
FX.sort(key=lambda x:(x['r'],x['d'],x['h']))
# cross-check pairings and scores with openfootball
al={'Brighton & Hove Albion FC':'BHA','AFC Bournemouth':'BOU','Hull City AFC':'HUL'}
nm={v[0]:k for k,v in C.items()}
def code(n):
  if n in al:return al[n]
  n=re.sub(r' (AFC|FC)$','',n);return nm[n]
def ft(m):
  q=m.get('score');return q['ft'] if isinstance(q,dict) else q
O={(code(m['team1']),code(m['team2'])):m for m in json.load(open(ofb))['matches']}
assert len(O)==380 and {(x['h'],x['a']) for x in FX}==set(O),'fixture lists disagree'
bad=[(x['h'],x['a']) for x in FX if x.get('s') and ft(O[x['h'],x['a']]) and ft(O[x['h'],x['a']])!=x['s']]
bothn=sum(1 for x in FX if x.get('s') and ft(O[x['h'],x['a']]))
rounds_diff=sum(int(O[x['h'],x['a']]['round'].split()[-1])!=x['r'] for x in FX)
print('score mismatches',bad,'of',bothn,'round differences',rounds_diff)
cnt=collections.Counter()
for x in FX: cnt[x['r'],x['h']]+=1;cnt[x['r'],x['a']]+=1
print('clubs not playing exactly once in a round:',[k for r in range(1,39) for k in [(r,c) for c in C] if cnt[k]!=1])
# players
R={}
for line in open(here+'/roster.txt',encoding='utf-8'):
  if line[0]=='#' or not line.strip():continue
  for e in line.strip().split('|'):
    i,p,o=e.split();assert i not in R,i;R[i]=(p.split(','),int(o))
V={p['code']:p for p in rd(vaa)}
PS={r['id']:r for r in rd(f'{core}/By Gameweek/GW{G}/playerstats.csv')}
def h(i,s):return int(hashlib.md5(f'{i}{s}'.encode()).hexdigest()[:8],16)/0xffffffff
PROF={'GK':(-50,-22,-34),'CB':(-26,-11,2),'RB':(-10,-4,-1),'LB':(-10,-4,-1),'DM':(-12,1,-1),'CM':(-5,2,-9),'AM':(0,1,-24),'RW':(1,-3,-26),'LW':(1,-3,-26),'ST':(2,-9,-34)}
MON={m:i+1 for i,m in enumerate('Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split())}
def age(d):y,m,dd=map(int,d.split('-'));t=(2026,12,22);return t[0]-y-((m,dd)>t[1:])
P=[];used=set()
for c in rd(f'{core}/By Gameweek/GW{G}/players.csv'):
  s=PS.get(c['player_id'],{})
  if s.get('status')=='u':continue
  i=c['player_id'];pos,o=R[i];used.add(i);v=V.get(c['player_code'],{})
  un=[]
  dob=v.get('birth_date') or ''
  if dob in('','None'):un.append('age');ag=18
  else:ag=age(dob)
  rg=v.get('region','None')
  nat=REG.get(int(rg)) if rg not in('None','') else None
  if not nat:un.append('nationality');nat='Not verified'
  if (c['position'][:3]=='Goa')!=(pos[0]=='GK'):raise SystemExit(('gk mismatch',i,c))
  mins=int(f(s.get('minutes')));ppg=f(s.get('points_per_game'))
  # small nudge for how the season has actually gone
  if mins>=600:o+=max(-1,min(2,round((ppg-3.6)/1.3)))
  o=max(54,min(92,o))
  a_,m_,d_=PROF[pos[0]];n=lambda k:round((h(i,k)-.5)*6)
  att,mid,de=(max(8,min(95,o+z+n(k))) for z,k in((a_,'a'),(m_,'m'),(d_,'d')))
  if pos[0]=='GK':gk=o
  else:gk=6+round(h(i,'g')*9)
  if len(pos)>1:
    if pos[0] in('RB','LB') and any(q in('LW','RW') for q in pos):att+=4
    if pos[0]=='CM' and 'AM' in pos:att+=3
    if pos[0]=='CM' and 'DM' in pos:de+=4
  sta=round(74+(h(i,'s')-.5)*14+min(12,mins/1440*12)-max(0,ag-30)*1.8+(6 if pos[0]=='GK' else 0));sta=max(45,min(97,sta))
  news=s.get('news') or ''
  inj=round(22+h(i,'i')*22+max(0,ag-29)*2.5+(18 if s.get('status')=='i' else 0)+(6 if s.get('status')=='d' else 0));inj=max(8,min(90,inj))
  af=1.25 if ag<=21 else 1.18 if ag<=24 else 1.0 if ag<=27 else .78 if ag<=29 else .5 if ag<=31 else .3 if ag<=33 else .15
  val=1.6*2.718281828**((o-62)*.158)*af*(.75 if pos[0]=='GK' else 1.12 if pos[0] in('ST','RW','LW','AM') else 1)
  val=max(.3,min(185,val));val=round(val,1) if val<10 else round(val) if val<50 else round(val/5)*5
  p=dict(id=int(i),n=c['web_name'],f=(c['first_name']+' '+c['second_name']).strip(),c=T[c['team_code']],nat=nat,age=ag,pos=pos,ovr=o,att=att,mid=mid,def_=de,gk=gk,sta=sta,inj=inj,val=val)
  p['def']=p.pop('def_')
  st=[int(f(s.get(k))) for k in('starts','minutes','goals_scored','assists','clean_sheets','yellow_cards','red_cards')]
  if any(st):p['st']=st
  if s.get('status') in('i','s','d') and s.get('chance_of_playing_next_round') not in('','100','100.0'):
    m=re.search(r'(?:back|until|return)\D*(\d{1,2}) (\w{3})',news)
    if m and m[2] in MON:
      mo=MON[m[2]];ret=f"{2026 if mo>=8 else 2027}-{mo:02d}-{int(m[1]):02d}"
    elif s['status']=='d':ret='2026-12-28' if f(s['chance_of_playing_next_round'])<75 else None
    else:ret='2027-02-06';un.append('return date')
    if ret and ret>AS_OF:p['out']=[ 's' if s['status']=='s' else 'i',ret,news]
  if un:p['un']=un
  P.append(p)
print('unused roster ids',set(R)-used,'players',len(P))
clubs=[]
L={k:v[0]-v[1] for k,v in xg.items()}
for k,v in sorted(C.items(),key=lambda x:x[1][0]):
  n=xg[k][2];clubs.append(dict(id=k,name=v[0],c1=v[1],c2=v[2],mgr=v[3],std=v[4],cap=v[5],xg=[round(xg[k][0]/n,2),round(xg[k][1]/n,2)]))
SRC=[dict(t='FPL-Core-Insights — squads, fixtures, results, xG, availability',u='https://github.com/olbauday/FPL-Core-Insights'),
dict(t='vaastav/Fantasy-Premier-League — dates of birth and nationality codes',u='https://github.com/vaastav/Fantasy-Premier-League'),
dict(t='openfootball/football.json — fixture list cross-check',u='https://github.com/openfootball/football.json'),
dict(t='Premier League — 2026/27 clubs and managers',u='https://www.premierleague.com/en/news/4679012/meet-the-202627-premier-league-clubs-managers'),
dict(t='Premier League — stadium guide',u='https://www.premierleague.com/en/news/4725666/all-you-need-to-know-about-the-20-premier-league-stadiums'),
dict(t='Crystal Palace — Thomas Frank appointed',u='https://www.cpfc.co.uk/news/announcement/thomas-frank-appointed-crystal-palace-manager/'),
dict(t='ESPN — Ipswich part company with Gary O’Neil',u='https://www.espn.com/soccer/story/_/id/50816620/ipswich-sack-gary-oneil-premier-league'),
dict(t='NUFC The Mag — managers sacked in 2026/27',u='https://www.themag.co.uk/2026/12/premier-league-managers-sacked-2026-27-season-gary-oneil/')]
NOTES=['Every overall, attack, midfield, defence, goalkeeping, stamina and injury-risk number, and every value in £m, is this game’s own estimate. None is official.',
'Exact positions (for example left wing or centre-back) are estimates. The source only lists goalkeeper, defender, midfielder or forward.',
'Nationality comes from the region codes in the player data, matched to countries by hand.',
'Squads are as listed on 22 December 2026. Players marked as having left on loan or permanently are not included. A season started from matchday 1 uses these same December squads.',
'Injury return dates come from the source’s news text. Where no date was given, early February is assumed.',
'Stadium capacities are approximate.',
'Ipswich had no permanent manager confirmed on 22 December 2026.',
'Kick-off dates for later rounds may move for TV or cup ties.']
json.dump(dict(ver=AS_OF,asOf=AS_OF,lastRound=G,clubs=clubs,players=P,fixtures=FX,sources=SRC,notes=NOTES),open(here+'/../src/data/league.json','w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
# report
t=collections.defaultdict(lambda:[0,0,0,0])
for x in FX:
  if x.get('s'):
    a,b=x['s'];t[x['h']][0]+=3*(a>b)+(a==b);t[x['a']][0]+=3*(b>a)+(a==b);t[x['h']][1]+=a-b;t[x['a']][1]+=b-a;t[x['h']][2]+=a;t[x['a']][2]+=b
for k,v in sorted(t.items(),key=lambda z:(-z[1][0],-z[1][1],-z[1][2])):
  q=sorted((p['ovr'] for p in P if p['c']==k),reverse=True);print(k,v[:3],'xGD/g',round(L[k]/xg[k][2],2),'top11 avg',round(sum(q[:11])/11,1),'n',len(q),'gk',sum(p['pos'][0]=='GK' for p in P if p['c']==k))
print('unverified',[(p['n'],p['un']) for p in P if p.get('un')]);print('out',len([p for p in P if p.get('out')]))
print('top value',[(p['n'],p['val']) for p in sorted(P,key=lambda p:-p['val'])[:12]])
