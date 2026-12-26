// Staged transport-level daily investigation cap, not a currency budget.
// No default value. A trusted deployment owner must choose a positive cap
// informed by provider prices, worst-case multi-model calls and spend controls.
export function validGlobalDailyLimit(value){return Number.isInteger(value)&&value>=1&&value<=100000}
export function readGlobalDailyLimit(env){
 const value=env?.OD_AI_GLOBAL_DAILY_LIMIT;
 if(typeof value!=="string"||!/^[1-9][0-9]{0,5}$/.test(value))return null;
 const n=Number(value);return validGlobalDailyLimit(n)?n:null;
}
