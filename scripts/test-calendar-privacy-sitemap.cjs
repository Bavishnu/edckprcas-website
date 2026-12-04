'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'public/assets/js/site.js'), 'utf8');
const dist = path.join(root, 'dist');
let passed = 0;
function check(name, condition) {
  if (!condition) throw new Error(`FAIL ${name}`);
  passed += 1;
  console.log(`PASS ${name}`);
}

const helperMatch = src.match(/function firstEventDateInMonth\(events, year, month\) \{[\s\S]*?\n  \}/);
check('month-selection helper exists', Boolean(helperMatch));
const sandbox = {
  parseLocalDate(value) {
    const match = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    return match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : null;
  }
};
vm.runInNewContext(`${helperMatch[0]}\nthis.firstEventDateInMonth = firstEventDateInMonth;`, sandbox);
const events = [
  { date: '2026-02-25' },
  { date: '2026-03-01' },
  { date: '2026-02-03' },
  { date: 'not-a-date' }
];
const first = sandbox.firstEventDateInMonth(events, 2026, 1);
check('month change selects earliest event date in target month', first && first.getFullYear() === 2026 && first.getMonth() === 1 && first.getDate() === 3);
check('no-event month returns null for empty-state handling', sandbox.firstEventDateInMonth(events, 2026, 4) === null);
check('month selection is year-specific', sandbox.firstEventDateInMonth(events, 2027, 1) === null);
check('month navigation invokes the month event selector', /firstEventDateInMonth\(data\?\.events \|\| \[\], nextYear, nextMonthIndex\)/.test(src));
check('calendar empty month has a distinct no-events-in-month message', src.includes('No events published in this month'));
check('selected dates still render all events for that date', src.includes("filter(event => event.date === selectedDate)"));

const privacyHtml = fs.readFileSync(path.join(root, 'public/privacy.html'), 'utf8');
check('Privacy Policy has its own page renderer key', /data-page="privacy"/.test(privacyHtml) && /privacy:privacyPage/.test(src));
check('Privacy Policy has a useful search description', /EDCKPRCAS website Privacy Policy/.test(privacyHtml));
check('privacy page has canonical URL on new domain', /canonical" href="https:\/\/new\.edckprcas\.co\.in\/privacy\.html/.test(privacyHtml));
check('footer always exposes Privacy Policy and Sitemap links', /Privacy Policy/.test(src) && /sitemap\.xml/.test(src));
check('privacy page discloses contact form and administrator cookie', /contact form/.test(src) && /kpr_sid/.test(src));
check('privacy page discloses Cloudflare D1 and conditional Resend', /Cloudflare D1/.test(src) && /Resend email delivery service/.test(src));

const sitemap = fs.readFileSync(path.join(dist, 'sitemap.xml'), 'utf8');
const robots = fs.readFileSync(path.join(dist, 'robots.txt'), 'utf8');
check('built sitemap includes the new Privacy Policy', sitemap.includes('https://new.edckprcas.co.in/privacy.html'));
check('built sitemap uses new production hostname', sitemap.includes('https://new.edckprcas.co.in/'));
check('built sitemap retains academic-year URLs', sitemap.includes('team.html?year=2024-2025') && sitemap.includes('team.html?year=2025-2026') && sitemap.includes('team.html?year=2026-2027'));
check('robots advertises the built sitemap', robots.includes('Sitemap: https://new.edckprcas.co.in/sitemap.xml'));
check('robots keeps admin and CMS paths out of indexing', robots.includes('Disallow: /admin/') && robots.includes('Disallow: /content-manager/'));
check('build generator includes privacy and new domain default', /'privacy\.html'/.test(fs.readFileSync(path.join(root, 'scripts/build-cloudflare.js'), 'utf8')) && /https:\/\/new\.edckprcas\.co\.in/.test(fs.readFileSync(path.join(root, 'scripts/build-cloudflare.js'), 'utf8')));
check('public pages are cache-busted to current site.js', /site\.js\?v=20261204-calendar-privacy/.test(fs.readFileSync(path.join(dist, 'events.html'), 'utf8')) && /site\.js\?v=20261204-calendar-privacy/.test(fs.readFileSync(path.join(dist, 'index.html'), 'utf8')));

console.log(`\n${passed} calendar/privacy/sitemap checks passed.`);
