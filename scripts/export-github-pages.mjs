import {campaigns} from './campaigns.mjs';
import {collection} from './reading.mjs';
import { createHash } from "node:crypto";
import { access, copyFile, cp, mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const projectRoot = fileURLToPath(new URL("../", import.meta.url));
const clientDir = path.join(projectRoot, "dist", "client");
const workerFile = path.join(projectRoot, "dist", "server", "index.js");
const outputDir = path.join(projectRoot, "pages-dist");

await access(clientDir);
await access(workerFile);

await rm(outputDir, { recursive: true, force: true });
await mkdir(outputDir, { recursive: true });
await cp(clientDir, outputDir, { recursive: true });

const workerUrl = pathToFileURL(workerFile);
workerUrl.searchParams.set("static-export", `${process.pid}-${Date.now()}`);
const { default: worker } = await import(workerUrl.href);

const response = await worker.fetch(
  new Request("https://static-export.invalid/", {
    headers: { accept: "text/html" },
  }),
  {
    ASSETS: {
      fetch: async () => new Response("Not found", { status: 404 }),
    },
  },
  {
    waitUntil() {},
    passThroughOnException() {},
  },
);

if (!response.ok) {
  throw new Error(`Static render failed with HTTP ${response.status}`);
}

const contentType = response.headers.get("content-type") ?? "";
if (!contentType.startsWith("text/html")) {
  throw new Error(`Expected HTML, received ${contentType || "no content type"}`);
}

const html = (await response.text())
  .replaceAll("/assets/", "./assets/")
  .replace(/\b(src|href)="\/(?!\/)/g, '$1="./');

if (!html.includes("ZUZU") || !html.includes("TRPG-holic")) {
  throw new Error("Static render is missing the site identity.");
}

const rootRelativeSiteAssets = [
  '"/assets/',
  '"/zuzu-cheers',
  '"/witch-curse-cover',
];

if (rootRelativeSiteAssets.some((assetPath) => html.includes(assetPath))) {
  throw new Error("Static render still contains root-relative site assets.");
}

await writeFile(path.join(outputDir, "index.html"), html, "utf8");
await copyFile(
  path.join(outputDir, "index.html"),
  path.join(outputDir, "404.html"),
);
// Export the standalone TRPG workbench alongside the main portfolio.
const workbenchSource = path.join(projectRoot, "trpg-workbench", "index.html");
const workbenchOutput = path.join(outputDir, "trpg-workbench");
await mkdir(workbenchOutput, { recursive: true });
await copyFile(workbenchSource, path.join(workbenchOutput, "index.html"));

await writeFile(path.join(outputDir, ".nojekyll"), "", "utf8");

console.log(`GitHub Pages output created at ${outputDir}`);

import { readFile as readFolioFile } from 'node:fs/promises';

// ZUZU folios v2
const folios = JSON.parse(await readFolioFile(path.join(projectRoot, "character-pages.json"), "utf8"));
const directory = path.join(outputDir,"characters");
await mkdir(directory,{recursive:true});
// Match the home .brand on every export, including new Sheets profiles.
const profileBrand = '<a class="brand" href="../#top">ZUZU <span>／</span> TRPG-holic</a>';
const typeCSS = await readFolioFile(path.join(projectRoot,'scripts/typography.css'),'utf8');
const profileStyle = `<style>
${typeCSS}
body { font:var(--site-copy); }
h1 {
  font:600 clamp(28px,4vw,52px)/1.3 var(--site-sans);
  letter-spacing:-.035em;
}
h2 { font:var(--site-heading); letter-spacing:-.025em; }
h2 small, .song small { font:400 var(--site-caption)/1.5 var(--site-sans); letter-spacing:.04em; }
dt, summary { font-weight:650; }
footer a.back { font:400 var(--site-caption)/1.5 var(--site-sans); }
@media(max-width:760px) { footer a.back { font-size:13px; } }

header .brand {
  display:block;
  font:700 13px/1.5 var(--site-sans);
  letter-spacing:-.02em;
  color:#15211d;
  text-decoration:none;
  white-space:nowrap;
}
header .brand span { color:#0d8b67; }
/* Both return destinations use the home navigation typography. */
header a.back {
  font:400 12px/1.5 var(--site-sans);
  color:#64706b;
  text-decoration:none;
}
@media (min-width:761px) {
  header a.back:hover { color:#0d8b67; }
}
@media (max-width:760px) {
  header a.back { font-size:13px; color:#15211d; }
}
.peers { display:flex;align-items:center;flex-wrap:wrap;gap:6px 10px;margin-top:8px }
.peers small { font-size:12px }
.peers a { font-size:13px;font-weight:600;gap:6px;padding:4px 9px;background:#f5f2f6;border-radius:22px }
.peers img { width:32px;height:32px;object-fit:cover;object-position:50% 25%;border-radius:50%;margin:0;mix-blend-mode:normal }
ul:has(.peers) { columns:1 }
</style>`;

/* Build links only from the published sheet snapshot, never from draft rows. */
const recordLine = folios.links.match(/^const records = (.*);$/m);
if (!recordLine) throw Error('Missing public character records');
const roster = JSON.parse(recordLine[1]);
const logs = await campaigns(JSON.parse(await readFolioFile(path.join(projectRoot,'campaigns.json'),'utf8')),roster,outputDir,folios.avatars||{});
const casts = new Map(), byKey = new Map();
for (const row of roster) {
  if (!Object.hasOwn(folios.pages,row.id)) continue;
  const group = JSON.stringify([row.system,row.title]);
  if (!casts.has(group)) casts.set(group,new Map());
  const cast = casts.get(group);
  cast.set(row.id,row);
  byKey.set(encodeURIComponent(row.key),cast);
}
const escapeText = value => value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
function withPeers(page,id) {
  return page.replace(/<li><a href="\.\.\/#record=([^"]+)">[\s\S]*?<\/li>/g,(item,key)=>{
    const cast=byKey.get(key);
    if (!cast || cast.size<2 || !cast.has(id)) return item;
    const links=[];
    for (const peer of cast.values()) {
      if (peer.id===id) continue;
      const file=peer.image?.match(/^\.\/characters\/([\w-]+\.webp)$/)?.[1];
      const portrait=file && Object.hasOwn(folios.avatars||{},file)
        ? '<img alt="" src="./'+file+'">' : '';
      links.push('<a href="./'+peer.id+'.html?from='+encodeURIComponent(peer.key)+'">'+portrait+escapeText(peer.name)+' ↗</a>');
    }
    return item.slice(0,-5)+'<div class="peers"><small>同劇本角色</small>'+links.join('')+'</div></li>';
  });
}
for (const [id,page] of Object.entries(folios.pages)) {
  if (!/^[a-zA-Z0-9_-]+$/.test(id)) throw Error("Invalid profile ID");
  const profile = logs.profile(withPeers(page,id))
    .replace('</head>', profileStyle + '</head>')
    .replace('<a href="../#top">ZUZU ／ TRPG-holic</a>', profileBrand);
  await writeFile(path.join(directory,id+".html"),collection(profile,id,directory).replace('</body>', `<script>if(new URLSearchParams(location.search).get("from")==="gallery"){document.querySelectorAll(".back").forEach(a=>{a.href="../#characters";a.textContent="返回角色們"});document.querySelectorAll(".peers a").forEach(a=>a.search="?from=gallery")}</script></body>`));
}
for (const [file,data] of Object.entries(folios.avatars||{})){
  if (!/^[a-zA-Z0-9_-]+[.]webp$/.test(file)) throw Error("Invalid portrait name");
  await writeFile(path.join(directory,file),Buffer.from(data,"base64"));
}
const galleryJS = await readFolioFile(path.join(projectRoot,'scripts/gallery.js'),'utf8');
const galleryCSS = await readFolioFile(path.join(projectRoot,'scripts/gallery.css'),'utf8');
const heroes = Object.entries(folios.pages).map(([id,page])=>{
  const header=page.match(/<div class="hero"[^>]*>([\s\S]*?)<\/div>\s*<\/div>/)?.[1];
  if(!header?.includes('<h1>'))throw Error('Missing profile header: '+id);
  const img = header.match(/<img src="\.\/([a-zA-Z0-9_-]+\.webp)"/)?.[1];
  const portrait = img && Object.hasOwn(folios.avatars||{},img) ? './characters/'+img : '';
  return [id,header.replace(/<img [^>]*>/g,'').split('<blockquote>')[0],portrait];
});
const uniqueRecords = [...new Map(roster.map(r=>[r.key,r])).values()];
const bundle = logs.client + '\n' + folios.links.replace(recordLine[0],()=> 'const records = '+JSON.stringify(uniqueRecords)+';')
  // Client hydration may replace the original #played node.
  .replace("const played = document.querySelector('#played');", "const getPlayed = () => document.querySelector('#played');")
  .replaceAll("played.", "getPlayed()?.")
  .replace("的人物誌'", "的角色介紹'").replace('img.src = r.image;', 'img.onerror = () => img.remove(); img.src = r.image;')
  + '\n' + galleryJS + '\nstartGallery('+JSON.stringify(heroes)+');\n';
const fileName = 'character-links.'+createHash('sha256').update(bundle).digest('hex').slice(0,16)+'.js';
await writeFile(path.join(outputDir,fileName),bundle);
// Old HTML in a browser cache may still request the original asset.
await writeFile(path.join(outputDir,'character-links.js'),bundle);
const integration = folios.integration.replace('./character-links.js','./'+fileName);
if (!integration.includes(fileName)) throw Error('Missing character module');
const home = html.replace('</head>',()=>'<style>'+galleryCSS+'\n'+typeCSS+'</style>'+integration+'</head>');
await writeFile(path.join(outputDir,'index.html'),home);
await writeFile(path.join(outputDir,'404.html'),home);
