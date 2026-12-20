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
    if (!list.length) { el('chat').removeAttribute('href'); return; }
    const lines = list.map((o,i) => [
      (i+1)+'. '+o.name+' · '+o.area+' · '+o.bhk+' BHK',
      'Room rent '+money(o.rent)+' · Deposit '+money(o.deposit)+' · Brokerage '+money(o.brokerage)
    ].join('\n'));
    const text = ['PREVIEW ONLY · Sample properties','Hello Pinku’s Home, please share details about these homes.',...lines].join('\n\n');
    el('chat').href = 'https://wa.me/'+window.PINKUS_SETTINGS.adminWhatsApp+'?text='+encodeURIComponent(text);
  }

  function edit(show) {
    el('phoneFields').hidden = !show;
    el('editPhone').hidden = show;
    phone.disabled = consent.disabled = !show;
  }
  el('enquire').onclick = () => {
    if (!items.length) return;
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
    el('saved').hidden=false;
    el('enquire').focus({preventScroll:true});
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
      approvedNumber = number;
      history.push({number,ids,date:day(),time:Date.now()});
      result.textContent='Test enquiry complete for '+ids.length+' new '+(ids.length===1?'home':'homes')+'. No message was sent.';
      send.hidden = true;
      edit(false);
      el('editPhone').hidden = true;
      el('cancelContact').focus();
    }
  };
  return {render};
})();
