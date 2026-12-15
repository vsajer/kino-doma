import os,re,json,time,subprocess as sp,threading,signal,tempfile,shutil
import xml.etree.ElementTree as ET
from pathlib import Path
from http.server import BaseHTTPRequestHandler,HTTPServer
os.umask(0o077)
home=Path.home()
home.mkdir(exist_ok=True)
root=home/'.kodi'
profile=root/'userdata'
profile.mkdir(parents=True,exist_ok=True)
ram=Path(tempfile.mkdtemp(dir='/dev/shm'))
for name in ['addon_data']:
    if (profile/name).is_symlink(): (profile/name).unlink()
    (ram/name).mkdir()
    (profile/name).symlink_to(ram/name)
if (root/'temp').is_symlink(): (root/'temp').unlink()
(ram/'temp').mkdir()
(root/'temp').symlink_to(ram/'temp')
log=root/'temp/kodi.log'
movie=home/'Novinky.strm'
owner=None
proc=None
quiet=dict(stdout=sp.DEVNULL,stderr=sp.DEVNULL)
x=sp.Popen(['Xvfb',':91','-screen','0','960x540x24','-nolisten','tcp','-noreset'],**quiet)
def clean():
    global proc
    if proc and proc.poll() is None:
        proc.terminate()
        try:proc.wait(6)
        except sp.TimeoutExpired:proc.kill();proc.wait()
    proc=None
    for p in (ram/'addon_data').iterdir():
        if p.is_dir() and not p.is_symlink():shutil.rmtree(p)
    movie.unlink(missing_ok=True)
    for item in (ram/'temp').glob('*.log'):item.unlink()
def start(body):
    global proc
    url=body.get('film','').strip()
    if url:
        m=re.fullmatch(r'plugin://plugin\.video\.stream-cinema/\?(?:id=([a-f0-9]{2,40})&)?url=([a-f0-9]{12,1024})',url)
        if not m or not re.fullmatch(rb'/Play/[A-Za-z0-9_-]+',bytes.fromhex(m[2])) or (m[1] and not bytes.fromhex(m[1]).isdigit()):raise ValueError()
    clean()
    if url: movie.write_text(url)
    if body.get('login') and body.get('pwd'):
        settings=ET.Element('settings',version='2')
        for k,v in [('kraska.user',body['login']),('kraska.pass',body['pwd']),('stream.exclude.dolbyvision','true')]:
            ET.SubElement(settings,'setting',id=k).text=v
        directory=ram/'addon_data/plugin.video.stream-cinema'
        directory.mkdir()
        ET.ElementTree(settings).write(directory/'settings.xml',encoding='utf-8')
    proc=sp.Popen(['/usr/lib/x86_64-linux-gnu/kodi/kodi.bin','--windowing=x11','--audiobackend=alsa']+([str(movie)] if url else []),**quiet)
def status():
    lines=log.read_text(errors='replace')[-100000:] if log.exists() else ''
    return dict(running=bool(proc and proc.poll() is None),code=proc.poll() if proc else None,
        helper='[service.sc.helper] Started' in lines, sc='[SC] Start:' in lines,
        player='VideoPlayer::OpenFile' in lines, hevc='HEVC' in lines,
        errors=[s for s in ['ImportError','ModuleNotFoundError','HTTPError','503 Server Error','Python script error','Unable to create GUI','Failed to load'] if s in lines])
class UI(BaseHTTPRequestHandler):
    def log_message(self,*a):pass
    def reply(self,data,kind='application/json',code=200):
        self.send_response(code)
        self.send_header('Content-Type',kind)
        self.send_header('Cache-Control','no-store')
        self.send_header('Content-Length',str(len(data)))
        self.end_headers();self.wfile.write(data)
    def handle_ui(self):
        global owner
        who=self.headers.get('x-remote-user-id')
        if self.client_address[0]!='172.30.32.2' or not who or (owner and owner!=who):return self.reply(b'{}',code=403)
        if self.command=='GET' and self.path=='/':return self.reply(Path('index.html').read_bytes(),'text/html; charset=utf-8')
        if self.command!='POST' or self.path!='/control' or self.headers.get('X-Player')!='1' or not self.headers.get('Origin','').startswith('https://'):return self.reply(b'{}',code=403)
        try:
            n=int(self.headers['Content-Length'])
            if not 0<n<4096:raise ValueError()
            d=json.loads(self.rfile.read(n))
            op=d['op']
            if op=='start':
                owner=who;start(d)
            elif op=='end':clean();owner=None
            elif op=='frame' and owner:
                img=home/'screen.jpg'
                sp.run(['scrot','-o','-q','75',str(img)],timeout=4,check=True,**quiet)
                data=img.read_bytes();img.unlink()
                return self.reply(data,'image/jpeg')
            elif op in ['Up','Down','Left','Right','Return','Escape','BackSpace','space','x','o','i'] and owner:
                sp.run(['xdotool','key',op],timeout=3,**quiet)
            elif op!='status':raise ValueError()
            self.reply(json.dumps(status()).encode())
        except Exception as e:self.reply(json.dumps({'error':type(e).__name__}).encode(),code=400)
    do_GET=do_POST=handle_ui
HTTPServer(('0.0.0.0',8099),UI).serve_forever()
