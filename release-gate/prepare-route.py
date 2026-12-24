from pathlib import Path
import sys
tier=sys.argv[1]
p=Path('app/src/main/assets/index-2.html')
s=p.read_text()
old="const FUNCTION_URL='https://gboyflbwcobhzbvpdtat.supabase.co/functions/v1/investigate-object-preview';"
if tier in ('free','production'):
 assert s.count(old)==1
 route='investigate-object-free-preview' if tier=='free' else 'investigate-object'
 s=s.replace(old,"const FUNCTION_URL='https://gboyflbwcobhzbvpdtat.supabase.co/functions/v1/"+route+"';")
 if tier=='production':
  barcode='https://kscnivjkldtssskwhsfk.supabase.co/functions/v1/lookup-barcode-preview'
  assert s.count(barcode)==1
  s=s.replace(barcode,barcode.removesuffix('-preview'))
  badge='<span class="brand-status"><i></i> PREVIEW BUILD</span>'
  assert s.count(badge)==1
  s=s.replace(badge,'')
 p.write_text(s)
