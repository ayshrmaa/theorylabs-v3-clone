// Written by build.py. Runs on Vercel: anyone who asks for Markdown gets the page's index.md, everyone else gets the normal page
export const config = { matcher: ['/((?!assets/|css/|js/|_vercel/|.*\\.[a-z0-9]+$).*)'] };
const pages = new Set(["/", "/podcasting/", "/short-form/", "/launch-videos/", "/work/", "/projects/minted/", "/projects/paydai/", "/projects/evo/", "/projects/commas/", "/projects/callvera/", "/projects/reclosed/", "/projects/proof-of-talk/", "/about/", "/book-a-call/", "/contact/", "/terms/", "/privacy/"]);
const lost = "# Page not found\n\nThere is no page at this address on The Theory Labs website.\n\n- [Home](https://theorylabs-v3.vercel.app/)\n- [All pages](https://theorylabs-v3.vercel.app/sitemap.xml)\n- [Guide for assistants](https://theorylabs-v3.vercel.app/llms.txt)\n- [Contact](https://theorylabs-v3.vercel.app/contact/)\n";

export default function middleware(req) {
  const types = (req.headers.get('accept') || '').toLowerCase().split(',').map(t => { const [name, ...rest] = t.trim().split(';'); const q = rest.find(r => r.trim().startsWith('q=')); return [name.trim(), q ? parseFloat(q.split('=')[1]) : 1]; });
  const q = name => types.find(t => t[0] === name)?.[1] ?? 0;
  if (!q('text/markdown') || q('text/markdown') < q('text/html')) return;
  const url = new URL(req.url), path = url.pathname.replace(/\/*$/, '/');
  if (!pages.has(path)) return new Response(lost, { status: 404, headers: { 'content-type': 'text/markdown; charset=utf-8', vary: 'Accept' } });
  url.pathname = path + 'index.md';
  return new Response(null, { headers: { 'x-middleware-rewrite': url.toString(), vary: 'Accept' } });
}
