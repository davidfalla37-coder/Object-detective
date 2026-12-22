"""Verify versioned source routing and identical iPhone derivation without compiling a package."""
import os, re, subprocess, tempfile, shutil
from pathlib import Path

root={t:Path(os.environ['OD_INTEGRATED_'+t.upper()]) for t in ('free','pro','ios')}
paths={t:p/'app/src/main/assets/index-2.html' for t,p in root.items()}
h={t:p.read_text() for t,p in paths.items()}
for t,p in root.items():
    gradle=(p/'app/build.gradle').read_text()
    assert 'versionCode 69' in gradle and 'applicationId "com.objectdetective.app"' in gradle
    name={'free':'1.30.22','pro':'1.30.22-PRO-preview','ios':'1.30.22-iPhone-test'}[t]
    suffix={'free':'.test','pro':'.preview2','ios':'.iphonetest'}[t]
    assert f'versionName "{name}"' in gradle and f'applicationIdSuffix "{suffix}"' in gradle
    assert h[t].count('name="od-build" content="1.30.22"')==1
    assert 'https://kscnivjkldtssskwhsfk.supabase.co/functions/v1/lookup-barcode-preview' in h[t]
    scripts=re.findall(r'<script\b[^>]*>([\s\S]*?)</script\s*>',h[t],re.I)
    assert scripts
    with tempfile.TemporaryDirectory() as d:
        for i,js in enumerate(scripts):
            file=Path(d)/f'inline-{i}.js'
            file.write_text(js)
            subprocess.run(['node','--check',str(file)],check=True)
    print(t,'package suffix, version and inline scripts: PASS')
assert 'iPhone test source: Free parity 1.30.22' in h['ios']
assert 'apple-touch-icon.png' in h['ios'] and 'object-detective-icon-192.png' in h['ios']
assert '1.30.22' in h['free'] and '1.30.22' in h['pro']
with tempfile.TemporaryDirectory() as d:
    out=Path(d)/'iphone.html'
    subprocess.run(['python3',os.environ['OD_SYNC_IPHONE'],str(paths['free']),str(out)],check=True)
    assert out.read_text()==h['ios'],'iPhone candidate is not exact generated Free parity'
    # Execute ONLY the existing source transformation embedded in the AAB
    # workflow in a disposable directory, never Gradle, signing or deployment.
    wf=(root['free']/'.github/workflows/build-isolated-preview.yml').read_text()
    block=wf.split('- name: Configure production package source',1)[1].split("python3 - <<'PY'\n",1)[1].split('\n          PY',1)[0]
    program='\n'.join(line[10:] if line.startswith('          ') else line for line in block.splitlines())
    copy=Path(d)/'app/src/main/assets/index-2.html';copy.parent.mkdir(parents=True)
    shutil.copy(paths['free'],copy)
    subprocess.run(['python3','-c',program],check=True,cwd=d)
    prod=copy.read_text()
    assert "const FUNCTION_URL='https://gboyflbwcobhzbvpdtat.supabase.co/functions/v1/investigate-object';" in prod
    assert 'https://kscnivjkldtssskwhsfk.supabase.co/functions/v1/lookup-barcode"' in prod
    assert 'investigate-object-preview' not in prod and 'lookup-barcode-preview' not in prod and 'PREVIEW BUILD' not in prod
    assert 'name="od-build" content="1.30.22"' in prod
    print('Exact AAB source transform: production endpoints only; no compilation')
