"""Run with Python 3.10+, Pillow and Go 1.27.5. Builds two platform archives."""
import io,os,struct,subprocess,tempfile,zipfile,plistlib,re,hashlib
from pathlib import Path
from PIL import Image,ImageDraw
os.chdir(Path(__file__).resolve().parent)
def compile_go(name,system,arch,flags=''):
    subprocess.run(['go','build','-trimpath','-ldflags=-s -w '+flags,'-o',str(name),'.'],check=True,env=dict(os.environ,CGO_ENABLED='0',GOOS=system,GOARCH=arch))

def universal(slices):
    output=bytearray(struct.pack('>II',0xcafebabe,len(slices)))
    entries=bytearray()
    body=bytearray()
    cursor=len(output)+20*len(slices)
    for f in slices:
        data=f.read_bytes()
        magic,cpu,sub=struct.unpack_from('<III',data)
        assert magic==0xfeedfacf
        pad=(-cursor)%16384
        body.extend(bytes(pad))
        cursor+=pad
        entries.extend(struct.pack('>IIIII',cpu,sub,cursor,len(data),14))
        body.extend(data)
        cursor+=len(data)
    return output+entries+body

def icon():
    rows=re.findall(r'"([01]{13})"',Path('web/app.js').read_text())
    assert len(rows)==10
    im=Image.new('RGBA',(1024,1024))
    g=ImageDraw.Draw(im)
    g.rounded_rectangle((70,70,954,954),184,fill='#7153de')
    for j,row in enumerate(rows):
        for i,v in enumerate(row):
            if v=='1':
                x,y=148+i*56,232+j*56
                g.rectangle((x,y,x+55,y+55),fill='white')
    buf=io.BytesIO()
    im.save(buf,format='ICNS')
    return buf.getvalue()

def archive(root,destination):
    with zipfile.ZipFile(destination,'w',zipfile.ZIP_DEFLATED) as z:
        for p in sorted(root.rglob('*')):
            z.write(p,p.relative_to(root))
        for f in ['README.md','SECURITY.md','THREE-LICENSE','web/LICENSE']:
            z.write(f,'BabyOffice/'+Path(f).name)
    with zipfile.ZipFile(destination) as z: assert z.testzip()==None
    print(destination,hashlib.sha256(destination.read_bytes()).hexdigest())

with tempfile.TemporaryDirectory() as t:
    root=Path(t)
    app=root/'mac/BabyOffice/Baby Office.app/Contents'
    (app/'Resources').mkdir(parents=True)
    (app/'MacOS').mkdir()
    (app/'Info.plist').write_bytes(plistlib.dumps(dict(CFBundleName='Baby Office',CFBundleDisplayName='Baby Office',CFBundleIdentifier='local.babyoffice.desktop',CFBundleExecutable='BabyOffice',CFBundlePackageType='APPL',CFBundleVersion='16',CFBundleShortVersionString='0.16.0',CFBundleInfoDictionaryVersion='6.0',CFBundleIconFile='Office.icns',LSMinimumSystemVersion='13.0',LSUIElement=True,NSHighResolutionCapable=True)))
    (app/'Resources/Office.icns').write_bytes(icon())
    slices=[root/'amd64',root/'arm64']
    for f in slices:compile_go(f,'darwin',f.name)
    binary=app/'MacOS/BabyOffice'
    binary.write_bytes(universal(slices))
    binary.chmod(0o755)
    archive(root/'mac',Path('../BabyOffice-Mac-Universal.zip'))
    win=root/'win/BabyOffice'
    win.mkdir(parents=True)
    compile_go(win/'BabyOffice.exe','windows','amd64','-H=windowsgui')
    compile_go(win/'OfficeChat.exe','windows','amd64')
    archive(root/'win',Path('../BabyOffice-Windows-x64.zip'))
