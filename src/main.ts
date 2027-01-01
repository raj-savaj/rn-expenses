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

const db=url && key ? createClient(url,key):null;
function day(d=new Date()){return new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,10)}
type Entry={kind?:string,id:string,date:string,amount:number,description:string,category:string,payer:string};
type Book=Record<string,Entry>;
const sum=(list:Entry[])=>list.reduce((a,b)=>a+b.amount,0);
@Component({selector:'app-root',imports:[ReactiveFormsModule,FormsModule,DatePipe,ProgressBarModule],
templateUrl:'./app.html',changeDetection:ChangeDetectionStrategy.OnPush})
class App{
 cloud=!!db; ready=signal(!db); error=signal(''); busy=signal(false);
 user=signal(localStorage.getItem('payer')||'Raj'); people=['Raj','Nirali'];
 tabs=['Overview','Transactions','Reports','Settings']; icons=['home','list','chart-pie','cog'];
 tab=0; month=signal(day().slice(0,7)); search=signal(''); who=signal(''); cat=signal('');
 dark=signal(localStorage.getItem('theme')==='dark');
 data=signal<Book>(db?{}:JSON.parse(localStorage.getItem('rjnr1')||'{}'));
 categories=computed(()=>[...new Set(['Groceries','Dining','Transport','Bills','Shopping','Housing','Health','Other','Salary','Refund','Interest',...Object.values(this.data()).filter(x=>x.id.startsWith('cat:')).map(x=>x.category)])]);
 entries=computed(()=>Object.values(this.data()).filter(x=>x.date).sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id)));
 rows=computed(()=>this.entries().filter(x=>x.date.startsWith(this.month())));
 kind=signal(''); kinds=['Debit','Credit'];
 net(list:Entry[]){return list.reduce((a,x)=>a+(x.kind==='Credit'?x.amount:-x.amount),0)}
 credits=computed(()=>sum(this.rows().filter(x=>x.kind==='Credit')));
 debits=computed(()=>this.rows().filter(x=>x.kind!=='Credit'));
 filtered=computed(()=>this.rows().filter(x=>(!this.kind()||(x.kind||'Debit')===this.kind())&&(!this.who()||x.payer===this.who())&&(!this.cat()||x.category===this.cat())&&x.description.toLowerCase().includes(this.search().toLowerCase())));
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
 daily(d:string){return this.money(this.net(this.rows().filter(x=>x.date===d)))} validAmount(){const n=this.form.getRawValue().amount||0;return n<=999999999&&Math.abs(n*100-Math.round(n*100))<.0001} today(){return this.net(this.entries().filter(x=>x.date===day()))}
 year(){return this.net(this.entries().filter(x=>x.date.startsWith(this.month().slice(0,4))))}
 sum=sum; abs=Math.abs; min=Math.min;
 money(n:number){return (n<0?'−₹':'₹')+(Math.abs(n)/100).toLocaleString('en-IN',{maximumFractionDigits:2})}
 shift(n:number){const d=new Date(this.month()+'-01T12:00');d.setMonth(d.getMonth()+n);this.month.set(day(d).slice(0,7))}
 constructor(){
  window.addEventListener('storage',e=>{if(!db&&e.key==='rjnr1')this.data.set(JSON.parse(e.newValue||'{}'))});
  if(db)db.auth.getSession().then(r=>{if(r.data.session)this.connect()});
 }
 async run(fn:()=>Promise<void>){
  if(this.busy())return;
  this.busy.set(true);this.error.set('');
  try{await fn()}catch(e:any){this.error.set(e.message||'Could not save. Please retry.')}finally{this.busy.set(false)}
 }
 login(email:string,password:string){this.run(async()=>{
  const {error}=await db!.auth.signInWithPassword({email,password});if(error)throw error;
  await this.connect()
 })}
 async connect(){
  try{
   const {data,error}=await db!.from('members').select('payer').single();if(error)throw Error('No household membership found.');
   this.user.set(data.payer);await this.reload();this.ready.set(true);
   db!.channel('changes').on('postgres_changes',{event:'*',schema:'public',table:'ledger'},()=>this.reload().catch(()=>this.error.set('Sync failed. Refresh to retry.'))).subscribe(status=>{if(status==='SUBSCRIBED')this.reload().catch(()=>this.error.set('Refresh to sync.'))});
   db!.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT')location.reload()});
  }catch(e:any){this.error.set(e.message)}
 }
 revision=0;
 async reload(){
  const rev=++this.revision, book:Book={};
  for(let i=0;;i+=500){
   const {data,error}=await db!.from('ledger').select('*').order('id').range(i,i+499);
   if(error)throw error;for(const row of data)book[row.id]=row.data;
   if(data.length<500)break;
  }
  if(rev===this.revision)this.data.set(book)
 }
 async write(id:string,fields?:Partial<Entry>){
  const next={...this.data()};
  if(fields)next[id]={...fields,id} as Entry;else delete next[id];
  if(db){
   const {error}=await (fields?db.from('ledger').upsert({id,data:next[id]}):db.from('ledger').delete().eq('id',id));
   if(error)throw error;this.revision++;
  }else localStorage.setItem('rjnr1',JSON.stringify(next));
  this.data.set(next)
 }
 logout(){db?.auth.signOut({scope:'local'})}
 theme(){this.dark.update(v=>!v);localStorage.setItem('theme',this.dark()?'dark':'light')}
 profile(p:string){this.user.set(p);localStorage.setItem('payer',p)}
 form=new FormBuilder().nonNullable.group({kind:['Debit'],amount:[null as number|null,[Validators.required,Validators.min(.01)]],description:['',Validators.pattern(/\S/)],category:['Groceries'],payer:['Raj'],date:['',Validators.required]});
 edit=''; mode=signal(''); amount=0; name='';
 open(mode='Add entry',x?:Entry){
  this.error.set('');this.edit=x?.id||'';this.amount=this.budget()/100;this.name='';
  this.form.reset({kind:x?.kind||'Debit',amount:x?x.amount/100:undefined,description:x?.description||'',category:x?.category||'Groceries',payer:x?.payer||this.user(),date:x?.date||(day().startsWith(this.month())?day():this.month()+'-01')});
  
  this.mode.set(mode);setTimeout(()=>document.querySelector<HTMLInputElement>('dialog input')?.focus())
 }
 save(more=false){this.run(async()=>{
  if(this.mode()==='Monthly budget')await this.write('budget:'+this.month(),{amount:Math.round(this.amount*100)});
  else if(this.mode()==='New category'){
   if(!this.name.trim())throw Error('Enter a category name.');
   await this.write('cat:'+this.name.trim().toLowerCase(),{category:this.name.trim()})
  }else{
   if(this.form.invalid)throw Error('Check the amount, date and description.');
   const x=this.form.getRawValue();
   await this.write(this.edit||Date.now()+'-'+crypto.randomUUID(),{...x,description:x.description.trim(),amount:Math.round(x.amount!*100)});
   this.month.set(x.date.slice(0,7));this.search.set('');this.cat.set('');this.who.set('');this.kind.set('');
   if(more){this.open();this.form.patchValue({kind:x.kind,date:x.date,payer:x.payer,category:x.category});return}
  }
  this.mode.set('')
 })}
 remove(){if(confirm('Delete this entry permanently?'))this.run(async()=>{await this.write(this.edit);this.mode.set('')})}
 exportFile(csv:boolean){this.run(async()=>{
  const {default:{Workbook}}=await import('exceljs');const book=new Workbook(),s=book.addWorksheet('Transactions');
  s.addRow(['Date','Description','Category','Person','Type','Debit (INR)','Credit (INR)']);
  for(const x of this.rows())s.addRow([x.date,x.description,x.category,x.payer,x.kind||'Debit',x.kind==='Credit'?null:x.amount/100,x.kind==='Credit'?x.amount/100:null].map(v=>csv&&typeof v==='string'&&/^\s*[=+@-]/.test(v)?"'"+v:v));
  s.columns.forEach(c=>c.width=24);s.getRow(1).font={bold:true};
  const bytes=await (csv?book.csv:book.xlsx).writeBuffer();
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([new Uint8Array(bytes)]));a.download='RN-'+this.month()+(csv?'.csv':'.xlsx');a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 })}
}
bootstrapApplication(App,{providers:[providePrimeNG({theme:{preset:Aura}}),provideServiceWorker('ngsw-worker.js',{enabled:!isDevMode()})]});
