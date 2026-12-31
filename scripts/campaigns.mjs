import {mkdir,writeFile,copyFile} from 'node:fs/promises'
import path from 'node:path'
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const num=i=>String(i+1).padStart(2,'0')
const css=`
*{box-sizing:border-box}html{scroll-padding-top:82px}body{margin:0;font:16px/1.95 Inter,"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif;color:#192621;overflow-wrap:anywhere}
a{color:#137659;text-decoration:none}a:hover,summary:hover{text-decoration:underline;text-underline-offset:5px}
header{position:sticky;top:0;background:white;z-index:2;border-bottom:1px solid #dce4e0}
nav,footer,.bar{display:flex;align-items:center;justify-content:space-between;gap:14px}
nav{max-width:1040px;padding:18px 5%;margin:auto;font-size:13px}nav a{color:#56655f}nav b{color:#15211d;letter-spacing:-.02em}em,small,summary{color:#11795b;font-style:normal}
#progress{position:absolute;height:3px;width:0;bottom:-1px;background:#168363}
main{max-width:670px;width:89%;margin:60px auto}h1,h2,h3{line-height:1.4}h1{font-size:clamp(30px,5vw,47px);margin:12px 0 18px;letter-spacing:.02em}
small{font-size:13px;font-weight:600;letter-spacing:.075em}.bar{justify-content:start;flex-wrap:wrap;font-size:14px}
.bar a{display:flex;gap:7px;align-items:center;color:#32473f;font-weight:600}
figure{margin:22px 0 30px}figure a{display:block;margin:0;cursor:zoom-in}figure img{display:block;max-width:100%;height:auto;margin:auto}
.bar img{width:40px;height:40px;background:#edf4f0;border-radius:50%;object-fit:contain}
aside{font-size:14px;color:#665632;margin:24px 0 18px}
details{border-block:1px solid #dce4e0;padding:14px 0}summary{cursor:pointer;font-weight:600}details a{display:block;padding:6px 0;font-size:15px}
section{margin:54px 0;border-bottom:1px solid #dce4e0;padding-bottom:32px}
h2{font-size:clamp(23px,4vw,30px);margin:6px 0 28px}h3{font-size:19px;color:#137659;margin:30px 0 12px}
p{margin:0 0 14px;letter-spacing:.02em}p.line{border-left:2px solid #a9cdbf;padding:4px 0 4px 16px;margin:0;color:#29473d}p.line+p:not(.line){margin-top:16px}
footer,section a{font-size:14px}section a{display:inline-block;margin-top:12px}
@media(max-width:560px){main{margin:34px auto}nav{gap:8px;font-size:12px}section{margin:36px 0}nav b{white-space:nowrap}}
`
export async function campaigns(items,roster,out,avatars){
 await mkdir(path.join(out,'records'),{recursive:true})
 const paths=new Map(),rows=[]
 for(const [index,c] of items.entries()){
  if(!/^[a-z0-9-]+$/.test(c.slug))throw Error('Invalid campaign slug')
  const url='records/'+c.slug+'.html'
  const cast=[...new Map(roster.filter(r=>r.system===c.system&&r.title===c.title).map(r=>[r.id,r])).values()]
  const back=cast.length?'../#record='+encodeURIComponent(cast[0].key):'../#played'
  rows.push({title:c.title,system:c.system,url})
  const characters=cast.map(r=>{
   paths.set(encodeURIComponent(r.key),url)
   const file=r.image?.match(/^\.\/characters\/([\w-]+\.webp)$/)?.[1]
   const img=file&&Object.hasOwn(avatars,file)?'<img alt="" src="../characters/'+file+'">':''
   return '<a href="../characters/'+r.id+'.html?from='+encodeURIComponent(r.key)+'">'+img+esc(r.name)+' ↗</a>'
  }).join('')
  const toc=c.chapters.map((ch,i)=>'<a href="#ch'+num(i)+'">'+num(i)+'　'+esc(ch.title)+'</a>').join('')
  const assets=new URL('../campaign-images/'+c.slug+'/',import.meta.url)
  const images=new Map()
  for(const ch of c.chapters)for(const s of ch.sections)for(const img of s.images||[]){
   if(!/^[0-9]+\.webp$/.test(img.file))throw Error('Invalid campaign image')
   await mkdir(path.join(out,'records',c.slug),{recursive:true})
   await copyFile(new URL(img.file,assets),path.join(out,'records',c.slug,img.file))
   const url='./'+c.slug+'/'+img.file
   if(!images.has(s))images.set(s,new Map())
   const slots=images.get(s)
   slots.set(img.after,(slots.get(img.after)||'')+'<figure><a href="'+url+'" target="_blank" rel="noopener" title="開啟大圖"><img loading="lazy" decoding="async" width="'+Number(img.width)+'" height="'+Number(img.height)+'" src="'+url+'" alt="'+esc(img.alt)+'"></a></figure>')
  }
  const picture=(s,i)=>images.get(s)?.get(i)||''
  const body=c.chapters.map((ch,i)=>'<section id="ch'+num(i)+'"><small>第 '+num(i)+' 章</small><h2>'+esc(ch.title)+'</h2>'+ch.sections.map(s=>'<h3>'+esc(s.title)+'</h3>'+picture(s,-1)+s.lines.map((l,i)=>'<p'+(/^[^：]{1,15}：「|^「/.test(l)?' class="line"':'')+'>' +esc(l)+'</p>'+picture(s,i)).join('')).join('')+'<a href="#contents">回目錄 ↑</a></section>').join('')
  await writeFile(path.join(out,url),`<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(c.heading)}｜戰役紀錄・ZUZU TRPG-holic</title><style>${css}</style><header><nav><a href="../#top"><b>ZUZU <em>／</em> TRPG-holic</b></a><a href="#contents">目錄</a><a href="${back}">返回跑過的團</a></nav><div id="progress"></div></header><main><small>戰役紀錄　${String(index+1).padStart(3,'0')}　／　${esc(c.game)}</small><h1>${esc(c.heading)}</h1><div class="bar">${characters}</div><aside>含完整劇情與結局，請留意劇透。</aside><details id="contents"><summary>章節目錄　·　${c.chapters.length} 章</summary>${toc}</details>${body}<footer><a href="${back}">← 返回跑過的團</a><a href="#">回頂端 ↑</a></footer></main><script>
const toc=document.querySelector('details')
function show(){if(location.hash==='#contents')toc.open=true}
document.querySelectorAll('a[href="#contents"]').forEach(a=>a.onclick=()=>toc.open=true)
function progress(){document.querySelector('#progress').style.width=Math.min(100,100*scrollY/Math.max(1,document.documentElement.scrollHeight-innerHeight))+'%'}
addEventListener('hashchange',show);show();addEventListener('scroll',progress);progress()
</script></html>`)
 }
 return {profile:page=>page.replace(/<li><a href="\.\.\/#record=([^"]+)">[\s\S]*?<\/a>/g,(m,k)=>paths.has(k)?m+'<a style="color:#11795b;font-size:14px;padding:6px 0" href="../'+paths.get(k)+'">閱讀戰役紀錄 ↗</a>':m),
 client:';('+install.toString()+')('+JSON.stringify(rows)+');'}
}
function install(campaigns){
 function decorateCampaigns(){
  if(!document.querySelector('#played .player-card[aria-expanded="true"]'))return
  const panel=document.querySelector('[role="dialog"]')
  if(!panel)return
  const system=panel.querySelector('h2')?.textContent
  for(const row of panel.querySelectorAll('.game-row')){
   const title=row.querySelector('h3')?.textContent
   const campaign=campaigns.find(c=>c.title===title&&c.system===system)
   if(!campaign)continue
   const host=row.closest('summary')||row
   const next=host.nextElementSibling
   const anchor=next?.classList.contains('character-links')?next:host
   if(anchor.nextElementSibling?.classList.contains('campaign-link'))continue
   const a=document.createElement('a')
   a.className='campaign-link'
   a.style.cssText='display:block;flex:1 0 100%;font-size:14px;font-weight:600;color:#11795b;padding:6px 0 10px;text-align:right'
   a.textContent='閱讀戰役紀錄 ↗'
   a.href='./'+campaign.url
   anchor.after(a)
  }
 }
 new MutationObserver(decorateCampaigns).observe(document.body,{childList:true,subtree:true})
 decorateCampaigns()
}
