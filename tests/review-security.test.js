const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const admin = require('../api/admin');
const reviews = require('../api/reviews');
const originalFetch = global.fetch;
const response = () => ({ statusCode: 0, headers: {}, setHeader(k,v){this.headers[k]=v}, status(s){this.statusCode=s;return this}, json(v){this.body=v;return this}, send(v){this.body=v;return this}, redirect(s,v){this.statusCode=s;this.location=v;return this} });
afterEach(() => { global.fetch = originalFetch; });
test('unconfigured administrator cannot read or approve reviews', async () => {
  delete process.env.GITHUB_OAUTH_CLIENT_SECRET;
  const res=response(); await admin({method:'GET',query:{action:'list'},headers:{}},res);
  assert.equal(res.statusCode,503);
});
test('forged administrator session cannot approve reviews', async () => {
  Object.assign(process.env,{GITHUB_OAUTH_CLIENT_ID:'test',GITHUB_OAUTH_CLIENT_SECRET:'a'.repeat(40),ADMIN_GITHUB_LOGIN:'owner',SITE_ORIGIN:'https://example.test'});
  const res=response(); await admin({method:'POST',query:{action:'moderate'},headers:{cookie:'review_admin=forged.forged',origin:'https://example.test'},body:{id:1,decision:'approve'}},res);
  assert.equal(res.statusCode,401);
});
test('OAuth login refuses an untrusted host', async () => {
  Object.assign(process.env,{GITHUB_OAUTH_CLIENT_ID:'test',GITHUB_OAUTH_CLIENT_SECRET:'a'.repeat(40),ADMIN_GITHUB_LOGIN:'owner',SITE_ORIGIN:'https://example.test',VERCEL_URL:'staged.vercel.app'});
  const res=response();await admin({method:'GET',query:{action:'login'},headers:{host:'attacker.test'}},res);
  assert.equal(res.statusCode,503);
});
test('a public repository cannot be used to store reviews', async () => {
  Object.assign(process.env,{REVIEW_GITHUB_TOKEN:'test',REVIEW_GITHUB_OWNER:'owner',REVIEW_GITHUB_REPO:'reviews'});
  let calls=0; global.fetch=async()=>{calls++;return {ok:true,status:200,json:async()=>({private:false})}};
  const res=response(); await reviews({method:'POST',body:{first:'Test',last:'Person',program:'TEHYS',message:'Test review',rating:5,privacyAcknowledged:true}},res);
  assert.equal(res.statusCode,503); assert.equal(calls,1);
});
test('public review endpoint never returns pending comments', async () => {
  Object.assign(process.env,{REVIEW_GITHUB_TOKEN:'test',REVIEW_GITHUB_OWNER:'owner',REVIEW_GITHUB_REPO:'reviews'});
  const issue = (id,labels,message) => ({number:id,labels:labels.map(name=>({name})),body:'WEBSITE_REVIEW_V1\n'+JSON.stringify({name:'A**** B****',program:'TEHYS',rating:5,message}),created_at:'2026-01-01'});
  global.fetch=async url=>({ok:true,status:200,json:async()=>String(url).includes('/issues?')?[issue(1,['website-review'],'private pending'),issue(2,['website-review','approved'],'published review')]:{private:true}});
  const res=response(); await reviews({method:'GET'},res);
  assert.equal(res.statusCode,200); assert.equal(res.body.reviews.length,1); assert.equal(res.body.reviews[0].message,'published review');
});
test('a Görev Yolluğu review stores only masked names and remains unapproved', async () => {
  Object.assign(process.env,{REVIEW_GITHUB_TOKEN:'test',REVIEW_GITHUB_OWNER:'owner',REVIEW_GITHUB_REPO:'reviews'});
  delete process.env.FEEDBACK_MAIL_PASSWORD;
  let created;
  global.fetch=async (url,options={}) => ({ok:true,status:200,json:async()=>{if(options.method==='POST'){created=JSON.parse(options.body);return {number:1}}return {private:true}}});
  const program = 'Görev Yolluğu Hesaplayıcısı';
  const res=response(); await reviews({method:'POST',body:{first:'Deneme',last:'Kullanıcı',program,message:'Örnek görüş metni',rating:5,privacyAcknowledged:true}},res);
  assert.equal(res.statusCode,201);assert.ok(created.body.includes('D**** K****'));assert.ok(!created.body.includes('Deneme'));assert.ok(!created.body.includes('Kullanıcı'));assert.deepEqual(created.labels,['website-review']);
  assert.equal(JSON.parse(created.body.split('\n')[1]).program, program);
});
test('review submission without affirmative consent does not reach storage', async () => {
  let calls = 0;
  global.fetch = async () => { calls++; throw new Error('Unexpected storage request'); };
  const review = { first: 'Test', last: 'Person', program: 'TEHYS', message: 'Test review', rating: 5 };
  for (const privacyAcknowledged of [undefined, false, 'true']) {
    const res = response();
    await reviews({ method: 'POST', body: { ...review, privacyAcknowledged } }, res);
    assert.equal(res.statusCode, 400);
    assert.deepEqual(res.body, { error: 'privacy' });
  }
  assert.equal(calls, 0);
});
