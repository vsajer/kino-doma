import hashlib, io, os, sys, tempfile, urllib.request, zipfile
from pathlib import Path

def get(path, digest):
    with urllib.request.urlopen(urllib.request.Request("https://cder.sk/addons/k19/" + path, headers={"User-Agent": "KinoDoma/1.5.0"}), timeout=15) as r:
        data = r.read(8 * 1024 * 1024)
    if hashlib.sha256(data).hexdigest() != digest:
        raise ValueError("Unexpected SC Helper build")
    return data

def run():
    if os.getuid() != 1001 or sys.version_info[:2] != (3, 12):
        raise RuntimeError("Unsupported runtime")
    os.umask(0o077)
    with tempfile.TemporaryDirectory() as tmp:
        base = Path(tmp)
        os.chdir(tmp)
        lib = base / "resources/lib"
        lib.mkdir(parents=True)
        archive = get("service.sc.helper/service.sc.helper-1.22.1.zip",
                      "d253fad6a8fb83f92f4048b6413ee8a7ee7eb312d13cc36bcae069efcfd16f28")
        with zipfile.ZipFile(io.BytesIO(archive)) as z:
            for name in ("addon.xml", "service.py", "resources/lib/__init__.py"):
                (base / name).write_bytes(z.read("service.sc.helper/" + name))
        for suffix, digest in [
            ("", "bdd191abd3384a4d0568313a19e69d0c6e216632376b8cc8eb6954df6be88f9b"),
            ("_py", "7b2627181c1759b74df60377c022b5025a6f245915f3c07eec4de3fb3e624d22")
        ]:
            name = "_core-1.22.1-cp312-linux_x86_64" + suffix + ".dat"
            (lib / name).write_bytes(get("dat/" + name, digest))
        sys.path.insert(0, tmp)
        import service
        service.main()

if __name__ == "__main__":
    run()
