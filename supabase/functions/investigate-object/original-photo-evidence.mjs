// Keep OCR identity evidence bound to the actual original photograph.
// Shared by Free preview, Pro preview and production on their next approved deploy.
// The iPhone web tester uses Free's service. No extra model calls or photo storage.
function validDirectRows(rows,count,min=0,max=count-1){
  if(!Array.isArray(rows)||rows.length>count*2)return [];
  if(rows.some(r=>!r||!Number.isInteger(r.photoIndex)||r.photoIndex<min||r.photoIndex>max||typeof r.text!=='string'))return [];
  return rows.filter(r=>r.text.trim()).map(r=>({photoIndex:r.photoIndex,text:r.text.slice(0,1800)}));
}
export function originalPhotoEvidence(rows,count,sheets){
  if(!Number.isInteger(sheets)||sheets<1||sheets>15)return [];
  // Older direct callers may omit the count; use submitted originals only.
  if(count==null)count=sheets;
  if(!Number.isInteger(count)||count<1||count>15)return [];
  if(count===sheets)return validDirectRows(rows,count);
  if(count<=5||sheets!==Math.ceil(count/3)||!Array.isArray(rows)||rows.length!==sheets)return [];
  // New Pro clients include structured original-photo rows within each sheet.
  // Legacy clients still provide their numbered text; never mix the two formats.
  const structured=rows.some(r=>Object.hasOwn(r||{},'originalPhotos'));
  const result=[];
  for(let i=0;i<sheets;i++){
    const row=rows[i],first=i*3,last=Math.min(first+2,count-1);
    if(row?.photoIndex!==i)return [];
    if(structured){
      const originals=row.originalPhotos;
      if(!Array.isArray(originals)||originals.length>last-first+1||
        originals.some(r=>!r||!Number.isInteger(r.photoIndex)||r.photoIndex<first||r.photoIndex>last||typeof r.text!=='string')||
        new Set(originals.map(r=>r.photoIndex)).size!==originals.length)return [];
      result.push(...validDirectRows(originals,count,first,last));
      continue;
    }
    if(typeof row.text!=='string'||row.text.length>5000)return [];
    if(!row.text.trim())continue;
    const marks=[...row.text.matchAll(/^Photo (\d{1,2}): /gm)];
    if(!marks.length||marks[0].index!==0)return [];
    let previous=first;
    for(let j=0;j<marks.length;j++){
      const number=Number(marks[j][1]);
      if(number<=previous||number>last+1)return [];
      previous=number;
      const text=row.text.slice(marks[j].index+marks[j][0].length,marks[j+1]?.index).trim();
      if(text)result.push({photoIndex:number-1,text:text.slice(0,1800)});
    }
  }
  return result;
}

