export function parseGbpRange(value) {
  const m=String(value??"").trim().match(/^£\s*([\d,]+(?:\.\d{1,2})?)\s*(?:[–—-]|to)\s*£?\s*([\d,]+(?:\.\d{1,2})?)$/i);
  if(!m)return null;
  const low=Number(m[1].replace(/,/g,"")),high=Number(m[2].replace(/,/g,""));
  return Number.isFinite(low)&&Number.isFinite(high)&&low>=0&&high>=low&&high<=10000000?{low,high}:null;
}
export function combineGbpRanges(first,second,uncertain) {
  if(!first||!second)return null;
  const lo=Math.max(first.low,second.low),hi=Math.min(first.high,second.high);
  if(lo>hi)return null;
  const margin=uncertain?0.82:0.9;
  const low=Math.max(0,Math.floor(lo*margin)),high=Math.ceil(hi/margin);
  if(high>Math.max(10,low*3))return null;
  return {low,high};
}

