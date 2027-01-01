import {groupByDay} from './days';
import {Component, ChangeDetectionStrategy, signal, computed, isDevMode} from '@angular/core';
import {bootstrapApplication} from '@angular/platform-browser';
import {provideServiceWorker} from '@angular/service-worker';
import {FormsModule, ReactiveFormsModule, FormBuilder, Validators} from '@angular/forms';
import {DatePipe} from '@angular/common';
import {providePrimeNG} from 'primeng/config';
import Aura from '@primeuix/themes/aura';
import {ProgressBarModule} from 'primeng/progressbar';
import {createClient} from '@supabase/supabase-js';
import {key,url} from './config';

const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
const pairing=localStorage.getItem('rn-pair');
function day(d=new Date()){return new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,10)}
type Entry={payment?:string,kind?:string,id:string,date:string,amount:number,description:string,category:string,payer:string};
type Book=Record<string,Entry>;
const sum=(list:Entry[])=>list.reduce((a,b)=>a+b.amount,0);
@Component({selector:'app-root',imports:[ReactiveFormsModule,FormsModule,DatePipe,ProgressBarModule],
templateUrl:'./app.html',changeDetection:ChangeDetectionStrategy.OnPush})
class App{
 cloud=!!pairing; ready=signal(!pairing); syncError=signal(false); error=signal(''); busy=signal(false);
 user=signal(localStorage.getItem('payer')||'Raj'); people=['Raj','Nirali'];
 tabs=['Overview','Transactions','Reports','Settings']; icons=['home','list','chart-pie','cog'];
 tab=0; month=signal(day().slice(0,7)); search=signal(''); who=signal(''); cat=signal('');
 dark=signal(localStorage.getItem('theme')==='dark');
 data=signal<Book>(pairing?{}:JSON.parse(localStorage.getItem('rjnr1')||'{}'));
 categories=computed(()=>[...new Set(['Groceries','Dining','Transport','Bills','Shopping','Housing','Health','Other','Salary','Refund','Interest',...Object.values(this.data()).filter(x=>x.id.startsWith('cat:')).map(x=>x.category)])]);
 entries=computed(()=>Object.values(this.data()).filter(x=>x.date).sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id)));
 rows=computed(()=>this.entries().filter(x=>x.date.startsWith(this.month())));
 kind=signal(''); kinds=['Debit','Credit'];
 net(list:Entry[]){return list.reduce((a,x)=>a+(x.kind==='Credit'?x.amount:-x.amount),0)}
 credits=computed(()=>sum(this.rows().filter(x=>x.kind==='Credit')));
 debits=computed(()=>this.rows().filter(x=>x.kind!=='Credit'));
 payment=signal('');
 modeRecords=computed(()=>Object.values(this.data()).filter(x=>x.id.startsWith('method:')&&x.payment).sort((a,b)=>a.id.localeCompare(b.id)));
 methods=computed(()=>[...new Set([...this.modeRecords().map(x=>x.payment!),'Unspecified'])]);
 allMethods=computed(()=>[...new Set([...this.methods(),...this.entries().map(x=>x.payment||'Unspecified')])]);
 grouped=signal(localStorage.getItem('rn-layout')!=='flat');
 setGrouped(value:boolean){
  this.grouped.set(value);
  localStorage.setItem('rn-layout',value?'day':'flat');
 }
 recentSection=computed(()=>groupByDay(this.rows().slice(0,6),false,false));
 sections=computed(()=>groupByDay(this.filtered(),this.grouped(),this.sort()==='Oldest first'));
 sort=signal('Newest first');
 filterCount=computed(()=>[this.search().trim(),this.payment(),this.kind(),this.who(),this.cat()].filter(Boolean).length);
 resetFilters(){
  this.search.set('');
  this.payment.set('');this.kind.set('');this.who.set('');this.cat.set('');
  this.sort.set('Newest first');
 }
 sorts=['Newest first','Oldest first','Highest amount','Lowest amount','Category','Payment mode','Person','Description'];
 picker=signal('');query=signal('');pickingFilter=false;current='';
 choices=signal<string[]>([]);
 matches=computed(()=>this.choices().filter(x=>x.toLowerCase().includes(this.query().trim().toLowerCase())));
 choose(field:string,filter=false){
  this.pickingFilter=filter;
  const payment=field==='Payment mode';
  this.current=filter?(payment?this.payment():this.cat()):(payment?this.form.getRawValue().payment:this.form.getRawValue().category);
  const list=payment?(filter?this.allMethods():this.methods()):this.categories();
  this.choices.set([...new Set([...list,...(this.current?[this.current]:[])])]);
  this.query.set('');this.picker.set(field);
  const dialog=document.querySelector<HTMLDialogElement>('#picker')!;
  dialog.showModal();dialog.querySelector('input')?.focus()
 }
 pick(value:string){
  const payment=this.picker()==='Payment mode';
  if(this.pickingFilter)(payment?this.payment:this.cat).set(value);
  else (payment?this.form.controls.payment:this.form.controls.category).setValue(value);
  document.querySelector<HTMLDialogElement>('#picker')!.close()
 }
 editMethod(x:Entry){this.open('Rename payment mode');this.edit=x.id;this.name=x.payment!}
 archive(x:Entry){
  if(confirm('Remove this mode from new entries? Past entries keep their original label.'))
   this.run(async()=>{await this.write(x.id);this.payment.set('')})
 }
 byMode=computed(()=>this.allMethods().map(name=>{
  const rows=this.rows().filter(x=>(x.payment||'Unspecified')===name);
  return {name,debit:sum(rows.filter(x=>x.kind!=='Credit')),credit:sum(rows.filter(x=>x.kind==='Credit'))}
 }));
 matching=computed(()=>this.rows().filter(x=>(!this.payment()||(x.payment||'Unspecified')===this.payment())&&(!this.kind()||(x.kind||'Debit')===this.kind())&&(!this.who()||x.payer===this.who())&&(!this.cat()||x.category===this.cat())&&x.description.toLowerCase().includes(this.search().trim().toLowerCase())));
 filtered=computed(()=>{
  const order=this.sort(),list=[...this.matching()];
  switch(order){
   case 'Newest first':return list;
   case 'Oldest first':return list.reverse();
   case 'Highest amount':return list.sort((a,b)=>b.amount-a.amount);
   case 'Lowest amount':return list.sort((a,b)=>a.amount-b.amount);
   default:{
    const field=order==='Category'?'category':order==='Payment mode'?'payment':order==='Person'?'payer':'description';
    return list.sort((a,b)=>(a[field]||'Unspecified').localeCompare(b[field]||'Unspecified','en',{numeric:true,sensitivity:'base'}))
   }
  }
 });
 total=computed(()=>sum(this.debits())); budget=computed(()=>this.data()['budget:'+this.month()]?.amount||0);
 groups=computed(()=>this.categories().map(name=>({name,value:sum(this.debits().filter(x=>x.category===name))})).filter(x=>x.value).sort((a,b)=>b.value-a.value));
 colors=['#7056d9','#f39a72','#49b499','#edba48','#719adf','#d27ba5','#8e939f'];
 ring=computed(()=>{let p=0;return this.total()?'conic-gradient('+this.groups().map((g,i)=>this.colors[i%7]+' '+p+'% '+(p+=100*g.value/this.total())+'%').join(',')+')':'var(--line)'});
 changeKind(k:string){
  const category=this.form.getRawValue().category;
  this.form.patchValue({kind:k,category:k==='Credit'&&category==='Groceries'?'Other':category})
 }
 received(p:string){return sum(this.rows().filter(x=>x.kind==='Credit'&&x.payer===p))}
 paid(p:string){return sum(this.debits().filter(x=>x.payer===p))}
 daily(d:string){return this.net(this.rows().filter(x=>x.date===d))} validAmount(){const n=this.form.getRawValue().amount||0;return n<=999999999&&Math.abs(n*100-Math.round(n*100))<.0001} today(){return this.net(this.entries().filter(x=>x.date===day()))}
 year(){return this.net(this.entries().filter(x=>x.date.startsWith(this.month().slice(0,4))))}
 sum=sum; abs=Math.abs; min=Math.min;
 money(n:number){return '₹'+(Math.abs(n)/100).toLocaleString('en-IN',{maximumFractionDigits:2})}
 shift(n:number){const d=new Date(this.month()+'-01T12:00');d.setMonth(d.getMonth()+n);this.month.set(day(d).slice(0,7))}
 copying=signal('');
 async copyLink(){
  if(!pairing)return;
  try{
   await navigator.clipboard.writeText('https://rn-expenses.rsavaj7.workers.dev/?ngsw-bypass=true#pair='+encodeURIComponent(pairing));
   this.copying.set('Link copied');
   setTimeout(()=>this.copying.set(''),3500)
  }catch{this.error.set('Allow clipboard access to copy the private link.')}
 }
 handleInvite(){
  const hash=new URLSearchParams(location.hash.slice(1));
  if(!hash.has('pair'))return;
  const code=hash.get('pair')||'';
  history.replaceState(null,'',location.pathname);
  if(code===pairing)return;
  if(pairing&&!confirm('Switch this browser to another shared ledger?'))return;
  this.tab=3;
  this.pair(code);
 }
 constructor(){
  this.handleInvite();
  if(location.search==='?ngsw-bypass=true')history.replaceState(null,'',location.pathname);
  window.addEventListener('hashchange',()=>this.handleInvite());
  window.addEventListener('storage',e=>{if(!pairing&&e.key==='rjnr1')this.data.set(JSON.parse(e.newValue||'{}'))});
  window.addEventListener('storage',e=>{if(e.key==='rn-pair')location.reload()});
  if(pairing){
   this.refresh();
   setInterval(()=>{if(!document.hidden)this.refresh()},20000);
   window.addEventListener('focus',()=>this.refresh());
  }
 }
 async run(fn:()=>Promise<void>){
  if(this.busy())return;
  this.busy.set(true);this.error.set('');
  try{await fn()}catch(e:any){this.error.set(e.message||'Could not save. Please retry.')}finally{this.busy.set(false)}
 }
 pair(value:string){this.run(async()=>{
  const code=value.trim().toLowerCase();
  if(!/^[a-f0-9-]{36}$/.test(code))throw Error('Paste the full pairing code from Supabase.');
  const {error}=await db.rpc('rn_sync',{pairing:code});
  if(error)throw Error('Check the code, connection and pair-phones.sql setup.');
  localStorage.setItem('rn-pair',code);location.replace(location.pathname+'?ngsw-bypass=true')
 })}
 disconnect(){localStorage.removeItem('rn-pair');location.reload()}
 revision=0;
 refreshing=false;
 async refresh(){
  if(!pairing||this.refreshing)return;
  this.refreshing=true;
  const rev=this.revision,book:Book={};
  try{
   for(let i=0;;i+=500){
    const {data,error}=await db.rpc('rn_sync',{pairing,page_start:i});
    if(error)throw error;
    for(const row of data)book[row.id]=row;
    if(data.length<500)break;
   }
   if(rev===this.revision)this.data.set(book);
   this.ready.set(true);this.syncError.set(false)
  }catch{this.syncError.set(true)}finally{this.refreshing=false}
 }
 async write(id:string,fields?:Partial<Entry>){
  const next={...this.data()};
  if(fields)next[id]={...fields,id} as Entry;else delete next[id];
  if(pairing){
   const {error}=await db.rpc('rn_sync',{pairing,action_name:fields?'save':'delete',record_id:id,payload:next[id]||null});
   if(error)throw Error('Not saved. Check the connection and pairing code.');
   this.revision++;
   this.data.update(book=>{const copy={...book};if(fields)copy[id]=next[id];else delete copy[id];return copy});
   return
  }else localStorage.setItem('rjnr1',JSON.stringify(next));
  this.data.set(next)
 }

 theme(){this.dark.update(v=>!v);localStorage.setItem('theme',this.dark()?'dark':'light')}
 profile(p:string){this.user.set(p);localStorage.setItem('payer',p)}
 form=new FormBuilder().nonNullable.group({payment:['Unspecified'],kind:['Debit'],amount:[null as number|null,[Validators.required,Validators.min(.01)]],description:['',Validators.pattern(/\S/)],category:['Groceries'],payer:['Raj'],date:['',Validators.required]});
 edit=''; mode=signal(''); amount=0; name='';
 open(mode='Add entry',x?:Entry){
  this.error.set('');this.edit=x?.id||'';this.amount=this.budget()/100;this.name='';
  this.form.reset({payment:x?(x.payment||'Unspecified'):'Unspecified',kind:x?.kind||'Debit',amount:x?x.amount/100:undefined,description:x?.description||'',category:x?.category||'Groceries',payer:x?.payer||this.user(),date:x?.date||(day().startsWith(this.month())?day():this.month()+'-01')});
  
  this.mode.set(mode);setTimeout(()=>document.querySelector<HTMLInputElement>('dialog[open] input')?.focus())
 }
 save(more=false){this.run(async()=>{
  if(this.mode()==='Monthly budget')await this.write('budget:'+this.month(),{amount:Math.round(this.amount*100)});
  else if(this.mode().endsWith('payment mode')){
   const payment=this.name.trim().replace(/\s+/g,' ');
   if(!payment)throw Error('Enter a payment mode name.');
   if(this.methods().some(x=>x.toLowerCase()===payment.toLowerCase()&&x!==this.data()[this.edit]?.payment))
    throw Error('This payment mode already exists.');
   await this.write(this.edit||'method:'+Date.now()+'-'+crypto.randomUUID(),{payment});
   this.payment.set('')
  }
  else if(this.mode()==='New category'){
   if(!this.name.trim())throw Error('Enter a category name.');
   await this.write('cat:'+this.name.trim().toLowerCase(),{category:this.name.trim()})
  }else{
   if(this.form.invalid)throw Error('Check the amount, date and description.');
   const x=this.form.getRawValue();
   await this.write(this.edit||Date.now()+'-'+crypto.randomUUID(),{...x,description:x.description.trim(),amount:Math.round(x.amount!*100)});
   this.month.set(x.date.slice(0,7));this.search.set('');this.cat.set('');this.who.set('');this.kind.set('');this.payment.set('');
   if(more){this.open();this.form.patchValue({payment:x.payment,kind:x.kind,date:x.date,payer:x.payer,category:x.category});return}
  }
  this.mode.set('')
 })}
 remove(){if(confirm('Delete this entry permanently?'))this.run(async()=>{await this.write(this.edit);this.mode.set('')})}
 exportFile(csv:boolean){this.run(async()=>{
  const {default:{Workbook}}=await import('exceljs');const book=new Workbook(),s=book.addWorksheet('Transactions');
  s.addRow(['Date','Description','Category','Person','Payment mode','Type','Debit (INR)','Credit (INR)']);
  for(const x of this.rows())s.addRow([x.date,x.description,x.category,x.payer,x.payment||'Unspecified',x.kind||'Debit',x.kind==='Credit'?null:x.amount/100,x.kind==='Credit'?x.amount/100:null].map(v=>csv&&typeof v==='string'&&/^\s*[=+@-]/.test(v)?"'"+v:v));
  s.columns.forEach(c=>c.width=24);s.getRow(1).font={bold:true};
  const bytes=await (csv?book.csv:book.xlsx).writeBuffer();
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([new Uint8Array(bytes)]));a.download='RN-'+this.month()+(csv?'.csv':'.xlsx');a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 })}
}
bootstrapApplication(App,{providers:[providePrimeNG({theme:{preset:Aura}}),provideServiceWorker('ngsw-worker.js',{enabled:!isDevMode()})]});
