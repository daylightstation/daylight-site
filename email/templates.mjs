// Branded SES email templates for daylightstation.dev.
// Run: node email/templates.mjs  -> writes email/dist/<name>.json (SES CreateEmailTemplate input)
// Upload: aws sesv2 create-email-template --cli-input-json file://email/dist/<name>.json
//   (or update-email-template once it exists). Profile `default`, region us-west-2.
//
// One shell, three templates. Colors and type follow styles.css on the site.
import fs from 'node:fs';
import path from 'node:path';

const C = {
  ink: '#1d1f1c', muted: '#5d625a', paper: '#faf8f3', tile: '#ffffff',
  line: '#e6e2d8', accent: '#3d5a2a',
  // the logo's own colors: sun rays, sun disc, sky, field
  ray: '#E4481C', disc: '#FFAE1A', sky: '#8fb6dd', field: '#3d5a2a',
};
const F = {
  brand: "'Roboto Condensed','Arial Narrow','Helvetica Neue',Arial,sans-serif",
  serif: "'Iowan Old Style','Palatino Linotype',Palatino,'Book Antiqua',Georgia,serif",
  sans: "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif",
  mono: "ui-monospace,SFMono-Regular,Menlo,Consolas,'Liberation Mono',monospace",
};
const SITE = 'https://daylightstation.dev';
const MARK = 'https://daylightstation.dev/assets/email/logo-192.png';
const WORDMARK = 'https://daylightstation.dev/assets/email/wordmark-560.png';
const SLOGAN = 'A self-hosted operating system<br>for your household and lifestyle.';

const button = (url, label) => `
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:26px 0 0;">
  <tr><td bgcolor="${C.accent}" style="border-radius:999px;background:${C.accent};">
    <a href="${url}" style="display:inline-block;padding:13px 24px;font:600 16px/1 ${F.sans};color:#ffffff;text-decoration:none;border-radius:999px;">${label}</a>
  </td></tr>
</table>`;

// Sunrise strip: four solid cells, so it survives clients that drop gradients.
const strip = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;"><tr>
  <td height="5" bgcolor="${C.ray}" style="border-top-left-radius:15px;height:5px;line-height:5px;font-size:0;background:${C.ray};">&nbsp;</td>
  <td height="5" bgcolor="${C.disc}" style="height:5px;line-height:5px;font-size:0;background:${C.disc};">&nbsp;</td>
  <td height="5" bgcolor="${C.sky}" style="height:5px;line-height:5px;font-size:0;background:${C.sky};">&nbsp;</td>
  <td height="5" bgcolor="${C.field}" style="border-top-right-radius:15px;height:5px;line-height:5px;font-size:0;background:${C.field};">&nbsp;</td>
</tr></table>`;

const shell = ({ preheader, inner, footer }) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>Daylight Station</title>
<style>
  @media (max-width:620px){ .pad{padding-left:24px !important;padding-right:24px !important;} .h1{font-size:30px !important;} .code{font-size:30px !important;} }
</style>
</head>
<body style="margin:0;padding:0;background:${C.tile};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${preheader}&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.tile}" style="background:${C.tile};">
<tr><td align="center" style="padding:24px 12px 40px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
    <tr><td bgcolor="${C.paper}" style="background:${C.paper};border:1px solid ${C.line};border-radius:16px;overflow:hidden;">
      ${strip}
      <div class="pad" style="padding:34px 40px 38px;font:16px/1.6 ${F.sans};color:${C.ink};text-wrap:pretty;">
${inner}
      </div>
    </td></tr>
    <tr><td align="center" style="padding:44px 4px 0;">
      <!-- footer pyramid: mark, then wordmark a little wider, then the tagline widest -->
      <a href="${SITE}" style="text-decoration:none;"><img src="${MARK}" width="84" height="84" alt="" style="display:block;border:0;outline:none;width:84px;height:84px;"></a>
    </td></tr>
    <tr><td align="center" style="padding:12px 4px 0;">
      <a href="${SITE}" style="text-decoration:none;"><img src="${WORDMARK}" width="176" height="27" alt="Daylight Station" style="display:block;border:0;outline:none;width:176px;height:auto;font:600 20px ${F.brand};color:${C.ink};"></a>
    </td></tr>
    <tr><td align="center" style="padding:12px 4px 0;">
      <p style="margin:0;font:italic 400 18px/1.4 ${F.serif};color:#8f938b;">${SLOGAN}</p>
    </td></tr>
    <tr><td align="center" style="padding:22px 12px 0;">
      <table role="presentation" width="48" cellpadding="0" cellspacing="0" border="0"><tr><td height="1" bgcolor="${C.line}" style="height:1px;line-height:1px;font-size:0;background:${C.line};">&nbsp;</td></tr></table>
    </td></tr>
    <tr><td align="center" style="padding:18px 12px 0;font:12px/1.6 ${F.sans};color:${C.muted};text-wrap:pretty;">
${footer}
    </td></tr>
  </table>
</td></tr>
</table>
</body>
</html>`;

const h1 = text => `<h1 class="h1" style="margin:0 0 14px;font:400 34px/1.12 ${F.serif};letter-spacing:-0.015em;color:${C.ink};">${text}</h1>`;
const heading = h1('{{heading}}');
const link = (href, text) => `<a href="${href}" style="color:${C.muted};text-decoration:underline;">${text}</a>`;

// Service mail always goes out, but every email still offers a way to stop updates.
// The sender passes unsubscribe_url (a signed link from the waitlist API).
const transactionalFooter = `      This is a service message about your Daylight Station account.<br>
      It is sent even if you have unsubscribed from updates.<br>
      {{#if unsubscribe_url}}${link('{{unsubscribe_url}}', 'Unsubscribe from updates')} &middot; {{/if}}${link(SITE, 'daylightstation.dev')}`;

const marketingFooter = `      You subscribed to Daylight Station updates. ${link('{{amazonSESUnsubscribeUrl}}', 'Unsubscribe')}<br>
      {{mailing_address}}<br>
      ${link(SITE, 'daylightstation.dev')}`;

const templates = {
  // General service message: notices, receipts, account changes.
  // Vars: subject, preheader, heading, body_html, body_text, [cta_url, cta_label, unsubscribe_url]
  'daylight-notice': {
    Subject: '{{subject}}',
    Html: shell({
      preheader: '{{preheader}}',
      inner: `${heading}
<div style="margin:0;">{{{body_html}}}</div>
{{#if cta_url}}${button('{{cta_url}}', '{{cta_label}}')}{{/if}}`,
      footer: transactionalFooter,
    }),
    Text: `{{heading}}\n\n{{body_text}}\n{{#if cta_url}}\n{{cta_label}}: {{cta_url}}\n{{/if}}\n--\nDaylight Station\nhttps://daylightstation.dev\nThis is a service message about your account.{{#if unsubscribe_url}}\nUnsubscribe from updates: {{unsubscribe_url}}{{/if}}`,
  },

  // Sign-in / verification code.
  // Vars: code, minutes, [purpose, unsubscribe_url]
  'daylight-code': {
    Subject: 'Your Daylight Station code: {{code}}',
    Html: shell({
      preheader: 'Your code is {{code}}. It expires in {{minutes}} minutes.',
      inner: `${h1('Your sign-in code')}
<p style="margin:0 0 22px;color:${C.muted};">Enter it to {{#if purpose}}{{purpose}}{{else}}sign in{{/if}}. It expires in {{minutes}} minutes.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
  <td align="center" bgcolor="${C.tile}" style="background:${C.tile};border:1px solid ${C.line};border-radius:12px;padding:20px 12px;">
    <span class="code" style="font:600 38px/1 ${F.sans};letter-spacing:0.14em;font-variant-numeric:tabular-nums;color:${C.ink};">{{code}}</span>
  </td>
</tr></table>
<p style="margin:22px 0 0;color:${C.muted};font-size:14px;">Didn't ask for this? You can ignore it. Nobody can sign in without the code.</p>`,
      footer: transactionalFooter,
    }),
    Text: `Your Daylight Station code: {{code}}\n\nEnter it to {{#if purpose}}{{purpose}}{{else}}sign in{{/if}}. It expires in {{minutes}} minutes.\nIf you did not ask for this, ignore this email.\n\n--\nDaylight Station\nhttps://daylightstation.dev{{#if unsubscribe_url}}\nUnsubscribe from updates: {{unsubscribe_url}}{{/if}}`,
  },

  // Newsletter / product update. Send with config set daylight-marketing and
  // ListManagementOptions {ContactListName: daylight, TopicName: ...} so the
  // unsubscribe URL and the one-click List-Unsubscribe header are filled in.
  // Vars: subject, preheader, eyebrow, heading, body_html, body_text, [cta_url, cta_label], mailing_address
  'daylight-update': {
    Subject: '{{subject}}',
    Html: shell({
      preheader: '{{preheader}}',
      inner: `{{#if eyebrow}}<p style="margin:0 0 8px;font:600 14px/1 ${F.brand};letter-spacing:0.06em;text-transform:uppercase;color:${C.accent};">{{eyebrow}}</p>{{/if}}
${heading}
<div style="margin:0;">{{{body_html}}}</div>
{{#if cta_url}}${button('{{cta_url}}', '{{cta_label}}')}{{/if}}`,
      footer: marketingFooter,
    }),
    Text: `{{heading}}\n\n{{body_text}}\n{{#if cta_url}}\n{{cta_label}}: {{cta_url}}\n{{/if}}\n--\nDaylight Station - https://daylightstation.dev\n{{mailing_address}}\nUnsubscribe: {{amazonSESUnsubscribeUrl}}`,
  },
};

// No single word alone on the last line: tie the last two words of every text run
// with a no-break space. Works in every client; text-wrap:pretty covers what clients
// that support it can do for the variable content.
export const tieLastWords = html => html.replace(/<(style|title)[\s\S]*?<\/\1>|>([^<>]+)</g, (m, tag, text) => {
  if (tag || !text || text.trim().split(/\s+/).length < 4) return m;
  return '>' + text.replace(/ +(\S+)(\s*)$/, '&nbsp;$1$2') + '<';
});

const out = path.join(path.dirname(new URL(import.meta.url).pathname), 'dist');
fs.mkdirSync(out, { recursive: true });
for (const [name, content] of Object.entries(templates)) {
  const input = { TemplateName: name, TemplateContent: { ...content, Html: tieLastWords(content.Html) } };
  fs.writeFileSync(path.join(out, `${name}.json`), JSON.stringify(input, null, 2));
  console.log(`wrote email/dist/${name}.json`);
}
