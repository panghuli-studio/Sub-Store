const rtf=new Intl.RelativeTimeFormat('zh-CN',{numeric:'always'});
export function ago(iso){const s=Math.max(1,(Date.now()-new Date(iso).getTime())/1000);for(const [unit,size] of [['day',86400],['hour',3600],['minute',60],['second',1]])if(s>=size)return rtf.format(-Math.floor(s/size),unit)}
export function exactTime(iso){return new Date(iso).toLocaleString('zh-CN',{hour12:false})}
