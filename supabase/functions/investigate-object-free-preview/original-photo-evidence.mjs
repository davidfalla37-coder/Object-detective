// The Android Pro client numbers each original image inside a three-photo sheet.
// A sheet is never a single manufacturer label. Reject malformed boundaries.
export function originalPhotoEvidence(rows,count,sheets) {
  if (!Number.isInteger(count) || count<=5 || (count<=15 && count===sheets)) return rows;
  if (count>15 || sheets!==Math.ceil(count/3) || !Array.isArray(rows) || rows.length!==sheets) return [];
  const result=[];
  for (let i=0;i<sheets;i++) {
    const row=rows[i];
    if (row?.photoIndex!==i || typeof row.text!=='string' || row.text.length>5000) return [];
    if (!row.text.trim()) continue;
    const marks=[...row.text.matchAll(/^Photo (\d{1,2}): /gm)];
    if (!marks.length || marks[0].index!==0) return [];
    let previous=i*3;
    for(let j=0;j<marks.length;j++) {
      const number=Number(marks[j][1]);
      if(number<=previous || number>Math.min(i*3+3,count)) return [];
      previous=number;
      const text=row.text.slice(marks[j].index+marks[j][0].length,marks[j+1]?.index).trim();
      if(text)result.push({photoIndex:number-1,text:text.slice(0,1800)});
    }
  }
  return result;
}
