import base64,hashlib,json,pathlib,sys,zipfile
artifact,tier=sys.argv[1:]
expected={'bodyScale':'d633cafe2a02b630419553a7dca2d54a81c9e552','starterBattery':'39db9596e663d758cac962398d4de7068059a5ff','renaultBattery':'3b8ff7aed97610ff6449ebfdf24b4179e888ffbb','meganeFront':'30a0b469bf961c4e3d1ec971ed8ccf2a63bbb859','meganeRear':'4c4c584f5715602b3691a8a249c497f2e494616e','dualSense':'86754d1bb768315b9fb7cefdabfea2e90e38c002','gShockGA2000':'23f8cfab7b77ffb3a2cb8e26f207b7f18818895d'}
routes={'free':'investigate-object-free-preview','pro':'investigate-object-preview','ios':'investigate-object-free-preview','production':'investigate-object'}
def verify(html,web=False):
 assert 'content="1.30.24"' in html
 assert "const FUNCTION_URL='https://gboyflbwcobhzbvpdtat.supabase.co/functions/v1/"+routes[tier]+"';" in html
 assert ('functions/v1/lookup-barcode-preview' not in html) if tier=='production' else ('functions/v1/lookup-barcode-preview' in html)
 assert 'PREVIEW BUILD' not in html if tier=='production' else True
 for marker in ['id="od-bottom-nav"','restoreHistoryPhotos(item.id)','async function saveInvestigation(data)','OD_COMPARISON_ZOOM_START','namedSeries']:
  assert marker in html,marker
 photos,_=json.JSONDecoder().raw_decode(html.split('const OD_PACKAGED_REFERENCE_PHOTOS=',1)[1])
 assert set(photos)==set(expected)
 for key,digest in expected.items():
  v=photos[key]
  blob=pathlib.Path(v).read_bytes() if web else base64.b64decode(v.split(',',1)[1])
  assert hashlib.sha1(blob).hexdigest()==digest,key
 print(tier,'all seven original photos and source markers verified', 'web' if web else 'Android')
with zipfile.ZipFile(artifact) as z:
 assert z.testzip() is None
 prefix='base/assets/' if tier=='production' else 'assets/'
 html=z.read(prefix+'index-2.html').decode()
 verify(html)
 if tier=='ios':
  assert z.read(prefix+'index.html').decode()==html
  verify(pathlib.Path('index.html').read_text(),web=True)
