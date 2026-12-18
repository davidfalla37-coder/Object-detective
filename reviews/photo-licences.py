import json,urllib.request,urllib.parse,time,re,html,os
out={}
def clean(s):
    return ' '.join(html.unescape(re.sub('<[^>]+>',' ',s)).split())[:400]
titles=json.load(open('reviews/photo-shortlist.json'))
for i in range(0,len(titles),20):
    params=dict(action='query',titles='|'.join('File:'+t for t in titles[i:i+20]),prop='imageinfo',iiprop='url|extmetadata|mime|sha1',iiextmetadatafilter='Artist|LicenseShortName|LicenseUrl|Credit|Restrictions|ImageDescription|Attribution',iiurlwidth=500,format='json',formatversion=2,maxlag=5)
    try:
        req=urllib.request.Request('https://commons.wikimedia.org/w/api.php?'+urllib.parse.urlencode(params),headers={'User-Agent':'ObjectDetectiveReferenceAudit/1.0 (https://github.com/davidfalla37-coder/Object-detective)'})
        with urllib.request.urlopen(req,timeout=35) as r:
            j=json.load(r)
        if 'error' in j:
            print(j['error'].get('code'));break
        for page in j['query']['pages']:
            if not page.get('imageinfo'):continue
            p=page['imageinfo'][0];m=p.pop('extmetadata',{})
            p.update({k:clean(v.get('value','')) for k,v in m.items()})
            out[page['title'][5:].replace(' ','_')]=p
        time.sleep(1.5)
    except Exception as e:
        print(str(e)[:90]);break
json.dump(out,open('licences.json','w'))
print('Metadata',len(out),'Requested',len(titles))
