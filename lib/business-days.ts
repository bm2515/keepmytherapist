export function dateOnly(date:Date) {
  return date.toISOString().slice(0,10);
}

export function addBusinessDays(start:string,days:number) {
  const date = new Date(`${start}T12:00:00Z`);
  for (let remaining=days;remaining>0;) {
    date.setUTCDate(date.getUTCDate()+1);
    if (date.getUTCDay()!==0 && date.getUTCDay()!==6) remaining--;
  }
  return dateOnly(date);
}
