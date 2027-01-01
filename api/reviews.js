const store = require('../lib/review-store');
const programs = ['Ek Ders Hakediş Sistemi','DoğruFatura','DoğruTemin','TEHYS','Görev Yolluğu Hesaplayıcısı','MTSK Hakediş Sistemi'];
module.exports = async (req,res) => {
  res.setHeader('Cache-Control','no-store');
  try {
    if(req.method==='GET') return res.status(200).json({reviews:(await store.list()).filter(r=>r.status==='approved')});
    if(req.method!=='POST') return res.status(405).json({error:'method'});
    const {first,last,program,message,rating,privacyAcknowledged,website=''}=req.body || {};
    if(website) return res.status(200).json({ok:true});
    if(privacyAcknowledged !== true) return res.status(400).json({error:'privacy'});
    if(typeof first!=='string'||typeof last!=='string'||typeof message!=='string'||!first.trim()||!last.trim()||first.length>60||last.length>60||message.trim().length<5||message.length>600||!programs.includes(program)||!Number.isInteger(rating)||rating<1||rating>5) return res.status(400).json({error:'invalid'});
    const mask=s=>Array.from(s.trim())[0].toLocaleUpperCase('tr-TR')+'****';
    const review={name:`${mask(first)} ${mask(last)}`,program,message:message.trim(),rating};
    await store.ensurePrivate();
    // Only a masked name is stored in the private repository.
    await store.github('/issues',{method:'POST',body:JSON.stringify({title:'Site değerlendirmesi',body:store.MARKER+JSON.stringify(review),labels:[store.REVIEW_LABEL]})});
    await store.notify('Sitede onay bekleyen yorum var','Yeni bir değerlendirme bekliyor. Yönetim sayfasından inceleyebilirsiniz.');
    return res.status(201).json({ok:true});
  } catch { return res.status(503).json({error:'unavailable'}); }
};
