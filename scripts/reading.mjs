import {writeFileSync} from 'node:fs'
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
import {join} from 'node:path'
const css=`<style>
#texts{scroll-margin-top:32px}
#texts details,#texts .story{display:block;padding:20px 0;margin:0;background:none;border-radius:0;border-bottom:1px solid #dce5e1;color:#192820;text-decoration:none}
#texts div>:first-child:is(details,.story){padding-top:0}
#texts summary{color:inherit;font-size:19px;line-height:1.6}
#texts summary::-webkit-details-marker{display:none}
#texts summary:after{color:#137a62}
#texts .kind,.meta{color:#14765f;font-size:13px;letter-spacing:.08em;font-weight:550}
.story strong{font-size:24px;display:block;margin:4px 0 12px}
.story p{color:#485851;line-height:1.9}
.story b{color:#13775e;font-size:14px}
.story:hover b,#texts summary:hover{text-decoration:underline;text-underline-offset:5px}
.reader{color:#1d2924;width:min(88%,640px);padding:0 0 56px}
.reader .byline{justify-content:start;gap:12px;color:inherit;font-size:15px;font-weight:600;width:fit-content}
.byline img{width:46px;height:46px;object-fit:contain;border-radius:50%;background:#edf5f2;margin:0;padding:2px}
.reader .intro{margin:clamp(36px,7vw,76px) 0 32px;border-bottom:1px solid #dce5e1;padding-bottom:28px}
.reader h1{font-size:clamp(36px,6vw,48px);margin:18px 0 10px;letter-spacing:.05em}
.prose{font:400 17px/2 var(--site-sans);letter-spacing:.025em;overflow-wrap:anywhere}
.prose p{white-space:pre-line;margin:0 0 1.25em}
.prose hr{margin:2.8em auto;border:0;background:radial-gradient(circle,#358576 2px,transparent 2.5px) 0 0/18px 10px;width:54px;height:10px}
.reader footer{display:flex;justify-content:space-between;margin-top:48px;border-top:1px solid #dce5e1;padding-top:24px}
.reader footer a{color:#10755b;font-size:14px}
.progress{position:fixed;top:0;left:0;height:3px;background:#168363;width:0;pointer-events:none}
@media(max-width:600px){.prose{font-size:16px;line-height:1.95}#texts{padding-bottom:6px}}
</style>`
const format=body=>body.trim().split(/\n\s*\n/).map(p=>/^▰+$/.test(p.trim())?'<hr>':'<p>'+esc(p.split('\n').map(l=>l.trim()).join('\n'))+'</p>').join('')
const decode=s=>s.replace(/&(lt|gt|amp|quot|#39|#x27|apos);/g,(_,key)=>({lt:'<',gt:'>',amp:'&',quot:'"','#39':"'",'#x27':"'",apos:"'"})[key])
// Sheets generates escaped HTML for published entries. Keep unrecognized markup intact.
export function collection(page,id,dir){
 const section=page.match(/<section><h2>文字收藏<\/h2>[\s\S]*?<\/section>/)?.[0]
 if(!section)return page
 const name=decode(page.match(/<h1>([^<]+)<\/h1>/)?.[1]||id)
 const entries=[...section.matchAll(/<details(?: data-type="([^"]*)")?><summary>([^<]*)<\/summary><small>([^<]*)<\/small><div class="shop">([^<]*)<\/div><\/details>/g)]
 if(!entries.length||entries.length!==(section.match(/<details/g)||[]).length)return page
 const items=entries.map(([,type,title,date,body])=>({name,title:decode(title),date:decode(date),body:decode(body),type:decode(type||'')}))
 const head=page.split('<main>')[0].replace('</head>',css+'</head>')
 const avatar=page.match(/<div class="hero"[^>]*>\s*<img src="([^"]+)"/)?.[1]
 const cards=items.map(({title,type,date,body,name},i)=>{
 const size=Array.from(body.replace(/\s/g,'')).length
 const meta=esc([type|| (size>=600?'長文':'短文'),date].filter(Boolean).join('　'))
 console.log(id,title,size)
 if(size<600)return '<details><summary><span><span class="kind">'+meta+'</span><br>'+esc(title)+'</span></summary><div class="prose" style="margin-top:20px">'+format(body)+'</div></details>'
 const path=id+'-text-'+(i+1)+'.html'
 const back='./'+id+'.html?from=gallery#texts'
 const part=body.trim().split(/\n\s*\n/).slice(0,2).join('\n\n')
 const excerpt=Array.from(part).slice(0,108).join('')+(Array.from(part).length>108?'…':'')
 writeFileSync(join(dir,path),head.replace(/<title>.*?<\/title>/,()=>'<title>'+esc(title+'｜'+name)+'｜ZUZU TRPG-holic</title>').replace(/<a class="back".*?<\/a>/,()=>'<a class="back" href="'+back+'">返回'+esc(name)+'</a>')+
 `<div class="progress"></div><main class="reader"><article><div class="intro"><a class="byline" href="${back}">${avatar?'<img alt="" src="'+avatar+'">':''}${esc(name)}</a><h1>${esc(title)}</h1><div class="meta">${meta}　·　約 ${Math.ceil(size/350)} 分鐘閱讀</div></div><div class="prose">${format(body)}</div></article><footer><a href="${back}">← 返回${esc(name)}</a><a href="#">回頂端 ↑</a></footer></main><script>function progress(){document.querySelector('.progress').style.width=Math.min(100,100*scrollY/Math.max(1,document.documentElement.scrollHeight-innerHeight))+'%'}addEventListener('scroll',progress);addEventListener('resize',progress);progress()</script></body></html>`)
 return `<a class="story" href="./${path}"><span class="kind">${meta}</span><strong>${esc(title)}</strong>${format(excerpt)}<b>閱讀全文 ↗</b></a>`
 }).join('')
 return page.replace('</head>',css+'</head>').replace(section,()=>'<section id="texts"><h2>文字收藏</h2><div>'+cards+'</div></section>')
}
