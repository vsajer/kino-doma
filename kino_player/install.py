import hashlib,io,zipfile,sys
from pathlib import Path
from urllib.request import Request,urlopen
assert sys.version_info[:2]==(3,11)
base='https://cder.sk/addons/k19/'
dest=Path('/usr/share/kodi/addons')
def get(url,digest):
    with urlopen(Request(url,headers={'User-Agent':'KinoDoma/1.8.4'}),timeout=40) as r:
        data=r.read(16000000)
    if hashlib.sha256(data).hexdigest()!=digest: raise ValueError(url)
    return data
for name,version,digest in [
 ('plugin.video.stream-cinema','2.6.10.3+k19','b4ecfa2d8704a55c5fe6a3bebff7c72b3880ee534ceba364693969eccaeFB234'.lower()),
 ('service.sc.helper','1.22.1','d253fad6a8fb83f92f4048b6413ee8a7ee7eb312d13cc36bcae069efcfd16f28'),
 ('service.upnext','1.5.0','363fda426db841c11cf98c07435d378dd772c37c0293b6aaf55418788d8ce11e')]:
    site='https://mirrors.kodi.tv/addons/nexus/' if name=='service.upnext' else base
    with zipfile.ZipFile(io.BytesIO(get(site+name+'/'+name+'-'+version+'.zip',digest))) as z:
        assert all(p.startswith(name+'/') and '..' not in p.split('/') for p in z.namelist())
        z.extractall(dest)
for suffix,digest in [('','e43971db361b59dc197a5fde85b481e86fe1c86a4051a8d27e17ea22b391c097'),('_py','cd1dccd4cefb7ae4940f308cb0a1eda7491ad75f98f00bb88a04502c61047010')]:
    file='_core-1.22.1-cp311-linux_x86_64'+suffix+'.dat'
    (dest/'service.sc.helper/resources/lib'/file).write_bytes(get(base+'dat/'+file,digest))
import requests,websocket
for key,version in [('requests',requests.__version__),('websocket',websocket.__version__)]:
    folder=dest/('script.module.'+key)
    (folder/'lib').mkdir(parents=True,exist_ok=True)
    (folder/'addon.xml').write_text(f'<addon id="script.module.{key}" name="{key}" version="{version}" provider-name="Debian"><requires><import addon="xbmc.python" version="3.0.0"/></requires><extension point="xbmc.python.module" library="lib"/></addon>')
