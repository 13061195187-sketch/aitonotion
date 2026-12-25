var W=Object.defineProperty;var X=(y,k,x)=>k in y?W(y,k,{enumerable:!0,configurable:!0,writable:!0,value:x}):y[k]=x;var m=(y,k,x)=>X(y,typeof k!="symbol"?k+"":k,x);(function(){"use strict";const y=new Set(["SCRIPT","STYLE","NOSCRIPT","SVG","BUTTON","INPUT","TEXTAREA"]);function k(o){if(y.has(o.tagName)||o.hasAttribute("data-atn-ui")||o.getAttribute("aria-hidden")==="true"&&!o.querySelector("code, pre"))return!0;const t=typeof o.className=="string"?o.className:"";return!!(t.includes("sr-only")||t.includes("copy-button")||t.includes("table-footer")||t.includes("export-sheets")||t.includes("code-block-decoration"))}function x(o){return o.includes("`")?`\`\` ${o} \`\``:`\`${o}\``}function E(o,t=!1){if(o.nodeType===Node.TEXT_NODE)return(o.textContent||"").replace(/\u00a0/g," ");if(o.nodeType!==Node.ELEMENT_NODE)return"";const s=o;if(k(s))return"";const e=s.tagName.toUpperCase();if(t&&(e==="UL"||e==="OL"))return"";if(e==="BR")return`
`;if(e==="CODE"){const n=s.textContent||"";return n.trim()?x(n):""}const r=Array.from(s.childNodes).map(n=>E(n,t)).join("");if(e==="STRONG"||e==="B"){const n=r.trim();return n?`**${n}**`:""}if(e==="EM"||e==="I"){const n=r.trim();return n?`*${n}*`:""}if(e==="DEL"||e==="S"||e==="STRIKE"){const n=r.trim();return n?`~~${n}~~`:""}if(e==="A"){const n=s.getAttribute("href")||"",a=r.trim()||n;return!n||n.startsWith("javascript:")?a:`[${a}](${n})`}if(e==="P"||e==="DIV"){const n=r.trim();return n?`${n}
`:""}return r}function N(o){var a;const t=o.querySelector("code")||o.querySelector("pre")||o;let s="";const r=`${t.className||""} ${o.className||""}`.match(/language-([a-zA-Z0-9_+-]+)/);if(r&&(s=r[1].toLowerCase()),!s){const i=o.querySelector(".code-block-decoration span")||o.querySelector('[class*="header"] span')||o.querySelector("div > span"),l=((a=i==null?void 0:i.textContent)==null?void 0:a.trim().toLowerCase())||"";l&&/^[a-z0-9#+-]{1,20}$/.test(l)&&l!=="copy"&&(s=l)}const n=(t.textContent||"").replace(/\r\n/g,`
`).replace(/\n$/,"");return`\`\`\`${s}
${n}
\`\`\``}function _(o){const t=o.tagName==="TABLE"?o:o.querySelector("table");if(!t)return"";const s=[],e=Array.from(t.querySelectorAll("tr"));for(const d of e){const p=Array.from(d.querySelectorAll("th, td")).map(b=>E(b).replace(/\s*\n\s*/g," ").replace(/\|/g,"\\|").trim());p.length>0&&s.push(p)}if(s.length===0)return"";const r=Math.max(...s.map(d=>d.length)),n=d=>{const p=[...d];for(;p.length<r;)p.push("");return`| ${p.join(" | ")} |`},a=n(s[0]),i=`| ${Array(r).fill("---").join(" | ")} |`,l=s.slice(1).map(n);return[a,i,...l].join(`
`)}function $(o){const t=o.tagName.toUpperCase();return/^H[1-6]$/.test(t)?{kind:"heading",headingLevel:Number(t[1])}:t==="LI"?{kind:"list-item"}:t==="PRE"||t==="CODE-BLOCK"||o.matches('[class*="code-block"]')?{kind:"code"}:t==="BLOCKQUOTE"?{kind:"blockquote"}:t==="TABLE"||t==="TABLE-BLOCK"||o.querySelector(":scope > table")?{kind:"table"}:{kind:"paragraph"}}function O(o){const{kind:t,headingLevel:s}=$(o);if(t==="code")return{markdown:N(o),kind:t};if(t==="table")return{markdown:_(o),kind:t};if(t==="heading"){const r=s||2,n=E(o).replace(/\s+/g," ").trim();return{markdown:`${"#".repeat(Math.min(r,6))} ${n}`,kind:t,headingLevel:r}}if(t==="blockquote")return{markdown:E(o).trim().split(`
`).map(n=>n.trim()).filter(Boolean).map(n=>`> ${n}`).join(`
`),kind:t};if(t==="list-item"){const r=E(o,!0).split(`
`).map(b=>b.trim()).filter(Boolean).join(" "),n=o.parentElement,a=(n==null?void 0:n.tagName.toUpperCase())==="OL";let i="- ";if(a&&n){const w=Array.from(n.children).filter(c=>c.tagName==="LI").indexOf(o);i=`${Number(n.getAttribute("start")||"1")+Math.max(0,w)}. `}let l=0,d=o.parentElement;for(;d;)d.tagName==="LI"&&(l+=1),d=d.parentElement;const p="  ".repeat(Math.min(l,3));return{markdown:r?`${p}${i}${r}`:"",kind:t}}return{markdown:E(o).replace(/[ \t]+\n/g,`
`).replace(/\n{3,}/g,`

`).trim(),kind:"paragraph"}}function q(o){let t=5381;for(let s=0;s<o.length;s+=1)t=(t<<5)+t+o.charCodeAt(s)>>>0;return t.toString(36)}function v(o=window.location.href){try{const s=new URL(o).hostname.toLowerCase();if(s.includes("chatgpt.com")||s.includes("chat.openai.com"))return"chatgpt";if(s.includes("gemini.google.com"))return"gemini"}catch{}return"unknown"}function P(o,t){try{const s=new URL(o),e=s.pathname.split("/").filter(Boolean);if(t==="chatgpt"){const r=e.indexOf("c");if(r!==-1&&e[r+1])return`chatgpt:${e[r+1]}`}if(t==="gemini"){const r=e.indexOf("app");if(r!==-1&&e[r+1])return`gemini:${e[r+1]}`;const n=e.indexOf("gem");if(n!==-1&&e[n+2])return`gemini:${e[n+2]}`}return`${t}:${s.pathname||"home"}`}catch{return`${t}:default`}}function M(o,t){var n,a,i,l,d;if(t==="gemini"){const p=((a=(n=o.querySelector(".conversation-title"))==null?void 0:n.textContent)==null?void 0:a.trim())||((l=(i=o.querySelector('[data-test-id="conversation-title"]'))==null?void 0:i.textContent)==null?void 0:l.trim());if(p)return p}if(t==="chatgpt"){const p=(o.title||"").replace(/\s*[|\-–]\s*ChatGPT\s*$/i,"").replace(/^ChatGPT\s*[|\-–]\s*/i,"").trim();if(p&&p.toLowerCase()!=="chatgpt")return p}const s=(o.title||"").replace(/\s*[|\-–]\s*(ChatGPT|Google Gemini|Gemini)\s*$/i,"").trim();if(s&&!/^(chatgpt|gemini|google gemini)$/i.test(s))return s;const e=o.querySelector('[data-message-author-role="user"]')||o.querySelector("user-query .query-text")||o.querySelector("user-query"),r=((d=e==null?void 0:e.textContent)==null?void 0:d.trim().replace(/\s+/g," "))||"";return r?r.length>36?`${r.slice(0,36)}…`:r:t==="chatgpt"?"ChatGPT 脑暴笔记":t==="gemini"?"Gemini 脑暴笔记":"AI 对话摘录"}function A(o=document,t=window.location.href,s){const e=s??v(t);return{platform:e,conversationId:P(t,e),title:M(o,e),url:t}}function C(o){const t=[],s=Array.from(o.querySelectorAll("[data-message-author-role]"));for(const e of s){const r=e.getAttribute("data-message-author-role");if(r!=="user"&&r!=="assistant")continue;const n=e.closest("article")||e;let a=e;r==="assistant"?a=e.querySelector(".markdown")||e.querySelector(".prose")||e:a=e.querySelector(".whitespace-pre-wrap")||e,t.push({role:r,turnElement:n,contentRoot:a})}return t}function L(o){const t=[],s=Array.from(o.querySelectorAll("user-query, model-response, [data-atn-turn-role]"));for(const e of s){const r=e.tagName.toLowerCase(),n=e.getAttribute("data-atn-turn-role");if(r==="user-query"||n==="user"){const a=e.querySelector(".query-text")||e.querySelector("query-text")||e;t.push({role:"user",turnElement:e,contentRoot:a})}else if(r==="model-response"||n==="assistant"){const a=e.querySelector(".markdown-main-panel")||e.querySelector(".markdown")||e.querySelector("message-content")||e;t.push({role:"assistant",turnElement:e,contentRoot:a})}}return t}function G(o){var n,a;const s=Array.from(o.querySelectorAll("h1, h2, h3, h4, h5, h6, p, li, pre, code-block, blockquote, table-block, table")),e=[],r=new Set;for(const i of s){if(i.hasAttribute("data-atn-ui"))continue;const l=i.tagName.toUpperCase();if(!(l==="PRE"&&i.closest("code-block"))&&!(l==="TABLE"&&i.closest("table-block"))){if(l==="P"){const d=(n=i.parentElement)==null?void 0:n.closest("li, blockquote, td, th, pre, code-block");if(d&&o.contains(d))continue}if(l!=="TABLE"&&l!=="TABLE-BLOCK"&&l!=="PRE"&&l!=="CODE-BLOCK"){const d=(a=i.parentElement)==null?void 0:a.closest("pre, code-block, table, table-block");if(d&&o.contains(d))continue}r.has(i)||(r.add(i),e.push(i))}}return e.length===0&&(o.textContent||"").trim()&&e.push(o),e}function D(o){const t=Array.from(o.querySelectorAll("p, .query-text-line")).filter(s=>(s.textContent||"").trim().length>0);return t.length>0?t:(o.textContent||"").trim().length>0?[o]:[]}function H(o,t,s){let e=[];t==="chatgpt"?e=C(o):t==="gemini"?e=L(o):(e=C(o),e.length===0&&(e=L(o)));const r=[];let n=0;return e.forEach((a,i)=>{(a.role==="assistant"?G(a.contentRoot):D(a.contentRoot)).forEach((d,p)=>{const{markdown:b,kind:w,headingLevel:S}=O(d);if(!b.trim())return;const c=q(`${a.role}|${w}|${b.slice(0,120)}`),g=`${s}::t${i}::b${p}::${c}`;r.push({blockId:g,element:d,turnElement:a.turnElement,turnIndex:i,role:a.role,kind:w,headingLevel:S,markdown:b,order:n++})})}),r}function I(o,t){return{id:o.blockId,blockId:o.blockId,conversationId:t.conversationId,conversationTitle:t.title,conversationUrl:t.url,platform:t.platform,role:o.role,kind:o.kind,headingLevel:o.headingLevel,markdown:o.markdown,annotation:"",order:o.order,createdAt:Date.now()}}const B="atn-host-inline-style",U=`
[data-atn-selected="true"] {
  background-color: rgba(217, 119, 6, 0.085) !important;
  box-shadow: inset 3px 0 0 0 rgba(217, 119, 6, 0.78) !important;
  border-radius: 6px !important;
  padding-left: 8px !important;
  transition: background-color 160ms ease, box-shadow 160ms ease !important;
}
[data-atn-selected="true"] li:not([data-atn-selected="true"]) {
  background-color: transparent !important;
  box-shadow: none !important;
  opacity: 0.76;
}
[data-atn-pulse="true"] {
  animation: atnPulseHighlight 1.6s ease-out !important;
  border-radius: 6px !important;
}
@keyframes atnPulseHighlight {
  0% { background-color: rgba(217, 119, 6, 0.32); box-shadow: 0 0 0 4px rgba(217, 119, 6, 0.22); }
  100% { background-color: rgba(217, 119, 6, 0.085); box-shadow: 0 0 0 0 rgba(217, 119, 6, 0); }
}
`,R=`
:host {
  all: initial;
}
.atn-layer {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 2147483640;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
}
.atn-check-btn {
  position: fixed;
  width: 20px;
  height: 20px;
  border-radius: 6px;
  border: 1.5px solid rgba(120, 113, 108, 0.45);
  background: rgba(255, 255, 255, 0.92);
  color: transparent;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  pointer-events: auto;
  padding: 0;
  margin: 0;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06);
  transition: transform 120ms ease, border-color 140ms ease, background-color 140ms ease, opacity 140ms ease, box-shadow 140ms ease;
  opacity: 0.62;
  backdrop-filter: blur(4px);
}
.atn-check-btn:hover {
  opacity: 1;
  border-color: #d97706;
  transform: scale(1.08);
  box-shadow: 0 2px 6px rgba(217, 119, 6, 0.22);
}
.atn-check-btn.is-checked {
  opacity: 1;
  background: #d97706;
  border-color: #b45309;
  color: #ffffff;
  box-shadow: 0 2px 6px rgba(217, 119, 6, 0.28);
}
.atn-check-btn.is-user {
  border-color: rgba(15, 118, 110, 0.45);
}
.atn-check-btn.is-user:hover {
  border-color: #0f766e;
  box-shadow: 0 2px 6px rgba(15, 118, 110, 0.22);
}
.atn-check-btn.is-user.is-checked {
  background: #0f766e;
  border-color: #115e59;
  box-shadow: 0 2px 6px rgba(15, 118, 110, 0.28);
}
.atn-check-btn svg {
  width: 12px;
  height: 12px;
  stroke: currentColor;
  stroke-width: 2.8;
  fill: none;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.atn-turn-pill {
  position: fixed;
  pointer-events: auto;
  height: 22px;
  padding: 0 8px;
  border-radius: 999px;
  border: 1px solid rgba(120, 113, 108, 0.26);
  background: rgba(250, 249, 246, 0.94);
  color: #57534e;
  font-size: 11px;
  font-weight: 500;
  line-height: 1;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  opacity: 0.72;
  transition: opacity 140ms ease, border-color 140ms ease, color 140ms ease, background 140ms ease;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
  backdrop-filter: blur(6px);
}
.atn-turn-pill:hover {
  opacity: 1;
  border-color: #d97706;
  color: #b45309;
  background: #fffbeb;
}
.atn-turn-pill.is-all-selected {
  opacity: 1;
  background: #fef3c7;
  border-color: #d97706;
  color: #92400e;
}
.atn-launcher {
  position: fixed;
  right: 18px;
  bottom: 92px;
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 38px;
  padding: 0 14px;
  border-radius: 999px;
  border: 1px solid rgba(28, 25, 23, 0.14);
  background: #1c1917;
  color: #faf9f6;
  font-size: 12.5px;
  font-weight: 600;
  letter-spacing: 0.01em;
  cursor: pointer;
  box-shadow: 0 8px 24px rgba(28, 25, 23, 0.22);
  transition: transform 150ms ease, box-shadow 150ms ease, background 150ms ease;
}
.atn-launcher:hover {
  transform: translateY(-1px);
  background: #292524;
  box-shadow: 0 12px 28px rgba(28, 25, 23, 0.28);
}
.atn-launcher-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #f59e0b;
}
.atn-launcher-badge {
  background: #d97706;
  color: #ffffff;
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 999px;
  font-weight: 700;
}
`;class K{constructor(t,s=null){m(this,"hostEl",null);m(this,"shadow",null);m(this,"layerEl",null);m(this,"checkButtons",new Map);m(this,"turnPills",new Map);m(this,"launcherBtn",null);m(this,"active",!1);m(this,"showLauncher",!0);m(this,"blocks",[]);m(this,"selectedIds",new Set);m(this,"callbacks");m(this,"rafId",null);m(this,"viewportContainer",null);this.callbacks=t,this.viewportContainer=s,this.ensureHostStyle(),this.ensureShadowLayer()}ensureHostStyle(){if(document.getElementById(B))return;const t=document.createElement("style");t.id=B,t.textContent=U,document.head.appendChild(t)}ensureShadowLayer(){if(this.hostEl)return;const t=document.createElement("div");t.id="aitonotion-overlay-host",t.setAttribute("data-atn-ui","true");const s=t.attachShadow({mode:"open"}),e=document.createElement("style");e.textContent=R,s.appendChild(e);const r=document.createElement("div");r.className="atn-layer",s.appendChild(r),document.body.appendChild(t),this.hostEl=t,this.shadow=s,this.layerEl=r}setActive(t){this.active=t,t||this.clearHighlights(),this.render()}setShowLauncher(t){this.showLauncher=t,this.renderLauncher()}setBlocks(t){this.blocks=t,this.syncHighlights(),this.render()}setSelectedIds(t){this.selectedIds=new Set(t),this.syncHighlights(),this.render()}scheduleReposition(){this.active&&this.rafId===null&&(this.rafId=window.requestAnimationFrame(()=>{this.rafId=null,this.repositionOnly()}))}scrollToBlock(t){const s=this.blocks.find(e=>e.blockId===t);return s?(s.element.scrollIntoView({behavior:"smooth",block:"center"}),s.element.removeAttribute("data-atn-pulse"),s.element.offsetWidth,s.element.setAttribute("data-atn-pulse","true"),window.setTimeout(()=>{s.element.removeAttribute("data-atn-pulse")},1700),!0):!1}clearHighlights(){document.querySelectorAll('[data-atn-selected="true"]').forEach(t=>{t.removeAttribute("data-atn-selected")})}syncHighlights(){if(!this.active){this.clearHighlights();return}const t=new Set;for(const s of this.blocks)this.selectedIds.has(s.blockId)?(s.element.setAttribute("data-atn-selected","true"),t.add(s.element)):s.element.removeAttribute("data-atn-selected");document.querySelectorAll('[data-atn-selected="true"]').forEach(s=>{t.has(s)||s.removeAttribute("data-atn-selected")})}getViewportBounds(){if(this.viewportContainer){const t=this.viewportContainer.getBoundingClientRect();return{top:t.top,bottom:t.bottom,left:t.left,right:t.right}}return{top:48,bottom:window.innerHeight-64,left:0,right:window.innerWidth}}renderLauncher(){if(!this.layerEl)return;if(this.active||!this.showLauncher){this.launcherBtn&&(this.launcherBtn.remove(),this.launcherBtn=null);return}if(!this.launcherBtn){const s=document.createElement("button");s.type="button",s.className="atn-launcher",s.title="打开 AI to Notion 侧边摘录面板",s.addEventListener("click",()=>this.callbacks.onOpenSidePanel()),this.layerEl.appendChild(s),this.launcherBtn=s}const t=this.selectedIds.size;this.launcherBtn.innerHTML=`
      <span class="atn-launcher-dot"></span>
      <span>AI 摘录</span>
      ${t>0?`<span class="atn-launcher-badge">${t}</span>`:""}
    `}render(){if(!this.layerEl)return;if(this.renderLauncher(),!this.active){for(const e of this.checkButtons.values())e.remove();this.checkButtons.clear();for(const e of this.turnPills.values())e.remove();this.turnPills.clear();return}const t=new Set(this.blocks.map(e=>e.blockId));for(const[e,r]of this.checkButtons.entries())t.has(e)||(r.remove(),this.checkButtons.delete(e));for(const e of this.blocks){let r=this.checkButtons.get(e.blockId);r||(r=document.createElement("button"),r.type="button",r.className="atn-check-btn",r.innerHTML='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.2 8.4L6.5 11.6L12.8 4.6"/></svg>',this.layerEl.appendChild(r),this.checkButtons.set(e.blockId,r));const n=this.selectedIds.has(e.blockId);r.classList.toggle("is-checked",n),r.classList.toggle("is-user",e.role==="user"),r.title=n?"点击取消摘录此段":"勾选保留此段到右侧面板",r.setAttribute("aria-pressed",String(n)),r.onclick=a=>{a.preventDefault(),a.stopPropagation();const i=this.selectedIds.has(e.blockId);this.callbacks.onToggleBlock(e,!i)}}const s=new Map;for(const e of this.blocks)if(e.role==="assistant"){const r=s.get(e.turnIndex)||[];r.push(e),s.set(e.turnIndex,r)}for(const[e,r]of this.turnPills.entries()){const n=s.get(e);(!n||n.length<2)&&(r.remove(),this.turnPills.delete(e))}for(const[e,r]of s.entries()){if(r.length<2)continue;let n=this.turnPills.get(e);n||(n=document.createElement("button"),n.type="button",n.className="atn-turn-pill",this.layerEl.appendChild(n),this.turnPills.set(e,n));const a=r.filter(l=>this.selectedIds.has(l.blockId)).length,i=a===r.length;n.classList.toggle("is-all-selected",i),n.textContent=i?`已全选 (${r.length})`:a>0?`已选 ${a}/${r.length} · 全选`:`全选此条 (${r.length})`,n.onclick=l=>{l.preventDefault(),l.stopPropagation(),this.callbacks.onToggleTurn(r,!i)}}this.repositionOnly()}repositionOnly(){const t=this.getViewportBounds();for(const e of this.blocks){const r=this.checkButtons.get(e.blockId);if(!r)continue;const n=e.element.getBoundingClientRect();if(!(n.width>0&&n.height>0&&n.bottom>t.top&&n.top<t.bottom&&n.left>=t.left-40&&n.left<=t.right)){r.style.display="none";continue}const i=Math.max(t.top+2,Math.min(n.top+3,t.bottom-22)),l=e.kind==="list-item"?46:e.role==="user"?38:32,d=Math.max(t.left+6,n.left-l);r.style.display="inline-flex",r.style.top=`${Math.round(i)}px`,r.style.left=`${Math.round(d)}px`}const s=new Set;for(const e of this.blocks){if(e.role!=="assistant"||s.has(e.turnIndex))continue;s.add(e.turnIndex);const r=this.turnPills.get(e.turnIndex);if(!r)continue;const n=e.element.getBoundingClientRect();if(!(n.width>0&&n.top-28>t.top&&n.top<t.bottom)){r.style.display="none";continue}r.style.display="inline-flex",r.style.top=`${Math.round(n.top-26)}px`,r.style.left=`${Math.max(t.left+8,Math.round(n.left))}px`}}destroy(){var t;this.rafId!==null&&(window.cancelAnimationFrame(this.rafId),this.rafId=null),this.clearHighlights(),(t=this.hostEl)==null||t.remove(),this.hostEl=null,this.shadow=null,this.layerEl=null,this.checkButtons.clear(),this.turnPills.clear()}}const T={notion:{token:"",targetId:"",targetType:"page",targetTitle:"",includeSourceToggle:!0,defaultTags:"AI脑暴,灵感摘录"},ai:{provider:"gemini",apiKey:"",baseUrl:"https://generativelanguage.googleapis.com/v1beta",model:"gemini-2.5-flash",customPrompt:""},ui:{showFloatingButton:!0,theme:"system"}},z={SETTINGS:"atn_settings_v1"};function j(){var o;return typeof chrome<"u"&&!!((o=chrome.storage)!=null&&o.local)}async function F(o,t){if(j())return(await chrome.storage.local.get(o))[o]??t;try{const s=window.localStorage.getItem(o);return s?JSON.parse(s):t}catch{return t}}async function V(){const o=await F(z.SETTINGS,{});return{notion:{...T.notion,...o.notion||{}},ai:{...T.ai,...o.ai||{}},ui:{...T.ui,...o.ui||{}}}}function Y(){var w,S;if(window.__ATN_INITIALIZED__)return;window.__ATN_INITIALIZED__=!0;const o=v(window.location.href);if(o==="unknown")return;let t=!1,s=window.location.href,e=A(document,s,o),r=[];const n=new Set,a=c=>{try{chrome.runtime.sendMessage(c).catch(()=>{})}catch{}},i=new K({onToggleBlock:(c,g)=>{g?n.add(c.blockId):n.delete(c.blockId),i.setSelectedIds(n),a({type:"ATN_BLOCK_TOGGLED",selected:g,excerpt:I(c,e)})},onToggleTurn:(c,g)=>{const f=[];for(const u of c){const h=n.has(u.blockId);g&&!h?(n.add(u.blockId),f.push(u)):!g&&h&&(n.delete(u.blockId),f.push(u))}i.setSelectedIds(n),f.length>0&&a({type:"ATN_BATCH_TOGGLED",selected:g,excerpts:f.map(u=>I(u,e))})},onOpenSidePanel:()=>{try{chrome.runtime.sendMessage({type:"ATN_OPEN_SIDEPANEL"}).catch(()=>{})}catch{}}});V().then(c=>{i.setShowLauncher(c.ui.showFloatingButton)}),(S=(w=chrome.storage)==null?void 0:w.onChanged)==null||S.addListener(c=>{var g,f;(f=(g=c.atn_settings_v1)==null?void 0:g.newValue)!=null&&f.ui&&i.setShowLauncher(!!c.atn_settings_v1.newValue.ui.showFloatingButton)});const l=(c=!1)=>{const g=window.location.href!==s;g&&(s=window.location.href);const f=A(document,window.location.href,o),u=g||f.conversationId!==e.conversationId||f.title!==e.title;e=f,r=H(document,o,e.conversationId),i.setBlocks(r),(c||u)&&a({type:"ATN_CONTEXT_UPDATE",context:e,selectedBlockIds:Array.from(n)})};let d=null;new MutationObserver(()=>{d===null&&(d=window.setTimeout(()=>{d=null,l(!1)},260))}).observe(document.body,{childList:!0,subtree:!0}),window.setInterval(()=>{window.location.href!==s&&l(!0)},1e3);const b=()=>i.scheduleReposition();window.addEventListener("scroll",b,{passive:!0}),document.addEventListener("scroll",b,{passive:!0,capture:!0}),window.addEventListener("resize",b,{passive:!0}),chrome.runtime.onMessage.addListener((c,g,f)=>{if(!(!c||typeof c!="object")){if(c.type==="ATN_SET_ACTIVE"){t=c.active,Array.isArray(c.selectedBlockIds)&&(n.clear(),c.selectedBlockIds.forEach(u=>n.add(u))),i.setSelectedIds(n),i.setActive(t),l(!0),f({ok:!0,context:e});return}if(c.type==="ATN_SYNC_SELECTED"){n.clear(),c.selectedBlockIds.forEach(u=>n.add(u)),i.setSelectedIds(n),f({ok:!0});return}if(c.type==="ATN_SCROLL_TO_BLOCK"){const u=i.scrollToBlock(c.blockId);f({ok:u});return}if(c.type==="ATN_SELECT_ALL_AI"){const u=[];for(const h of r)h.role==="assistant"&&!n.has(h.blockId)&&(n.add(h.blockId),u.push(h));i.setSelectedIds(n),u.length>0&&a({type:"ATN_BATCH_TOGGLED",selected:!0,excerpts:u.map(h=>I(h,e))}),f({ok:!0,count:u.length});return}if(c.type==="ATN_SELECT_HEADINGS_AND_KEYPOINTS"){const u=[];for(const h of r)h.role==="assistant"&&(h.kind==="heading"||h.kind==="list-item"||h.kind==="blockquote"||h.markdown.includes("**"))&&!n.has(h.blockId)&&(n.add(h.blockId),u.push(h));i.setSelectedIds(n),u.length>0&&a({type:"ATN_BATCH_TOGGLED",selected:!0,excerpts:u.map(h=>I(h,e))}),f({ok:!0,count:u.length});return}if(c.type==="ATN_CLEAR_SELECTIONS"){n.clear(),i.setSelectedIds(n),f({ok:!0});return}if(c.type==="ATN_REQUEST_CONTEXT"){l(!1),f({ok:!0,context:e,blockCount:r.length});return}}}),l(!1)}Y()})();
