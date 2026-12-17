import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const range=(start,end)=>{const a=html.indexOf(start),b=html.indexOf(end,a+start.length);assert(a>=0&&b>a,start);return html.slice(a,b)};
// Load actual computation code from the standalone preview, not the older modular app.
const digits=range('ue=e=>String(e??``)',',J=');
const arithmetic=range('be=9223372036854775807n','})),Ce');
const source='let '+digits+';let '+arithmetic+';'+[
  range('function Z(e,t){','function fe(e)'),
  range('function kbWorkNumber','function kbGroupFeeGuide'),
  range('function pe(e){if(e.mode','function me(e)'),
  range('function kbHourlyMinutes','const kbGroupKeys'),
  range('function kbShiftMinutes','function kbPartySearchKey'),
  range('function kbReceiptCancelled','async function Ue'),
  range('const kbPieceUnits','function kbMoneyRaw'),
  range('function kbResolveWorkRate','async function kbWageSettings'),
  range('function fe(e)','var kbDisplayCurrency'),
  range('function kbAmountRaw','function Q(e)'),
  range('function H(e,t,n)','function U(e)'),
  range('function me(e){return e.account','function ge(e,t,n,r'),
  range('function _e(e){if(!/^','var ye,be,xe'),
  range('function kbFindLinkedDriver','function kbWorkFieldValues'),
  range('function kbSupplyFee','function kbBillingLines'),
  'let '+range('ye={work:`کارکرد`',' ,be=922'.trim().replace(' ',''))+';let kbDisplayCurrency="toman";',

  range('function kbWorkFieldValues','function kbSupplyFee'),
  'let '+range('const duplicate=(doc,rows)=>',';const reasons=new Map').slice(6)+';'
].join('\n');
const ctx=vm.createContext({crypto:globalThis.crypto});
vm.runInContext(source+';globalThis.qa={pe,kbShiftMinutes,kbWorkFieldValues,duplicate,kbGroupFee,kbValidateGroupFee,kbReceiptCancelled,kbResolveWorkRate,kbLinkedDocs,he,kbUnit}',ctx);
const {pe,kbShiftMinutes,kbWorkFieldValues,duplicate,kbGroupFee,kbValidateGroupFee,kbReceiptCancelled,kbResolveWorkRate,kbLinkedDocs,he,kbUnit}=ctx.qa;
assert.equal(pe({mode:'daily',rate:'1200000',attendance:'full'}),12000000n);
assert.equal(pe({mode:'hourly',rate:'100000',durationMinutes:'450'}),7500000n);
assert.equal(pe({mode:'piece',pieceRate:'15000',quantity:'75.5',unit:'kg'}),11325000n);
assert.equal(pe({mode:'mixed',rate:'500000',attendance:'half',pieceRate:'10000',quantity:'75',unit:'kg'}),10000000n);
assert.throws(()=>pe({mode:'mixed',rate:'500000',attendance:'absent',pieceRate:'10000',quantity:'75',unit:'kg'}),/غایب/);
assert.equal(pe({mode:'mixed',rate:'500000',attendance:'absent',pieceRate:'10000',quantity:'0',unit:'kg'}),0n);
assert.equal(kbShiftMinutes('22:00','06:00',30),450);
assert.throws(()=>kbShiftMinutes('22:00','06:00',600),/معتبر نیست/);
assert.throws(()=>kbWorkFieldValues({shiftPending:{value:'yes'}},'toman'),/شیفت/);
assert.equal(kbWorkFieldValues({shiftPending:{value:'no'}},'toman').shiftPending,undefined);
let group={mode:'daily',attendance:'full',kbCount_men:'5',kbRate_men:'1000000',groupFeeExcludeLeader:'yes',groupFeePerPerson:'30000'};
assert.equal(kbGroupFee(group),1200000n);
assert.equal(pe({...group,groupFeeMode:'internal'}),50000000n);
assert.equal(pe({...group,groupFeeMode:'employer'}),51200000n);
const original={kind:'work',party:'worker',date:'2026-12-17',project:'a',amount:'1000',id:'old',values:{mode:'daily'}};
assert.equal(duplicate({...original,id:'new',amount:'2000',project:'b'},[original]),true);
assert.equal(duplicate({...original,id:'new'},[original,{kind:'reverse',values:{original:'old'}}]),false);
assert.equal(duplicate({...original,id:'new',date:'2026-12-18'},[original]),false);
assert.equal(kbReceiptCancelled(original,[original]),false);
assert.equal(kbReceiptCancelled(original,[original,{kind:'reverse',values:{original:'old'}}]),true);
assert.throws(()=>kbReceiptCancelled(original,[]),/پیدا نشد/);

const rates={'piece:shared':'15000','piece:squareMeter':'40000','piece:item':'20000'};
assert.equal(kbResolveWorkRate(rates,'piece','',[],'کیلوگرم').value,'15000');
assert.equal(kbResolveWorkRate(rates,'piece','',[],'مترمربع').value,'40000');
assert.equal(kbResolveWorkRate(rates,'piece','',[],'متر طول').value,'');
assert.equal(kbUnit({activity:'ساختمان'}),'مترمربع');
assert.equal(kbUnit({activity:'کارگاه'}),'عدد');
assert.equal(pe({mode:'piece',pieceRate:'40000',quantity:'12.5',unit:'مترمربع'}),5000000n);
const book={name:'QA',id:'book'}, rows=[{id:'d',type:'driver',scope:'book',name:'QA driver'},{id:'em',type:'employer',scope:'book',name:'QA employer'}], service={kind:'service',party:'d',project:'',date:'2026-12-17',pricing:'directional',outCount:'2',backCount:'3',outRate:'100000',backRate:'150000'};
const self=kbLinkedDocs(book,rows,[],[],{...service,costOwner:'self'});
assert.equal(self.length,1);
assert.equal(self[0].amount,'6500000');
const linked=kbLinkedDocs(book,rows,[],[],{...service,costOwner:'employer',costEmployer:'em'});
assert.equal(linked.length,2);
assert.equal(linked[0].amount,linked[1].amount);
assert.equal(linked[1].values.sourceFare,'6500000');
assert.equal(linked[1].values.sourceWages,'0');
assert.equal(linked[1].values.sourceServiceId,linked[0].id);
assert.equal(he(linked,'em'),6500000n);
assert.equal(he(linked,'d'),6500000n);
const reversed=kbLinkedDocs(book,rows,[],linked,{kind:'reverse',original:linked[0].id,reason:'QA',date:'2026-12-17',party:'d',project:''});
assert.equal(reversed.length,2);
assert.equal(he([...linked,...reversed],'em'),0n);
assert.equal(he([...linked,...reversed],'d'),0n);
assert.throws(()=>kbLinkedDocs(book,rows,[],[],{...service,costOwner:'employer'}),/طرف حساب/);
assert.doesNotThrow(()=>kbValidateGroupFee({...group,groupFeeMode:'internal'}));
assert.throws(()=>kbValidateGroupFee({...group,groupFeeMode:'internal',groupFeePerPerson:'1100000'}),/بیشتر است/);
assert.doesNotThrow(()=>kbValidateGroupFee({...group,groupFeeMode:'employer',groupFeePerPerson:'1100000'}));
console.log('PASS: 41 financial, shift, group, receipt, duplicate, unit and linked-service assertions');

// Recover an actual linked employer/driver journal in a separate book.
// Every related ID and preference must follow the new book; money must not change.
const backupSource=range('function kbValidateBackup(i)','j();var bt=');
const normalized=range('function kbPartySearchKey','async function kbQuickSaveEmployer');
const clock=range('function kbClockValue','function kbClockControl');
vm.runInContext('const ft=e=>'+JSON.stringify(['letterhead','signature','stamp','transport','currency','wageTariffs','due'])+'.map(k=>k+":"+e);'+normalized+backupSource+clock+';globalThis.backupQA={kbPrepareBackup,kbValidateBackup,kbClockValue}',ctx);
const {kbPrepareBackup,kbValidateBackup,kbClockValue}=ctx.backupQA;
const person={id:'person-existing',scope:'person',type:'person',name:'QA',nationalId:'1234567890'};
const backup={book:{...book,archived:true},rows:[{...rows[0],personId:person.id},{...rows[1],type:'employer'}],people:[person],journal:[...linked,...reversed],prefs:{'currency:book':'rial','wageTariffs:book':'[{"from":"2026-01-01","rates":{"daily:shared":"500000"}}]','due:book':'on'},reminders:[{id:'reminder',book:book.id,alarm:77,at:'2027-01-01T10:00:00Z',title:'QA',scheduled:true}]};
const sourceBefore=JSON.stringify(backup);
const copied=kbPrepareBackup(backup,[book],[{...person,name:'Current name'}],[77],true);
assert.equal(JSON.stringify(backup),sourceBefore);
assert.notEqual(copied.book.id,book.id);
assert.match(copied.book.name,/نسخه بازیابی/);
assert.equal(copied.book.archived,false);
assert.equal(copied.people.length,0);
assert.equal(copied.rows[0].personId,person.id);
assert.notEqual(copied.rows[0].id,rows[0].id);
assert.equal(copied.rows[0].scope,copied.book.id);
assert.equal(copied.journal[0].book,copied.book.id);
assert.equal(copied.journal[1].values.sourceServiceId,copied.journal[0].id);
assert.equal(copied.journal[1].values.costBundleId,copied.journal[0].id);
assert.equal(copied.journal[2].values.original,copied.journal[1].id);
assert.equal(copied.journal[3].values.original,copied.journal[0].id);
assert.equal(copied.journal[0].amount,linked[0].amount);
assert.equal(he(copied.journal,copied.rows[0].id),0n);
assert.equal(he(copied.journal,copied.rows[1].id),0n);
assert.equal(copied.prefs['currency:'+copied.book.id],'rial');
assert.equal(copied.prefs['wageTariffs:'+copied.book.id],backup.prefs['wageTariffs:book']);
assert.equal(copied.prefs['due:'+copied.book.id],'on');
assert.notEqual(copied.reminders[0].alarm,77);
assert.equal(copied.reminders[0].scheduled,false);
assert.equal(copied.reminders[0].book,copied.book.id);
assert.throws(()=>kbPrepareBackup(backup,[book],[{...person,nationalId:'9876543210'}],[],true),/هویت متعارض/);
assert.throws(()=>kbValidateBackup({...backup,prefs:{'currency:book':'invalid'}}),/واحد پول/);
assert.throws(()=>kbValidateBackup({...backup,rows:[...backup.rows,backup.rows[0]]}),/شناسه/);
const restored=kbPrepareBackup(backup,[],[],[],false);
assert.equal(restored.book.id,book.id);
assert.equal(restored.book.archived,false);
assert.equal(restored.people.length,1);
assert.equal(restored.journal[0].id,backup.journal[0].id);
assert.equal(kbClockValue(12,0,'am'),'00:00');
assert.equal(kbClockValue(12,0,'pm'),'12:00');
assert.equal(kbClockValue(10,30,'pm'),'22:30');
assert.equal(kbClockValue(6,5,'am'),'06:05');
assert.throws(()=>kbClockValue(13,0,'am'),/ساعت/);
assert.equal(kbShiftMinutes('22:00','06:00','۳۰'),450);
console.log('PASS: 35 backup preservation, linked-ID, identity collision, preference and clock assertions');

// Regression: labels describe the saved work mode, never silently default a piece job to a full day.
vm.runInContext([
  range('function kbReportDigits','function ze('),
  range('function kbPlacePlural','function kbReportDigits'),
  range('function kbCurrencyLabel','function kbAmountWords'),
  range('function kbMoneyRaw','function kbMoneyBind'),
  range('function kbToDisplay','async function kbCurrency'),
  range('function kbWorkDurationText','function kbHourStepper'),
  'function Me(day){return day}',
  'globalThis.uiQA={kbWorkDocumentLabel,kbMoneyFormat,kbToToman,kbToDisplay,kbPlacePlural,kbReportDigits}'
].join('\n'),ctx);
const {kbWorkDocumentLabel,kbMoneyFormat,kbToToman,kbToDisplay,kbPlacePlural,kbReportDigits}=ctx.uiQA;
const work=values=>({kind:'work',values});
assert.equal(kbWorkDocumentLabel(work({mode:'piece',quantity:'12.5',unit:'مترمربع',pieceRate:'40000'})),'کارمزدی: ۱۲٫۵ مترمربع × ۴۰٬۰۰۰ تومان');
assert.match(kbWorkDocumentLabel(work({mode:'mixed',attendance:'half',quantity:'2',unit:'عدد',pieceRate:'40000'})),/^نیم‌روز · کارمزدی: ۲ عدد/);
assert.equal(kbWorkDocumentLabel(work({mode:'hourly',durationMinutes:'150'})),'۲ ساعت و ۳۰ دقیقه');
assert.equal(kbWorkDocumentLabel(work({mode:'monthly',quantity:'1'})),'۱ ماه');
assert.equal(kbWorkDocumentLabel(work({mode:'payrollCorrection'})),'اصلاحیه حقوق');
assert.equal(kbWorkDocumentLabel(work({mode:'daily',attendance:'absent'})),'غایب');
assert.equal(kbWorkDocumentLabel({kind:'payment'}),'');
assert.equal(kbMoneyFormat('1234567.5'),'۱٬۲۳۴٬۵۶۷.۵');
assert.equal(kbToToman(kbMoneyFormat('1234567.5'),'toman'),'1234567.5');
assert.equal(kbToToman(kbMoneyFormat(kbToDisplay('1234567.5','rial')),'rial'),'1234567.5');
assert.equal(kbToToman('۱۲٬۳۴۵٬۶۷۵','rial'),'1234567.5');
assert.equal(kbWorkFieldValues({kbCount_men:{dataset:{},value:'۱۲'}},'toman').kbCount_men,'12');
assert.equal(kbPlacePlural('ساختمان'),'پروژه‌های ساختمانی');
assert.equal(kbPlacePlural('کشاورزی'),'باغ‌ها و قطعه‌ها');
assert.equal(kbReportDigits('25 / 30'),'۲۵ / ۳۰');
console.log('PASS: 15 document labels, localized currency and count round-trip assertions');

// Headcount is the number brought to work, not the leader unless explicitly included.
// Test real work postings, historical compatibility, report rows, reversal and export.
vm.runInContext([
  range('const kbGroupKeys=','function kbWorkDurationText'),
  range('function kbGroupFeeReportRows','function kbAppendGroupFeeReport'),
  range('function kbPayrollGuard','function kbPayrollLock'),
  'globalThis.feeQA={kbGroupFeeCount,kbGroupBreakdown,kbGroupPeriodSummary,kbGroupFeeReportRows,kbGroupExcelRows}'
].join('\n'),ctx);
const {kbGroupFeeCount,kbGroupBreakdown,kbGroupPeriodSummary,kbGroupFeeReportRows,kbGroupExcelRows}=ctx.feeQA;
const feeGroup={id:'g',type:'group',scope:'book',name:'QA group',leaderFullName:'QA leader',leaderGender:'مرد',leaderAgeBand:'adult'};
const feeParties=[...rows,feeGroup];
const feeWork={kind:'work',party:'g',project:'',date:'2026-12-17',mode:'daily',attendance:'full',kbCount_men:'6',kbCount_women:'4',kbRate_men:'500000',kbRate_women:'500000',groupFeePerPerson:'30000',groupFeeMode:'internal',groupFeeExcludeLeader:'no',costOwner:'self'};
assert.equal(kbGroupFeeCount(feeWork),10n);
assert.equal(kbGroupFee(feeWork),3000000n);
assert.equal(kbGroupFee({...feeWork,kbCount_men:'7',groupFeeExcludeLeader:'yes'}),3000000n);
assert.equal(kbGroupFee({...feeWork,attendance:'absent'}),0n);
const day1=kbLinkedDocs(book,feeParties,[],[],feeWork);
assert.equal(day1[0].values.groupFeeExcludeLeader,'no');
assert.equal(day1[0].values.groupFeeCount,'10');
assert.equal(day1[0].values.groupFee,'300000');
assert.equal(day1[0].amount,'50000000');
assert.equal(he(day1,'g'),50000000n);
const day2=kbLinkedDocs(book,feeParties,[],day1,{...feeWork,date:'2026-12-18',kbCount_men:'3',kbCount_women:'4'});
assert.equal(day2[0].values.groupFee,'210000');
assert.equal(day2[0].amount,'35000000');
const days=[...day1,...day2], feeIndex=new Map(days.map(d=>[d.id,d]));
assert.equal(kbGroupPeriodSummary(days,feeIndex)[0].internalFee,5100000n);
assert.equal(kbGroupFeeReportRows(days,feeIndex)[0].count,10n);
assert.equal(kbGroupFeeReportRows(days,feeIndex)[1].amount,2100000n);
assert.equal(kbGroupBreakdown(day1[0]).fee,3000000n);
const feeExcel=kbGroupExcelRows(days,feeIndex).filter(r=>r[8]==='حق سرکارگری');
assert.equal(feeExcel[0][9],'10');
assert.equal(feeExcel[0][10],'30000');
assert.equal(feeExcel[0][11],'300000');
const feeEmployer=kbLinkedDocs(book,feeParties,[],[],{...feeWork,groupFeeMode:'employer',costOwner:'employer',costEmployer:'em'});
assert.equal(feeEmployer[0].amount,'53000000');
assert.equal(feeEmployer[1].amount,'53000000');
const feeReverse=kbLinkedDocs(book,feeParties,[],days,{kind:'reverse',original:day2[0].id,reason:'QA',date:'2026-12-19',party:'g',project:''});
const feeJournal=[...days,...feeReverse];
const feeAllIndex=new Map(feeJournal.map(d=>[d.id,d]));
assert.equal(kbGroupPeriodSummary(feeJournal,feeAllIndex)[0].internalFee,3000000n);
assert.equal(kbGroupFeeReportRows(feeJournal,feeAllIndex).at(-1).amount,-2100000n);
assert.equal(kbGroupFeeReportRows(feeJournal,feeAllIndex).at(-1).count,-7n);
assert.equal(he(feeJournal,'g'),50000000n);
assert.equal(kbGroupFee({...feeWork,groupFeeExcludeLeader:'yes'}),2700000n);
assert.throws(()=>kbLinkedDocs(book,feeParties,[],[],{...feeWork,groupFeeExcludeLeader:'wrong'}),/حضور سرگروه/);
console.log('PASS: 26 daily foreman fee, allocation, historic flag, export and reversal assertions');

// Historical fixed fees stay exactly as recorded; new work cannot recreate them silently.
vm.runInContext('globalThis.groupFinanceQA={kbGroupFinancialRows,kbGroupDetailLines}',ctx);
const {kbGroupFinancialRows,kbGroupDetailLines}=ctx.groupFinanceQA;
const legacyValues={...day1[0].values,groupFee:'30000'};
delete legacyValues.groupFeePerPerson; delete legacyValues.groupFeeCount;
const legacyDoc={...day1[0],id:'legacy-group',values:legacyValues};
const legacyRows=kbGroupFeeReportRows([legacyDoc],new Map([[legacyDoc.id,legacyDoc]]));
assert.equal(legacyRows[0].amount,300000n);
assert.equal(legacyRows[0].rate,null);
assert.equal(legacyRows[0].count,null);
assert.match(kbGroupDetailLines(legacyDoc).join(' '),/نرخ هر نفر نامشخص/);
assert.throws(()=>kbLinkedDocs(book,feeParties,[],[],{...feeWork,groupFeePerPerson:undefined,groupFee:'30000'}),/به‌ازای هر نفر/);
const paidGroup={id:'paid-group',party:'g',kind:'payment',amount:'400000000',values:{}};
const twentyFour={...day1[0],id:'24-workers',amount:'325000000',values:{...day1[0].values,kbCount_men:'13',kbCount_women:'10',kbCount_youngWomen:'1',groupFee:'720000',groupFeeCount:'24'}};
const reportEvents=[twentyFour,paidGroup],reportIndex=new Map(reportEvents.map(d=>[d.id,d]));
const summaryGroup=kbGroupFinancialRows(reportEvents,reportIndex)[0];
assert.equal(summaryGroup.fee,7200000n);
assert.equal(summaryGroup.total,325000000n);
assert.equal(summaryGroup.net,317800000n);
assert.equal(summaryGroup.paid,400000000n);
assert.equal(summaryGroup.paid-summaryGroup.total,75000000n);
console.log('PASS: 10 legacy preservation and compact group financial summary assertions');
