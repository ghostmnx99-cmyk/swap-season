"""Runs the main flow in a real WebKit engine (the engine family Safari uses) at iPhone and iPad widths."""
import sys,time,json,os
from selenium import webdriver
from selenium.webdriver.webkitgtk.options import Options
url,out,w,h=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]);os.makedirs(out,exist_ok=True)
o=Options();o.binary_location='/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser';o.add_argument('--automation')
import subprocess
port=4500+w%97;drv=subprocess.Popen(['/usr/bin/WebKitWebDriver',f'--port={port}']);time.sleep(1)
d=webdriver.Remote(f'http://127.0.0.1:{port}',options=o);d.set_script_timeout(60);bad=[]
J=d.execute_script
def ok(x,m):
  print(('ok  ' if x else 'BAD ')+m,flush=True)
  if not x:bad.append(m)
def wait(js,t=15):
  e=time.time()+t
  while time.time()<e:
    if J('return !!('+js+')'):return True
    time.sleep(.1)
  raise Exception('timeout '+js)
def c(s):wait(f'document.querySelector({json.dumps(s)})');J('document.querySelector(arguments[0]).click()',s);time.sleep(.12)
def shot(n):
  time.sleep(.25);d.save_screenshot(f'{out}/wk-{w}-{n}.png');x=J('return document.documentElement.scrollWidth-innerWidth')
  if x>1:ok(False,f'{n} overflows by {x}px')
try:
  d.set_window_size(w,h);d.get(url);wait('window.__swap');print(J('return navigator.userAgent'),J('return innerWidth'))
  J('window.__e=[];addEventListener("error",e=>__e.push(e.message));addEventListener("unhandledrejection",e=>__e.push(String(e.reason)))')
  c('[data-act=new][data-v=swap]');c('[data-act=rem][data-v=BUR],[data-act=rem][data-v=COV]');c('[data-act=next]')
  for k,v in(('name','Westbay City'),('short','WBC'),('std','Harbour Ground')):J('const e=document.querySelector(`[data-k=${arguments[0]}]`);e.value=arguments[1];e.dispatchEvent(new Event("input",{bubbles:true}))',k,v)
  shot('club');c('[data-act=next]');c('[data-act=next]');c('[data-act=fill]');shot('squad');c('[data-act=next]');shot('team');ok(J('return __swap.A.draft.team.xi.every(Boolean)'),'team picked')
  a=J('return __swap.A.draft.team.xi.slice()')
  J('''const f=document.querySelector('[data-drag=x5]'),t=document.querySelector('[data-drag=x7]'),r=f.getBoundingClientRect(),q=t.getBoundingClientRect();window.scrollBy(0,Math.min(r.top,q.top)-150);const p=e=>{const z=e.getBoundingClientRect();return{clientX:z.left+z.width/2,clientY:z.top+15,pointerId:9,pointerType:'touch',bubbles:true,button:0}};f.dispatchEvent(new PointerEvent('pointerdown',p(f)));document.dispatchEvent(new PointerEvent('pointermove',p(t)));document.dispatchEvent(new PointerEvent('pointerup',p(t)))''');time.sleep(.2)
  b=J('return __swap.A.draft.team.xi.slice()');ok(a[5]==b[7] and a[7]==b[5],'touch drag swaps players')
  c('[data-act=next]');shot('hub');c('[data-act=prep]');shot('scout');c('[data-act=kick]:not([data-v])');c('[data-act=speed][data-v=fast]');c('[data-act=play]');time.sleep(3);shot('live');c('[data-act=ltab][data-v=shots]');shot('shots');ok(J('return __swap.A.live.M.min')>0,'live clock runs');J("document.querySelector('[data-act=skip]')?.click()");time.sleep(.4);wait("document.querySelector('[data-act=toHt]')||document.querySelector('.dop [data-act=call]')")
  if J("return !!document.querySelector('.dop [data-act=call]')"):shot('decision');c('.dop [data-act=call]');time.sleep(.4);J("document.querySelector('.aimg')&&document.querySelector('[data-act=call][data-k=own]').click()");ok(J('return __swap.A.live.M.calls.length')>0,'touchline decision works')
  c('[data-act=toHt]');shot('half');c('[data-act=toFt]');c('[data-act=askYes]');wait("document.body.textContent.includes('What worked')");shot('review');c('[data-act=nextRound]')
  c('[data-act=menu]');c('dialog [data-act=tab][data-v=what]');c('[data-act=wi]');wait('__swap.A.G.wi',50);shot('what');ok(True,'what if finished in the worker or fallback')
  c('[data-act=tab][data-v=table]');shot('table');g=d.execute_async_script('const k=arguments[0];__swap.A.saveNow().then(()=>k(JSON.stringify(__swap.A.G)))');d.refresh();wait('window.__swap&&__swap.A.G');ok(J('return JSON.stringify(__swap.A.G)')==g,'autosave survives a reload')
  ok(d.execute_async_script('const k=arguments[0];__swap.store.get("last").then(async l=>{const t=__swap.store.exportText(__swap.A.G);k(__swap.store.importText(t).id===l)})'),'export and import');ok(d.execute_async_script('const k=arguments[0];if(!navigator.serviceWorker)k(null);else navigator.serviceWorker.getRegistration().then(r=>k(!!r))') is not False,'service worker registered (or not offered by this build)')
  e=J('return window.__e||[]');ok(not e,'no script errors '+str(e))
except Exception as x:
  bad.append(str(x));print('FAIL',x);d.save_screenshot(f'{out}/wk-{w}-FAIL.png')
d.quit();drv.terminate();sys.exit(1 if bad else 0)
