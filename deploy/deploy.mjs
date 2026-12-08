#!/usr/bin/env node
// Applies the site's hosting settings that must not live in this public repo:
// the analytics proxy rewrites and the build variables that turn the analytics tag on.
// Run it through deploy/run.sh, which injects the values from Infisical.
//
// Required env: AWS_REGION, DEPLOY_ROLE_ARN, SITE_AMPLIFY_APP_ID, SITE_BRANCH,
//   CLICKY_SITE_ID, CLICKY_JS_PATH, CLICKY_BEACON_PATH
// The caller's own AWS credentials only need permission to assume DEPLOY_ROLE_ARN.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const REQUIRED = ['AWS_REGION', 'DEPLOY_ROLE_ARN', 'SITE_AMPLIFY_APP_ID', 'SITE_BRANCH', 'CLICKY_SITE_ID', 'CLICKY_JS_PATH', 'CLICKY_BEACON_PATH'];
const missing = REQUIRED.filter(k => !process.env[k]);
if (missing.length) { console.error(`missing env: ${missing.join(', ')}`); process.exit(1); }
const E = process.env;

let creds = {};
const childEnv = () => { const e = { ...process.env, ...creds }; if (creds.AWS_SESSION_TOKEN) delete e.AWS_PROFILE; return e; };
const aws = args => {
  const out = execFileSync('aws', [...args, '--region', E.AWS_REGION, '--output', 'json'], { env: childEnv(), encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  return out.trim() ? JSON.parse(out) : {};
};
const withFile = (data, fn) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'site-'));
  const file = path.join(dir, 'in.json');
  fs.writeFileSync(file, JSON.stringify(data), { mode: 0o600 });
  try { return fn(`file://${file}`); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
};

const s = aws(['sts', 'assume-role', '--role-arn', E.DEPLOY_ROLE_ARN, '--role-session-name', `site-${os.userInfo().username}`]).Credentials;
creds = { AWS_ACCESS_KEY_ID: s.AccessKeyId, AWS_SECRET_ACCESS_KEY: s.SecretAccessKey, AWS_SESSION_TOKEN: s.SessionToken };
console.log('- assumed the deploy role');

const app = aws(['amplify', 'get-app', '--app-id', E.SITE_AMPLIFY_APP_ID]).app;

// Analytics proxy (Clicky's anti-adblock setup, done as hosting rewrites instead of nginx).
// Exact-path rules go before the catch-all.
const proxy = [
  { source: E.CLICKY_JS_PATH, target: `https://static.getclicky.com/js?in=${encodeURIComponent(E.CLICKY_BEACON_PATH)}`, status: '200' },
  { source: E.CLICKY_BEACON_PATH, target: 'https://in.getclicky.com/in.php', status: '200' },
];
const ours = new Set(proxy.map(r => r.source));
const rules = [...proxy, ...(app.customRules || []).filter(r => !ours.has(r.source))];
withFile(rules, f => aws(['amplify', 'update-app', '--app-id', E.SITE_AMPLIFY_APP_ID, '--custom-rules', f]));
console.log('- analytics proxy rewrites set');

const vars = { ...(app.environmentVariables || {}), CLICKY_SITE_ID: E.CLICKY_SITE_ID, CLICKY_JS_PATH: E.CLICKY_JS_PATH };
const changed = Object.entries(vars).some(([k, v]) => (app.environmentVariables || {})[k] !== v);
if (changed) {
  withFile(vars, f => aws(['amplify', 'update-app', '--app-id', E.SITE_AMPLIFY_APP_ID, '--environment-variables', f]));
  console.log('- build variables updated');
}
// Variables only reach the page on the next build. Pass --rebuild to force one.
if (changed || process.argv.includes('--rebuild')) {
  try {
    const job = aws(['amplify', 'start-job', '--app-id', E.SITE_AMPLIFY_APP_ID, '--branch-name', E.SITE_BRANCH, '--job-type', 'RELEASE']);
    console.log(`- rebuild started (job ${job.jobSummary.jobId})`);
  } catch (e) {
    if (!String(e.stderr).includes('LimitExceededException')) throw e;
    console.log('- a build is already running; when it finishes, run deploy/run.sh --rebuild so the next build has the variables');
  }
} else {
  console.log('- build variables already current');
}
console.log('done');
