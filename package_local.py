"""Stage a static installer-only page and validate output formats after release.py."""
import hashlib,shutil,struct,zipfile,sys,plistlib
from pathlib import Path
dest=Path(sys.argv[1])
dest.mkdir(exist_ok=True,parents=True)
shutil.copyfile("download.js",dest/"download.js")
cards=[]
checks=[]
for name,title,info in [('Windows-x64','Windows','Windows 10 / 11 · x64'),('Mac-Universal','Mac','macOS 13 이상 · Intel / Apple Silicon')]:
    src=Path('../BabyOffice-'+name+'.zip')
    with zipfile.ZipFile(src) as z:
        assert not z.testzip()
        assert z.read('BabyOffice/SECURITY.md')==Path('SECURITY.md').read_bytes()
        if name.startswith('Windows'):
            for exe in ['BabyOffice.exe','OfficeChat.exe']:
                data=z.read('BabyOffice/'+exe)
                pe=struct.unpack_from('<I',data,60)[0]
                assert data[pe:pe+6]==b'PE\0\0\x64\x86'
                Path(exe).write_bytes(data)
        else:
            key='BabyOffice/Baby Office.app/Contents/'
            assert plistlib.loads(z.read(key+'Info.plist'))['CFBundleShortVersionString']=='0.16.0'
            assert z.getinfo(key+'MacOS/BabyOffice').external_attr>>16&0o111
            data=z.read(key+'MacOS/BabyOffice')
            assert struct.unpack_from('>II',data)==(0xcafebabe,2)
            for pos,cpu in [(8,0x01000007),(28,0x0100000c)]:
                arch,_,offset,length,pow2=struct.unpack_from('>IIIII',data,pos)
                assert cpu==arch and offset%(2**pow2)==0 and offset+length<=len(data)
                assert struct.unpack_from('<II',data,offset)==(0xfeedfacf,cpu)
        for item in [b'showDirectoryPicker',b'codexReview',b'tailscale.exe',b'/v1/status',b'folderConnect']:
            assert item not in data,item
    fn='BabyOffice-Local-0.16.0-'+name+'.zip'
    shutil.copyfile(src,dest/fn)
    shutil.copyfile(src,dest/src.name)
    digest=hashlib.sha256(src.read_bytes()).hexdigest()
    checks.append(digest+'  '+fn)
    cards.append(f'<article><h2>{title}</h2><p>{info}</p><a download href="{fn}">{title} ZIP 다운로드 ↓</a><details><summary>SHA-256</summary><code>{digest}</code></details></article>')
for doc in ['SECURITY','README']:shutil.copyfile(doc+'.md',dest/(doc+'.txt'))
(dest/'SHA256SUMS.txt').write_text('\n'.join(checks)+'\n')
(dest/'index.html').write_text('''<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><title>Baby Office Local 다운로드</title>
<style>body{background:#f6f4fd;color:#262139;font:16px/1.7 system-ui;margin:0}main{max-width:780px;margin:8vh auto;padding:24px}b,a{color:#6042be}h1{font-size:clamp(28px,5vw,42px);letter-spacing:-1.5px;margin:.25em 0}section{display:flex;flex-wrap:wrap;gap:15px;margin:1.8em 0}article{flex:1 1 245px;min-width:0;background:white;padding:26px;border-radius:20px;border:1px solid #e5dff3}h2{margin:0}article a{display:block;padding:.8em;background:#6347bf;text-decoration:none;color:white;text-align:center;border-radius:12px;font-weight:bold}details{margin-top:1em;color:#72658e;font-size:13px;cursor:pointer}code{overflow-wrap:anywhere}footer{color:#57536f;font-size:14px}button{border:none;background:#eee9ff;color:#503994;cursor:pointer;border-radius:8px;padding:10px 12px;font-weight:bold;margin:10px 6px 0 0}input{width:94%;margin-top:10px}article div p{font-size:14px;color:#523d86;overflow-wrap:anywhere}button:hover{background:#e0d7ff}</style><main><b>로컬 전용　·　v0.16.0 베타</b><h1>Baby Office Local</h1>앱 안에서 저장이 안 되면 ZIP 주소를 복사해 Chrome이나 Edge에서 여세요. 이 페이지는 세션 폴더를 읽지 않습니다.<section>'''+''.join(cards)+'''</section><footer>이전 웹 탭을 닫고 ZIP을 푼 뒤 BabyOffice.exe 또는 Baby Office.app을 실행하세요. 회사 기기에서는 승인 절차를 따르세요. 개발자 서명과 Apple 공증은 아직 없습니다.<p><a href="README.txt">설치 안내</a>　<a href="SECURITY.txt">보안 점검표</a>　<a href="SHA256SUMS.txt">파일 검증값</a></p></footer></main><script src="download.js"></script></html>''')
print(*checks,sep='\n')
