// Preview only. Contact and consent live in memory and disappear on reload.
// A real submission must be validated, deduplicated and committed on the server.
window.Enquiry = (() => {
  const el = id => document.getElementById(id);
  const dialog = el('contact'), form = el('request'), phone = el('mobile');
  const policy = window.PINKUS_SETTINGS.previewLimits;
  const consent = el('agree'), result = el('result'), send = el('send');
  let items = [], approvedNumber = '', history = [];
  const money = value => '₹' + value.toLocaleString('en-IN');
  const day = () => new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata'}).format(new Date());

  function render(list) {
    items = list;
    el('actions').hidden = !items.length;
  }
  function message(list){
    const lines = list.map((o,i) => [
      (i+1)+'. '+o.name+' · '+o.area+' · '+o.bhk+' BHK',
      'Room rent '+money(o.rent)+' · Deposit '+money(o.deposit)+' · Brokerage '+money(o.brokerage)
    ].join('\n'));
    return ['PREVIEW ONLY · Sample properties','Hello Pinku’s Home, please share details about '+(list.length===1?'this home.':'these homes.'),...lines].join('\n\n');
  }
  const review=el('waReview'),field=el('waText'),open=el('waOpen'),hint=el('waHint');
  const base='https://wa.me/'+window.PINKUS_SETTINGS.adminWhatsApp;
  const initialHint=hint.textContent;
  let generation=0;
  function prepare(getList){
    const list=getList();
    if(!list.length)return;
    const version=++generation;
    const body=message(list);
    field.value=body;
    el('waCount').textContent=list.length===1?'1 home · '+list[0].name:list.length+' homes selected';
    hint.textContent=initialHint;
    open.href=base+'?text='+encodeURIComponent(body);
    open.textContent='Open WhatsApp ↗';
    el('waCopy').onclick=async()=>{
      try{
        await navigator.clipboard.writeText(body);
        if(version!==generation||!review.open)return;
        open.href=base;
        open.textContent='Open chat to paste ↗';
        hint.textContent='Copied. Select any old draft in WhatsApp and paste over it. The chat will open without adding text.';
      }catch{
        if(version!==generation||!review.open)return;
        field.focus();field.select();
        hint.textContent='Copy the selected message manually, then paste it over any previous draft.';
        open.href=base;
        open.textContent='Open chat to paste ↗';
      }
    };
    open.onclick=e=>{
      const latest=getList();
      if(!latest.length||message(latest)!==body){
        e.preventDefault();review.close();prepare(getList);return;
      }
      Activity.record('WhatsApp clicked',latest);
      review.close();
    };
    review.showModal();
    field.scrollTop=0;
  }
  el('waCancel').onclick=()=>review.close();
  el('chat').onclick=()=>prepare(()=>[...saved].map(i=>offers[i]));

  function edit(show) {
    el('phoneFields').hidden = !show;
    el('editPhone').hidden = show;
    phone.disabled = consent.disabled = !show;
  }
  let fromDetails=false;
  el('enquire').onclick=()=>startRequest([...saved].map(i=>offers[i]),false);
  function startRequest(selection,single){
    if(!selection.length)return;
    items=selection;
    fromDetails=single;
    el('cancelContact').textContent=single?'Back to details':'Back to shortlist';
    el('property').hidden=true;
    el('heart').hidden=true;
    el('selection').textContent = items.map(o=>o.name).join(' · ');
    result.textContent = 'Preview only. Nothing will be sent or stored on a server.';
    send.hidden = false;
    edit(!approvedNumber);
    el('saved').hidden=true;
    dialog.hidden=false;
    form.scrollTop=0;
    (approvedNumber?send:phone).focus({preventScroll:true});
  };
  el('editPhone').onclick = () => {
    edit(true);
    approvedNumber = '';
    consent.checked = false;
    phone.focus();
  };
  phone.oninput = () => {consent.checked = false; approvedNumber = '';};
  el('cancelContact').onclick = () => {
    dialog.hidden=true;
    el('saved').hidden=fromDetails;
    el('property').hidden=!fromDetails;
    el('heart').hidden=!fromDetails;
    el(fromDetails?'detailEnquire':'enquire').focus({preventScroll:true});
  };
  form.onsubmit = e => {
    e.preventDefault();
    if (!items.length || send.hidden || !form.reportValidity()) return;
    const number = approvedNumber || phone.value;
    if (!approvedNumber && !consent.checked) return;
    const today = history.filter(h=>h.number===number && h.date===day());
    const ids = items.map(o=>o.id).filter(id=>!today.some(h=>h.ids.includes(id)));
    const last = history.filter(h=>h.number===number).at(-1);
    if (!ids.length) result.textContent='These homes were already included in today’s test enquiries.';
    else if (today.length>=policy.submissionsPerDay) result.textContent='Daily test limit reached. Please try again tomorrow.';
    else if (last && Date.now()-last.time<policy.cooldownSeconds*1000) result.textContent='Please wait one minute between enquiries.';
    else {
      Activity.record('Test enquiry submitted',items.filter(o=>ids.includes(o.id)));
      approvedNumber = number;
      history.push({number,ids,date:day(),time:Date.now()});
      result.textContent='Test enquiry complete for '+ids.length+' new '+(ids.length===1?'home':'homes')+'. No message was sent.';
      send.hidden = true;
      edit(false);
      el('editPhone').hidden = true;
      el('cancelContact').focus();
    }
  };
  function detail(o){
    el('detailEnquire').onclick=()=>startRequest([o],true);
    el('detailChat').onclick=()=>prepare(()=>[o]);
  }
  return {render,detail};
})();
