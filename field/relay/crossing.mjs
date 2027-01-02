// The first call is an endpoint, not an elapsed interval.
// The caller must explicitly know the counting convention.
export function intervals(start,stop,stride){
 if(!['0','1'].includes(start)||!['1','2'].includes(stride)||!/^\d{1,6}$/.test(stop)||Number(stop)<=Number(start))return null;
 const steps=Number(stop)-Number(start),n=steps/Number(stride);
 return {steps,n,whole:Number.isInteger(n)};
}
