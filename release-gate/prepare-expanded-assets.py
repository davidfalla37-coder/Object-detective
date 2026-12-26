"""Download only reviewed openly licensed originals for local/CI QA; no user data."""
from pathlib import Path
import hashlib, urllib.request, os
from urllib.parse import quote
assets=Path(os.getenv('OD_QA_ASSET_DIR','.od-expanded-reference-cache'))
assets.mkdir(exist_ok=True)
# Approved reference files and earlier independent QA input files. The input and
# reference in each pair are different originals. No author photos redistributed here.
FILES={
 'dock':('Dell_E-Port_II_PR03X-2200.jpg','95c873113f1ac1067e71cf4aa3e5e5855a766dbb',9148991),
 'ups':('APC_BR700G-TW_20140114.jpg','06bdeb7753e5126ed9786c2bf0cabe19e8b6c458',3083374),
 'phone':('Nokia_3120_mobile_phone.jpg','530d851bf8cfdf841c6697967e83332a9c362966',None),
 'harmonica':('Harmonica.jpg','8ad6e53dcfc582087cf9efec59c472edb93df544',None),
 'dock-input':('Top_view_of_a_Dell_D-Dock_PD01X_with_docking_controls.jpg','0c8ef39ea9ae24e73603e19d25cb40ff70c8ebae',2788934),
 'ups-input':('Apc_backup-ups_xs_1000_observe.jpg','c311089243032ea84196eff3d611540c1d692d7a',1726259),
 'phone-input':('Nokia_3310_mobile_phone.jpg','7a6b43af942a0f8f435b6f6c61546d852ca1e1b3',7671578),
 'harmonica-input':('Marine_Band_harmonica_in_box.jpg','d40ab161d25f154faf27c64fcaaa92635dc9e402',716552),
 'meter-input':('Fluke_87_multimeter_front.jpg','94fc7a6b73d7cd33d9df0f09db2f75736d7c7e37',1141325),
 'meter':('Fluke_17B.jpg','fc7c3b2d242c6b26787a24922fcbeb6cd0143e7b',1317983),
 'derailleur-input':('SHIMANO_RD-M310.jpg','f0d1f9060b2bd10fa86642d8fe010c80d3bcf516',989138),
 'derailleur':('Shimano_Deore_Rear_Derailleur.JPG','85c8f289439c041900103d17d9c7b62ebf8c253e',317437),
 'sewing-input':('Singer222k.jpg','92450ca5504af6103274bb2bcb2994e6e95017eb',433253)
}
for key,(name,expected,size) in FILES.items():
 path=assets/(key+'.jpg')
 if path.exists(): data=path.read_bytes()
 else:
  # Commons original file paths are the documented MD5-prefix convention.
  h=hashlib.md5(name.encode()).hexdigest()
  url='https://upload.wikimedia.org/wikipedia/commons/'+h[0]+'/'+h[:2]+'/'+quote(name)
  request=urllib.request.Request(url,headers={'User-Agent':'ObjectDetectiveReferenceQA/1.0 (https://github.com/davidfalla37-coder/Object-detective)'})
  with urllib.request.urlopen(request,timeout=45) as r:
   if not r.geturl().startswith('https://upload.wikimedia.org/'):raise ValueError('Unexpected asset redirect')
   data=r.read(15_000_001)
 if len(data)>15_000_000 or size is not None and len(data)!=size or not data.startswith(b'\xff\xd8') or hashlib.sha1(data).hexdigest()!=expected:raise ValueError('Original photo validation failed: '+key)
 path.write_bytes(data);print(key,len(data),expected)
