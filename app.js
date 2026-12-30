'use strict';
const $ = selector => document.querySelector(selector);
const money = value => (value / 100).toLocaleString('ru-RU') + ' ₽';
const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const steps = ['Принята', 'Подбор', 'Предложение', 'Согласование'];
const filters = [...document.querySelectorAll('#filters button')];
const icon = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>';
let order, filter = 0;
const stage = () => $('#demo').selectedIndex;
function validate(data) {
  const ready = data.items.filter(x => x.status === 'matched');
  if (data.items.length !== data.totalCount || ready.length !== data.processedCount ||
      ready.some(x => !Number.isInteger(x.unitPriceKopecks) || x.quantity * x.unitPriceKopecks !== x.lineTotalKopecks) ||
      ready.reduce((sum,x) => sum + x.lineTotalKopecks, 0) !== data.totalKopecks) {
    throw Error('Несогласованные данные');
  }
}
function init(data) {
  validate(data);
  order = data;
  $('#number').textContent = 'Заявка № ' + order.number;
  document.title = $('#number').textContent + ' · Плазма';
  const p = order.payer;
  $('#company').textContent = p.name;
  $('#fields').innerHTML = [['Плательщик',p.name],['ИНН',p.inn],['КПП',p.kpp],['Адрес',p.address],['Эл. почта',p.email]]
    .map(([k,v]) => '<dt>'+k+'</dt><dd>'+esc(v)+'</dd>').join('');
  $('#count').textContent = order.items.length;
  $('#demo').disabled=false;
  render();
  $('#loading').hidden = true;
  $('#page').hidden = false;
}
function render() {
  const state = stage();
  const matched = order.items.filter(x => x.status==='matched');
  const ready = state===0 ? [] : state===1 ? matched.slice(0,Math.floor(matched.length/2)) : matched;
  const waiting = order.items.filter(x=>!ready.includes(x));
  const n = ready.length, total = order.items.length, left = waiting.length;
  const ratio = n+' из '+total;
  const next = left ? 'Подбор продолжается. Осталось подобрать: '+left+'.' : 'Все позиции подобраны.';
  const titles = ['Заявка принята','Подбираем товары · '+ratio,'Подобрано '+ratio,'Согласовано '+ratio];
  const texts = [
    'Проверяем список. От вас пока ничего не требуется.',
    'Уточняем цены и сроки. Дождитесь предложения.',
    'Сверьте товары и скачайте счёт.',
    left?'Подбор продолжается. Остальные товары предложим отдельно.':'Все позиции согласованы.'
  ];
  steps[3] = state===3 ? 'Согласовано' : 'Согласование';
  $('#confirm-title').textContent='Согласовать '+ratio+'?';
  $('#remainder').textContent=next;
  $('#stage').textContent = titles[state];
  $('#explain').textContent = texts[state];
  const percent = total ? Math.round(100*n/total) : 0;
  $('#percent').textContent = percent+'%';
  $('#arc').style.strokeDashoffset = 100-percent;
  const panel = $('.status');
  panel.dataset.state=state;
  $('#tag').textContent = state===0?'Получено · '+total:left?'В подборе · '+left:'Подбор завершён';
  const item=waiting[0];
  $('#detail').textContent = state===0?'Далее — подбор товаров':left===1?
    item.clientName+' · '+item.quantity+' '+item.unit:left?'Готовим предложения поставщиков':'Все товары подобраны';
  $('#progress').style.setProperty('--fraction',state/(steps.length-1));
  document.querySelectorAll('#progress li').forEach((el,i)=>{
    el.classList.toggle('done',i<state);
    if(i===state)el.setAttribute('aria-current','step');
    else el.removeAttribute('aria-current');
    el.querySelector('b').textContent=steps[i];
  });

  const amount = ready.reduce((a,x)=>a+x.lineTotalKopecks,0);

  const hasInvoice = state>=2;
  const pdf = order.invoice;
  const link = window.localPDF || './materials/'+encodeURIComponent(pdf.filename);
  $('#invoice').innerHTML = hasInvoice ?
    '<div class="line"><strong>Счёт '+esc(pdf.number)+'</strong><span class="pay">'+(order.paymentStatus==='paid'?'Оплачен':order.paymentStatus==='unpaid'?'Не оплачен':'Уточняется')+'</span></div>'+
    '<div class="big">'+money(amount)+'</div><p>Учебный счёт · не для оплаты</p>'+
    '<a class="primary" id="download" href="'+link+'" download="invoice-demo.pdf">'+icon+'Скачать счёт · PDF</a>'+
    (state===2?'<button class="secondary" id="approve">Демо · Согласовать '+ratio+'</button>':'<p class="agreed">Демо · Согласовано '+ratio+'</p>') :
    '<div class="line"><strong>Предварительная стоимость</strong></div><div class="big">'+(amount?money(amount):'Уточняем цены')+'</div><p>'+(amount?'Подобрано '+ratio+'. ':'')+'Счёт появится, когда подготовим предложение. Оплата пока не требуется.</p>';
  if ($('#approve')) $('#approve').onclick=()=>$('#confirm').showModal();
  $('#confirm-price').textContent = money(amount);
  const groups = [order.items,ready,waiting];
  $('#count').textContent=filter ? groups[filter].length+' из '+order.items.length : order.items.length;
  filters.forEach((b,i)=>{
    b.textContent = ['Все','Подобраны','В подборе'][i]+' '+groups[i].length;
    b.setAttribute('aria-pressed',String(filter===i));
  });
  const note = hasInvoice ? (left ? (left===1?'Позиция № '+waiting[0].id+' не включена в счёт.':'Вне счёта: '+left+'.')+' После подбора итог заявки может измениться.' : 'Все позиции включены в счёт.') :
    state===1?'Без цены: '+left+'. Итог изменится по мере подбора.':'Пока нет предложений поставщиков.';
  const action = filter===2?'Вернуть все позиции':left===1?'Показать № '+waiting[0].id:'Показать остальные';
  $('#message').innerHTML='<div class="notice"><span>'+esc(note)+'</span>'+(hasInvoice&&left?'<button id="pending">'+esc(action)+'</button>':'')+'</div>';
  if ($('#pending')) $('#pending').onclick=()=>{applyFilter(filter===2?0:2);$('#pending').focus({preventScroll:true});$('#message').scrollIntoView({block:'start'});};
  $('#rows').innerHTML=groups[filter].map(x=>row(x,ready.includes(x))).join('')||
    '<div class="empty">Товары ещё не подобраны. <button id="restore">Показать заявку</button></div>';
  if ($('#restore')) $('#restore').onclick=()=>applyFilter(0);
  $('#columns').hidden=!groups[filter].length;
  $('#total').innerHTML=amount?'<span>'+(hasInvoice?'Сумма счёта':'Предварительно')+' · учтено '+ready.length+' из '+order.items.length+'</span><b>'+money(amount)+'</b>':'Общая стоимость пока неизвестна';
}
function row(x,matched) {
  const [eta,...after] = (x.shippingEta||'').replace(/(\d)-(\d)/,'$1–$2').split(' после ');
  const cell=(title,value,cls='')=>'<div class="'+cls+'"><span class="caption">'+title+'</span>'+value+'</div>';
  const supplier=matched?esc(x.supplierName)+'<small>Арт. '+esc(x.supplierSku)+'</small>':'<span class="wait">Ожидает подбора</span>';
  return '<article aria-label="Позиция '+x.id+'" class="grid '+(matched?'':'missing')+'">'+
   '<div class="original"><span class="n">'+String(x.id).padStart(2,'0')+'</span><div><span class="caption">В вашей заявке</span>'+esc(x.clientName)+'</div></div>'+
   cell('Предложение поставщика',supplier,'proposal')+
   cell('Кол-во',x.quantity+' '+esc(x.unit))+
   cell('Цена за ед.',matched?money(x.unitPriceKopecks):'Нет цены')+
   cell('Сумма',matched?money(x.lineTotalKopecks):'Не учтено',matched?'money':'muted')+
   cell('Отгрузка',matched&&eta?esc(eta)+(after.length?'<small>после '+esc(after.join(' после '))+'</small>':''):'Уточняется','eta')+'</article>';
}
function applyFilter(i){filter=i;render();filters[i].focus({preventScroll:true});}
filters.forEach((b,i)=>b.onclick=()=>applyFilter(i));
$('#demo').onchange=()=>{filter=0;render()};
$('dialog').onclose=()=>{
  if ($('dialog').returnValue==='yes'){
    $('#demo').selectedIndex=3;filter=0;render();$('#stage').setAttribute('tabindex','-1');$('#stage').focus();$('#stage').scrollIntoView({block:'center'});
  }
  $('dialog').returnValue='';
};
async function load(){
  try{
    if (window.localOrder) return init(window.localOrder);
    const response=await fetch('./materials/order.json');
    if(!response.ok)throw Error('HTTP '+response.status);
    init(await response.json());
  }catch(e){
    $('#loading').innerHTML='Не удалось загрузить заявку. <button>Повторить</button>';
    $('#loading button').onclick=load;
  }
}
load();
