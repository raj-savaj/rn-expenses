type Transaction = {date:string; amount:number; kind?:string};
type Section<T> = {date:string; items:T[]; debit:number; credit:number};

// The incoming list already has the requested sort and filters applied.
export function groupByDay<T extends Transaction>(entries:T[], grouped:boolean, oldestFirst:boolean):Section<T>[] {
  if (!entries.length) return [];
  if (!grouped) return [{date:'',items:entries,debit:0,credit:0}];
  const days = new Map<string,Section<T>>();
  for (const entry of entries) {
    let day = days.get(entry.date);
    if (!day) {
      day = {date:entry.date,items:[],debit:0,credit:0};
      days.set(entry.date,day);
    }
    day.items.push(entry);
    if (entry.kind==='Credit') day.credit+=entry.amount;
    else day.debit+=entry.amount;
  }
  return [...days.values()].sort((a,b)=>oldestFirst
    ? a.date.localeCompare(b.date)
    : b.date.localeCompare(a.date));
}
