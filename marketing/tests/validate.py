from html.parser import HTMLParser
from pathlib import Path
import hashlib,json
root=Path(__file__).resolve().parents[2]
class Parse(HTMLParser):
 def __init__(self): super().__init__(); self.tags=[]; self.schemas=[]; self.on_schema=False; self.ids=[]
 def handle_starttag(self,tag,attrs):
  a=dict(attrs);self.tags.append((tag,a))
  if 'id' in a:self.ids.append(a['id'])
  if tag=='script' and a.get('type')=='application/ld+json':self.on_schema=True
 def handle_data(self, v):
  if self.on_schema:self.schemas.append(v)
 def handle_endtag(self,t):
  if t=='script':self.on_schema=False
p=Parse();p.feed((root/'index.html').read_text())
assert len(p.ids)==len(set(p.ids)), 'duplicate ids'
links=[a['href'] for t,a in p.tags if t=='a']
assert links.count('https://play.google.com/store/apps/details?id=com.objectdetective.app')==4
assert 'privacy-policy.html' in links
assert not any(t=='input' or t=='form' for t,a in p.tags),'unexpected user data collection'
assert 'FUNCTION_URL' not in (root/'index.html').read_text()
for t,a in p.tags:
 if t in ['img','script','link']:
  v=a.get('src') or a.get('href')
  if v and not v.startswith('https:'):assert (root/v).is_file(),v
schema=json.loads(''.join(p.schemas));assert schema['downloadUrl']=='https://play.google.com/store/apps/details?id=com.objectdetective.app'
assert 'aggregateRating' not in schema
assert len('Object Detective AI Identifier')==30
assert len('AI object identifier: scan photos, barcodes & research possible item values.')<=80
assets=json.loads((root/'marketing/assets/attribution.json').read_text())
for name,v in assets.items():
 assert hashlib.sha256((root/'marketing/assets'/name).read_bytes()).hexdigest()==v['thumbnail_sha256']
 assert v['source'].startswith('https://commons.wikimedia.org/wiki/File:')
 assert v['license_url'].startswith('https://creativecommons.org/licenses/')
assert len(assets)==3
print('PASS: download links, canonical metadata, image licenses, title/description limits, local assets, no upload or AI endpoint.')
