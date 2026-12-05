import { useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent, PointerEvent } from "react";
import { MenuRenderer } from "../src/layouts/MenuRenderer";
import type { LayoutDocument, LayoutNode, LayoutNodeType, LayoutStyle } from "../src/layouts/types";
import type { Game } from "../src/types";
import starter from "../src/layouts/scoreboardCards.layout.json";

const clone = <T,>(value:T):T => JSON.parse(JSON.stringify(value));
const starterDoc = starter as unknown as LayoutDocument;
const sampleGames: Game[] = [
 {id:"sample-1", sport:"football", status:"live", statusText:"3RD · 08:42", period:"3rd", clock:"08:42", conference:"SEC", home:{name:"Tennessee",abbreviation:"TENN",score:24,winner:true},away:{name:"Alabama",abbreviation:"BAMA",score:17}},
 {id:"sample-2", sport:"football", status:"final", statusText:"FINAL", conference:"Big Ten", home:{name:"Ohio State",abbreviation:"OSU",score:31,winner:true},away:{name:"Michigan",abbreviation:"MICH",score:20}},
 {id:"sample-3", sport:"football", status:"upcoming", statusText:"7:30 PM", startTime:"7:30 PM", conference:"ACC", home:{name:"Clemson",abbreviation:"CLEM",score:null},away:{name:"Miami",abbreviation:"MIA",score:null}}
] as unknown as Game[];
const initialData = { games: sampleGames, sports:[{id:"football",label:"Football"},{id:"mens-basketball",label:"M. Basketball"},{id:"womens-basketball",label:"W. Basketball"},{id:"baseball",label:"Baseball"}], selectedSport:"football", favoriteTeams:["Tennessee"] };
const nodeTypes: LayoutNodeType[] = ["container","stack","grid","text","button","image","navigation","tabs","scoreboard-list","game-card","team-score","team-logo","team-name","team-points","game-status","game-context","favorite-button","conference-label","demo-note"];
const makeNode = (type:LayoutNodeType):LayoutNode => ({id:`${type}-${Math.random().toString(36).slice(2,8)}`,type,name:type.split("-").map(s=>s[0].toUpperCase()+s.slice(1)).join(" "),style:{padding:type==="text"?4:12,gap:8},...(type==="text"?{text:"New text"}:{}),...(type==="container"||type==="stack"||type==="grid"?{children:[]}:{}),...(type==="scoreboard-list"?{binding:"games"}:{}),...(type==="game-card"||type==="team-score"?{binding:"games.0"}:{}),...(["team-logo","team-name","team-points"].includes(type)?{props:{side:"away"}}:{})});
function findNode(root:LayoutNode,id:string):LayoutNode|undefined { if(root.id===id)return root; for(const child of root.children??[]){const found=findNode(child,id);if(found)return found;} return undefined; }
function updateNode(root:LayoutNode,id:string,fn:(node:LayoutNode)=>LayoutNode):LayoutNode { if(root.id===id)return fn(root); return {...root,children:root.children?.map(child=>updateNode(child,id,fn))}; }
function removeNode(root:LayoutNode,id:string):LayoutNode { return {...root,children:root.children?.filter(child=>child.id!==id).map(child=>removeNode(child,id))}; }
function flatten(root:LayoutNode,depth=0):{node:LayoutNode;depth:number}[]{return [{node:root,depth},...(root.children??[]).flatMap(child=>flatten(child,depth+1))];}
function Studio(){
 const [doc,setDoc]=useState<LayoutDocument>(()=>clone(starterDoc));
 const [selected,setSelected]=useState(starterDoc.root.children?.[0]?.id ?? starterDoc.root.id);
 const [theme,setTheme]=useState<"light"|"dark">("dark");
 const [history,setHistory]=useState<LayoutDocument[]>([]);
 const [future,setFuture]=useState<LayoutDocument[]>([]);
 const [device,setDevice]=useState<"phone"|"tablet"|"desktop">("phone");
 const [notice,setNotice]=useState("Ready");
 const [snapEnabled,setSnapEnabled]=useState(true);
 const [snapSize,setSnapSize]=useState(8);
 const importRef=useRef<HTMLInputElement>(null);
 const frameRef=useRef<HTMLDivElement>(null);
 const gesture=useRef<{kind:"drag"|"resize";id:string;startX:number;startY:number;offsetX:number;offsetY:number;width:number;height:number}|null>(null);
 const [selectionRect,setSelectionRect]=useState<{left:number;top:number;width:number;height:number}|null>(null);
 const [gesturePreview,setGesturePreview]=useState<{id:string;offsetX:number;offsetY:number;width?:number;height?:number}|null>(null);
 const selectedNode=findNode(doc.root,selected)??doc.root;
 useEffect(()=>{const frame=frameRef.current;if(!frame)return;const el=frame.querySelector<HTMLElement>('[data-layout-id="'+CSS.escape(selected)+'"]');if(!el){setSelectionRect(null);return;}const a=frame.getBoundingClientRect(),b=el.getBoundingClientRect();setSelectionRect({left:b.left-a.left,top:b.top-a.top,width:b.width,height:b.height});},[selected,doc,device]);
 const layers=useMemo(()=>flatten(doc.root),[doc.root]);
 const width=device==="phone"?doc.canvas.width:device==="tablet"?768:1100;
 const commit=(next:LayoutDocument)=>{setHistory(h=>[...h.slice(-39),clone(doc)]);setFuture([]);setDoc(next);setNotice("Unsaved changes");};
 const change=(patch:Partial<LayoutNode>)=>commit({...doc,root:updateNode(doc.root,selected,n=>({...n,...patch}))});
 const changeStyle=(key:string,value:unknown)=>commit({...doc,root:updateNode(doc.root,selected,n=>({...n,style:{...n.style,[key]:value}}))});
 const snap=(value:number)=>snapEnabled?Math.round(value/snapSize)*snapSize:value;
 const finishGesture=()=>{const g=gesture.current;if(!g)return;const p=gesturePreview;if(p&&p.id===g.id)commit({...doc,root:updateNode(doc.root,g.id,n=>({...n,style:{...n.style,offsetX:snap(p.offsetX),offsetY:snap(p.offsetY),...(g.kind==="resize"?{width:snap(p.width??g.width),height:snap(p.height??g.height)}:{})}}))});gesture.current=null;setGesturePreview(null);};
 const onFramePointerDown=(event:PointerEvent<HTMLDivElement>)=>{const target=event.target as HTMLElement;const handle=target.closest<HTMLElement>("[data-resize-handle]");const el=handle?frameRef.current?.querySelector<HTMLElement>('[data-layout-id="'+CSS.escape(selected)+'"]'):target.closest<HTMLElement>("[data-layout-id]");if(!el)return;const id=handle?selected:el.dataset.layoutId;if(!id)return;if(!handle){setSelected(id);if(event.button!==2)return;}else if(event.button!==0)return;const n=findNode(doc.root,id);if(!n||n.locked)return;const b=el.getBoundingClientRect();gesture.current={kind:handle?"resize":"drag",id,startX:event.clientX,startY:event.clientY,offsetX:Number(n.style?.offsetX??0),offsetY:Number(n.style?.offsetY??0),width:b.width,height:b.height};event.currentTarget.setPointerCapture(event.pointerId);event.preventDefault();};
 const onFrameContextMenu=(event:React.MouseEvent<HTMLDivElement>)=>event.preventDefault();
 const onFramePointerMove=(event:PointerEvent<HTMLDivElement>)=>{const g=gesture.current;if(!g)return;const dx=event.clientX-g.startX,dy=event.clientY-g.startY;setGesturePreview({id:g.id,offsetX:snap(g.offsetX+(g.kind==="drag"?dx:0)),offsetY:snap(g.offsetY+(g.kind==="drag"?dy:0)),...(g.kind==="resize"?{width:Math.max(24,snap(g.width+dx)),height:Math.max(24,snap(g.height+dy))}:{})});};
 const changeThemeToken=(key:string,value:string)=>commit({...doc,themes:{...doc.themes,[theme]:{...doc.themes[theme],tokens:{...doc.themes[theme].tokens,[key]:value}}}});
 const add=(type:LayoutNodeType)=>{const node=makeNode(type);const next=updateNode(doc.root,selected,n=>({...n,children:[...(n.children??[]),node]}));commit({...doc,root:next});setSelected(node.id);};
 const move=(id:string,delta:number)=>{const parent=layers.find(x=>x.node.children?.some(c=>c.id===id))?.node;if(!parent?.children)return;const index=parent.children.findIndex(c=>c.id===id);const target=index+delta;if(target<0||target>=parent.children.length)return;const children=[...parent.children];[children[index],children[target]]=[children[target],children[index]];commit({...doc,root:updateNode(doc.root,parent.id,n=>({...n,children}))});};
 const exportDoc=()=>{const blob=new Blob([JSON.stringify(doc,null,2)],{type:"application/json"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=`${doc.id}.layout.json`;a.click();URL.revokeObjectURL(url);setNotice("Layout exported");};
 const importDoc=(event:ChangeEvent<HTMLInputElement>)=>{const file=event.target.files?.[0];if(!file)return;const reader=new FileReader();reader.onload=()=>{try{const parsed=JSON.parse(String(reader.result)) as LayoutDocument;if(parsed.schemaVersion!==1||!parsed.root||!parsed.themes)throw new Error("Unsupported layout document");commit(parsed);setSelected(parsed.root.id);setNotice("Layout imported");}catch(e){setNotice(e instanceof Error?e.message:"Could not import layout");}};reader.readAsText(file);event.target.value="";};
 const undo=()=>{if(!history.length)return;setFuture(f=>[clone(doc),...f]);const previous=history[history.length-1];setHistory(h=>h.slice(0,-1));setDoc(previous);setNotice("Undo");};
 const redo=()=>{if(!future.length)return;setHistory(h=>[...h,clone(doc)]);setDoc(future[0]);setFuture(f=>f.slice(1));setNotice("Redo");};
 const previewDoc=useMemo(()=>({...doc,canvas:{...doc.canvas,width}}),[doc,width]);
 return <div className="studio-shell" data-theme={theme}>
  <header className="studio-topbar"><div className="studio-brand"><span className="studio-mark">MS</span><div><strong>MENU STUDIO</strong><small>COLLEGE SCORES · LAYOUT EDITOR</small></div></div>
   <div className="studio-file"><input value={doc.name} onChange={e=>commit({...doc,name:e.target.value})} aria-label="Layout name"/><span className="save-state">{notice}</span></div>
   <div className="studio-actions"><button onClick={undo} disabled={!history.length}>↶ Undo</button><button onClick={redo} disabled={!future.length}>↷ Redo</button><button onClick={()=>importRef.current?.click()}>Import</button><button className="primary" onClick={exportDoc}>Export JSON</button><input ref={importRef} type="file" accept=".json,application/json" hidden onChange={importDoc}/></div>
  </header>
  <div className="studio-workspace">
   <aside className="studio-sidebar left-panel"><div className="panel-heading">LAYERS <span>{layers.length}</span></div>
    <div className="layer-tree">{layers.map(({node,depth})=><button key={node.id} className={selected===node.id?"layer selected":"layer"} style={{paddingLeft:12+depth*15}} onClick={()=>setSelected(node.id)}><span className="layer-icon">{node.type==="text"?"T":node.type==="image"?"▧":node.type==="button"?"▣":"◫"}</span><span>{node.name}</span><small>{node.type}</small></button>)}</div>
    <div className="panel-heading component-heading">ADD COMPONENT</div><div className="component-grid">{nodeTypes.map(type=><button key={type} onClick={()=>add(type)}><b>＋</b>{type.replaceAll("-"," ")}</button>)}</div>
   </aside>
   <main className="studio-stage"><div className="stage-toolbar"><div className="device-switch"><button className={device==="phone"?"active":""} onClick={()=>setDevice("phone")}>Phone</button><button className={device==="tablet"?"active":""} onClick={()=>setDevice("tablet")}>Tablet</button><button className={device==="desktop"?"active":""} onClick={()=>setDevice("desktop")}>Desktop</button></div><div className="theme-switch"><button className={theme==="light"?"active":""} onClick={()=>setTheme("light")}>Light</button><button className={theme==="dark"?"active":""} onClick={()=>setTheme("dark")}>Dark</button></div><label className="snap-control"><input type="checkbox" checked={snapEnabled} onChange={e=>setSnapEnabled(e.target.checked)}/> Snap <select value={snapSize} onChange={e=>setSnapSize(Number(e.target.value))}><option value={4}>4 px</option><option value={8}>8 px</option><option value={16}>16 px</option><option value={24}>24 px</option></select></label><span>{width}px preview</span></div>
     <div className="canvas-scroll" style={{backgroundSize:snapEnabled?`${snapSize}px ${snapSize}px`:undefined}}>
      <div ref={frameRef} className={`preview-frame ${device}`} style={{width,maxWidth:"100%"}} onPointerDown={onFramePointerDown} onPointerMove={onFramePointerMove} onPointerUp={finishGesture} onPointerCancel={finishGesture} onContextMenu={onFrameContextMenu}>
       <style>{'.preview-frame [data-layout-id="'+CSS.escape(selected)+'"]{outline:2px solid #c5f36a!important;outline-offset:2px;cursor:move}'+(gesturePreview?'.preview-frame [data-layout-id="'+CSS.escape(gesturePreview.id)+'"]{transform:translate('+gesturePreview.offsetX+'px,'+gesturePreview.offsetY+'px)!important;'+(gesturePreview.width?'width:'+gesturePreview.width+'px!important;':'')+(gesturePreview.height?'height:'+gesturePreview.height+'px!important;':'')+'}':'')}</style>
       <MenuRenderer document={previewDoc} data={initialData} theme={theme} actions={{"toggle-theme":()=>setTheme(t=>t==="dark"?"light":"dark"),selectGame:()=>setNotice("Sample game selected"),toggleFavorite:()=>setNotice("Favorite action preview")}}/>
       {selectionRect&&<div className="selection-tools" style={{left:selectionRect.left,top:selectionRect.top,width:selectionRect.width,height:selectionRect.height}}><span className="selection-tag">{selectedNode.name}</span><button type="button" className="resize-handle" data-resize-handle="se" aria-label="Resize selected element"/></div>}
       <div className="selection-overlay" aria-hidden="true">RIGHT-CLICK + DRAG TO MOVE · CORNER HANDLE TO RESIZE</div>
      </div>
     </div>
    <div className="stage-foot">PREVIEW DATA · SAMPLE SCORES · SHARED APP RENDERER</div>
   </main>
   <aside className="studio-sidebar right-panel"><div className="panel-heading">INSPECTOR <span>{selectedNode.type}</span></div>
    <label className="field-label">Layer name<input value={selectedNode.name} onChange={e=>change({name:e.target.value})}/></label>
    <label className="field-label">Component type<select value={selectedNode.type} onChange={e=>change({type:e.target.value as LayoutNodeType})}>{(["screen",...nodeTypes] as LayoutNodeType[]).map(t=><option key={t} value={t}>{t}</option>)}</select></label>
    <label className="toggle-row"><input type="checkbox" checked={selectedNode.visible!==false} onChange={e=>change({visible:e.target.checked})}/> Visible</label>
    <div className="inspector-section">LAYOUT</div>
    <div className="field-grid">{(["width","height","minWidth","minHeight","padding","gap","radius","borderWidth","fontSize","fontWeight"] as const).map(key=><label className="field-label" key={key}>{key}<input type="number" value={typeof selectedNode.style?.[key]==="number"?selectedNode.style[key] as number:0} onChange={e=>changeStyle(key,Number(e.target.value))}/></label>)}</div>
    <label className="field-label">Direction<select value={String(selectedNode.style?.direction??"column")} onChange={e=>changeStyle("direction",e.target.value)}><option value="column">Column</option><option value="row">Row</option></select></label>
    <label className="field-label">Background<input value={String(selectedNode.style?.background??"")} placeholder="#ffffff or token.surface" onChange={e=>changeStyle("background",e.target.value)}/></label>
    <label className="field-label">Text / icon color<input value={String(selectedNode.style?.color??"")} placeholder="#ffffff or token.text" onChange={e=>changeStyle("color",e.target.value)}/></label>
    <label className="field-label">Border color<input value={String(selectedNode.style?.borderColor??"")} placeholder="#333333 or token.line" onChange={e=>changeStyle("borderColor",e.target.value)}/></label>
    <label className="field-label">CSS class<input value={String(selectedNode.props?.className??"")} placeholder="optional renderer class" onChange={e=>change({props:{...selectedNode.props,className:e.target.value}})}/></label>
    {["team-logo","team-name","team-points","team-score"].includes(selectedNode.type)&&<label className="field-label">Team side<select value={String(selectedNode.props?.side??"away")} onChange={e=>change({props:{...selectedNode.props,side:e.target.value}})}><option value="away">Away</option><option value="home">Home</option></select></label>}
    {selectedNode.type==="favorite-button"&&<label className="field-label">Button label<input value={selectedNode.text??"♥"} onChange={e=>change({text:e.target.value})}/></label>}
    <label className="field-label">Text / label<textarea rows={3} value={selectedNode.text??""} onChange={e=>change({text:e.target.value})}/></label>
    <label className="field-label">Data binding<input value={selectedNode.binding??""} placeholder="games" onChange={e=>change({binding:e.target.value})}/></label>
    <div className="inspector-section">THEME TOKENS · {theme.toUpperCase()}</div>
    {Object.entries(doc.themes[theme].tokens).map(([key,value])=><label className="token-row" key={key}><span>{key}</span><input value={value} onChange={e=>changeThemeToken(key,e.target.value)}/></label>)}
    <div className="inspector-footer"><button onClick={()=>move(selected,-1)}>Move up</button><button onClick={()=>move(selected,1)}>Move down</button><button className="danger" disabled={selected===doc.root.id} onClick={()=>{commit({...doc,root:removeNode(doc.root,selected)});setSelected(doc.root.id);}}>Delete layer</button></div>
   </aside>
  </div>
 </div>;
}
export default Studio;