"""Run verified Stream Cinema catalog code without a Kodi UI."""
import ast, hashlib, io, json, re, sys, types, zipfile
from pathlib import Path
from urllib.request import urlopen, Request

ARCHIVE = 'https://cder.sk/addons/k19/plugin.video.stream-cinema/plugin.video.stream-cinema-2.6.10.3+k19.zip'
SHA = 'b4ecfa2d8704a55c5fe6a3bebff7c72b3880ee534ceba364693969eccaefb234'
BASE = 'https://stream-cinema.online/kodi'
VERSION = '1.8.3'
NS = types.SimpleNamespace

def verify(data):
    if hashlib.sha256(data).hexdigest() != SHA:
        raise ValueError('archive')
    return zipfile.ZipFile(io.BytesIO(data))

def bind(name, **attrs):
    m = types.ModuleType(name)
    vars(m).update(attrs)
    sys.modules[name] = m

def noop(*args, **kw):
    pass

class RemoteError(Exception):
    pass

def install_system(z,prefix):
    addon=NS(getAddonInfo=lambda key:VERSION)
    bind('xbmc',getInfoLabel=lambda key:VERSION,getUserAgent=lambda:'KinoDoma/'+VERSION)
    bind('resources.lib.language',get_language_code=lambda:'en')
    utils=sys.modules['resources.lib.kodiutils']
    utils.get_system_platform=lambda:'linux'
    utils.get_app_name=lambda:'KinoDoma'
    utils.addon=addon
    sys.modules['resources.lib.constants'].HTTP=NS(TIMEOUT=10,GET='get')
    bind('resources.lib.system')
    system=sys.modules['resources.lib.system']
    exec(compile(z.read(prefix+'system.py'),'system.py','exec'),vars(system))
    original=system.Http
    class RestrictedHttp(original):
        @staticmethod
        def get(url,headers,params):
            if not url.startswith(BASE+'/') or not re.fullmatch(r'/[A-Za-z0-9_/-]{1,512}',url[len(BASE):]):
                raise ValueError()
            with original.get(url,headers=headers,params=params,allow_redirects=False,stream=True) as response:
                if response.status_code!=200:
                    ray=response.headers.get('cf-ray','')
                    raise RemoteError(response.status_code,ray if re.fullmatch('[a-f0-9]{16,24}-[A-Z]{3}',ray) else '',
                                      'HTML' if 'html' in response.headers.get('Content-Type','').lower() else 'other')
                body=bytearray()
                for chunk in response.iter_content(65536):
                    body.extend(chunk)
                    if len(body)>4194304:
                        raise ValueError()
                payload=json.loads(body)
                if not isinstance(payload,dict) or payload.get('error') or (payload.get('system') or {}).get('msgERROR'):
                    raise ValueError()
                return NS(raise_for_status=noop,json=lambda:payload)
    return RestrictedHttp

def run(z,d):
    uid,token,path,filters = (d[k] for k in ('uid','token','path','filters'))
    if not re.fullmatch(r'[a-zA-Z0-9_-]{32}',token) or not re.fullmatch(r'/[a-zA-Z0-9_/-]{1,512}',path) or '//' in path:
        raise ValueError()
    settings={'system.auth_token':token,'system.auth_token_updated':VERSION}
    bind('resources.lib.common.cache',SimpleCache=dict,use_cache=noop)
    bind('resources.lib.common.logger',debug=noop,info=noop)
    bind('resources.lib.constants',BASE_URL=BASE,API_VERSION='2.0',SC=None,ADDON=NS(getAddonInfo=lambda k:VERSION),
         CACHE_ENABLED=False,CACHE_API_ENABLED=False,CACHE_STATIC_MENU_ENABLED=False)
    bind('resources.lib.kodiutils',get_uuid=lambda:uid,get_setting_as_bool=lambda k:k in ['stream.exclude.dolbyvision','plugin.show.old.menu'],
         get_setting_as_int=lambda k:0,get_setting=settings.get,file_put_contents=noop,translate_path=noop,file_exists=noop,file_get_contents=noop,set_setting=noop)
    bind('resources.lib.gui_cache',get_language_code=lambda:'en',get_skin_name=lambda:'KinoDoma')
    # The parent has verified the KRA session and completed registration. Never pass the KRA session to Python.
    bind('resources.lib.api.kraska',getKraInstance=lambda:NS(get_token=lambda:bool(token)))
    prefix='plugin.video.stream-cinema/resources/lib/'
    guard=install_system(z,prefix)
    env={'__name__':'resources.lib.api.sc'}
    exec(compile(z.read(prefix+'api/sc.py'),'sc.py','exec'),env)
    env['Http']=guard
    sc=env['Sc']
    if not d['play']:
        return sc.get(path,params=filters)
    tree=ast.parse(z.read(prefix+'gui/item.py'))
    fn,=[n for n in ast.walk(tree) if isinstance(n,ast.FunctionDef) and n.name=='_get_resolve_data']
    ctx=dict(Sc=sc,json=json,loads=json.loads,log_debug=noop,SC=NS(STREAM_FILTER_PREFS='filters'),
             home_win=NS(getProperty=lambda k:json.dumps(filters)))
    exec(compile(ast.Module(body=[fn],type_ignores=[]),'item.py','exec'),ctx)
    ident=ctx[fn.name](None,NS(getPath=lambda:path))
    key,value=ident.split(':',1)
    if not re.fullmatch(r'v[0-9]+',key):
        raise ValueError()
    return {'version':int(key[1:]),key:value}

if __name__=='__main__':
    source=Path('/app/sc-source.zip')
    if sys.argv[1:]==['prepare']:
        with urlopen(Request(ARCHIVE,headers={"User-Agent":"KinoDoma/"+VERSION}),timeout=30) as r:
            data=r.read(16777216)
        verify(data).close()
        source.write_bytes(data)
    else:
        try:
            with verify(source.read_bytes()) as archive:
                result={'data':run(archive,json.load(sys.stdin))}
        except RemoteError as err:
            result={'http':err.args}
        except Exception as err:
            result={'failed':type(err).__name__}
        print(json.dumps(result,ensure_ascii=True))
