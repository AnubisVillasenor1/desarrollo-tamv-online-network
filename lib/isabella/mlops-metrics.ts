export interface DriftMetric {
  featureName:string;ksStatistic:number;ksPValue:number;psiScore:number;mmdDistance:number;driftDetected:boolean;sampleSizeReference:number;sampleSizeCurrent:number;
}
function validateSamples(value:unknown,width:number):asserts value is number[][]{
  if(!Array.isArray(value)||value.length<2||value.length>300)throw new TypeError("DRIFT_SAMPLE_SIZE_INVALID");
  for(const row of value)if(!Array.isArray(row)||row.length!==width||row.some(v=>typeof v!=="number"||!Number.isFinite(v)))throw new TypeError("DRIFT_FEATURE_SCHEMA_INVALID");
}
function ksStatistic(left:number[],right:number[]):number{
  const a=[...left].sort((x,y)=>x-y),b=[...right].sort((x,y)=>x-y);let i=0,j=0,d=0;
  while(i<a.length||j<b.length){const value=Math.min(i<a.length?a[i]:Infinity,j<b.length?b[j]:Infinity);while(i<a.length&&a[i]<=value)i++;while(j<b.length&&b[j]<=value)j++;d=Math.max(d,Math.abs(i/a.length-j/b.length));}
  return Math.min(1,d);
}
function ksPValue(d:number,n:number,m:number):number{
  const effective=Math.sqrt(n*m/(n+m)),lambda=(effective+0.12+0.11/Math.max(effective,1e-9))*d;if(lambda<=0)return 1;
  let sum=0;for(let k=1;k<=100;k++){const term=Math.exp(-2*k*k*lambda*lambda);sum+=(k%2?1:-1)*term;if(term<1e-14)break;}
  return Math.min(1,Math.max(0,2*sum));
}
function psiScore(reference:number[],current:number[],bins=10):number{
  const sorted=[...reference].sort((a,b)=>a-b),edges=Array.from({length:bins-1},(_,i)=>sorted[Math.min(sorted.length-1,Math.floor((i+1)*sorted.length/bins))]);
  const ref=Array(bins).fill(0) as number[],cur=Array(bins).fill(0) as number[];
  const bucket=(v:number)=>{let i=0;while(i<edges.length&&v>edges[i])i++;return Math.min(bins-1,i);};
  for(const v of reference)ref[bucket(v)]++;for(const v of current)cur[bucket(v)]++;
  let total=0;for(let i=0;i<bins;i++){const e=(ref[i]+0.5)/(reference.length+bins*0.5),a=(cur[i]+0.5)/(current.length+bins*0.5);total+=(a-e)*Math.log(a/e);}
  return Math.min(1_000_000,Math.max(0,total));
}
function mmdRbf(reference:number[],current:number[]):number{
  const all=[...reference,...current],mean=all.reduce((s,v)=>s+v,0)/all.length,variance=all.reduce((s,v)=>s+(v-mean)**2,0)/all.length;
  const gamma=1/Math.max(2*variance,1e-9),kernel=(a:number,b:number)=>Math.exp(-gamma*(a-b)**2);
  const avg=(left:number[],right:number[])=>{let sum=0;for(const a of left)for(const b of right)sum+=kernel(a,b);return sum/(left.length*right.length);};
  return Math.sqrt(Math.max(0,Math.min(1_000_000,avg(reference,reference)+avg(current,current)-2*avg(reference,current))));
}
export function computeDistributionDrift(input:{featureNames:string[];reference:number[][];current:number[][];psiThreshold?:number;ksAlpha?:number}):DriftMetric[]{
  const {featureNames,reference,current}=input;
  if(!Array.isArray(featureNames)||featureNames.length<1||featureNames.length>32||featureNames.some(n=>typeof n!=="string"||!n.trim()||n.length>128)||new Set(featureNames).size!==featureNames.length)throw new TypeError("DRIFT_FEATURE_NAMES_INVALID");
  validateSamples(reference,featureNames.length);validateSamples(current,featureNames.length);
  const threshold=input.psiThreshold??0.25,alpha=input.ksAlpha??0.01;
  if(!Number.isFinite(threshold)||threshold<=0||threshold>10||!Number.isFinite(alpha)||alpha<=0||alpha>=1)throw new TypeError("DRIFT_THRESHOLD_INVALID");
  return featureNames.map((featureName,index)=>{const a=reference.map(r=>r[index]),b=current.map(r=>r[index]),ks=ksStatistic(a,b),p=ksPValue(ks,a.length,b.length),psi=psiScore(a,b),mmd=mmdRbf(a,b);
    return {featureName,ksStatistic:ks,ksPValue:p,psiScore:psi,mmdDistance:mmd,driftDetected:p<alpha||psi>=threshold,sampleSizeReference:a.length,sampleSizeCurrent:b.length};});
}
