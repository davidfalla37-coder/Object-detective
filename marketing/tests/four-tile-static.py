from pathlib import Path
from html.parser import HTMLParser
import xml.etree.ElementTree as ET
root=Path.cwd()
site="https://davidfalla37-coder.github.io/Object-detective/"
class Page(HTMLParser):
 def __init__(self):super().__init__();self.tags=[]
 def handle_starttag(self,t,attrs):self.tags.append((t,dict(attrs)))
 def one(self,tag,attr,key):
  return [a for t,a in self.tags if t==tag and a.get(attr)==key][0]
paths=['','marketing/identify-unknown-tool.html','marketing/identify-replacement-part.html','marketing/research-secondhand-value.html']
sitemap=ET.parse(root/'sitemap.xml')
assert {x.text for x in sitemap.findall('.//{http://www.sitemaps.org/schemas/sitemap/0.9}loc')}=={site+p for p in paths}
for p in paths:
 f=root/(p or 'index.html');page=Page();page.feed(f.read_text())
 assert page.one('link','rel','canonical')['href']==site+p
 assert page.one('meta','name','description')['content']
 assert 'noindex' not in f.read_text().lower()
 assert not any(t in ('input','form') for t,a in page.tags)
 for t,a in page.tags:
  v=a.get('href') or a.get('src')
  if v and not v.startswith(('http:','https:','#','mailto:')):assert (f.parent/v).exists(),v
 assert any(t=='a' and 'play.google.com/store/apps/details?id=com.objectdetective.app' in a.get('href','') for t,a in page.tags)
 if not p:assert page.one('meta','name','google-site-verification')['content']
print("PASS sitemap, canonical URLs, 3 helpful guides, verification metadata, Play links, no uploads")
