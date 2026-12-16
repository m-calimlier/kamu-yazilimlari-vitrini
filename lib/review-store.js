const nodemailer = require('nodemailer');
const REVIEW_LABEL = 'website-review';
const MARKER = 'WEBSITE_REVIEW_V1\n';

function config() {
  const { REVIEW_GITHUB_TOKEN: token, REVIEW_GITHUB_OWNER: owner, REVIEW_GITHUB_REPO: repo } = process.env;
  if (!token || !/^[a-zA-Z0-9-]{1,39}$/.test(owner || '') || !/^[a-zA-Z0-9_.-]{1,100}$/.test(repo || '')) throw new Error('unconfigured');
  return { token, owner, repo };
}
async function github(path, options = {}) {
  const { token, owner, repo } = config();
  const response = await fetch(`https://api.github.com/repos/${owner}/${repo}${path}`, { ...options, headers: { Accept:'application/vnd.github+json', 'X-GitHub-Api-Version':'2022-11-28', Authorization:`Bearer ${token}`, ...(options.body ? {'Content-Type':'application/json'} : {}), ...options.headers } });
  if (!response.ok) throw new Error('github failure');
  return response.status === 204 ? null : response.json();
}
async function ensurePrivate() { const repo = await github(''); if (!repo.private) throw new Error('repository must be private'); }
function decode(issue) {
  if (!issue || issue.pull_request || !issue.labels.some(l => l.name === REVIEW_LABEL) || typeof issue.body !== 'string' || !issue.body.startsWith(MARKER)) return null;
  try { const r=JSON.parse(issue.body.slice(MARKER.length)); if (!r || !Number.isInteger(r.rating) || r.rating < 1 || r.rating > 5 || typeof r.name !== 'string' || typeof r.program !== 'string' || typeof r.message !== 'string') return null; return { id:issue.number, name:r.name, program:r.program, message:r.message, rating:r.rating, status: issue.labels.some(l=>l.name==='approved') ? 'approved' : 'pending', created:issue.created_at }; } catch { return null; }
}
async function list() { await ensurePrivate(); const result=[]; for (let p=1;p<=5;p++) { const page=await github(`/issues?state=open&labels=${REVIEW_LABEL}&per_page=100&page=${p}`); result.push(...page.map(decode).filter(Boolean)); if(page.length<100) break; } return result; }
async function notify(subject, body) {
  const { FEEDBACK_MAIL_USER:user, FEEDBACK_MAIL_PASSWORD:pass, FEEDBACK_MAIL_TO:to }=process.env;
  if(!user||!pass||!to) return;
  try { await nodemailer.createTransport({host:'smtp.gmail.com',port:465,secure:true,auth:{user,pass},connectionTimeout:7000,socketTimeout:7000}).sendMail({from:user,to,subject,text:body}); } catch { console.error('Review notification failed'); }
}
module.exports={ github, ensurePrivate, decode, list, notify, MARKER, REVIEW_LABEL };
