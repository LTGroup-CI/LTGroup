import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { driveDownload, driveUpload, workspaceCreate, workspaceDelete, workspaceList } from "@/lib/workspace.functions";
import { ArrowLeft, Download, File, FileImage, FileSpreadsheet, FileText, Folder, FolderPlus, HardDrive, LoaderCircle, RefreshCw, Trash2, Upload, X } from "lucide-react";

import { Mail, CalendarDays, Video, BriefcaseBusiness } from "lucide-react";

export const Route = createFileRoute("/drive")({ component: DrivePage });

type DriveItem = { id:string; name:string; item_type:"folder"|"file"|"document"|"spreadsheet"|"presentation"; parent_id:string|null; mime_type?:string|null; size_bytes?:number; updated_at?:string; storage_path?:string|null; access?:"owner"|"viewer"|"editor" };
function sizeLabel(bytes=0){return bytes<1024?bytes+" o":bytes<1024*1024?(bytes/1024).toFixed(1)+" Ko":(bytes/1024/1024).toFixed(1)+" Mo";}

function DrivePage(){
 const [token,setToken]=useState("");
 const [items,setItems]=useState<DriveItem[]>([]);
 const [folder,setFolder]=useState<DriveItem|null>(null);
 const [folderStack,setFolderStack]=useState<DriveItem[]>([]);
 const [loading,setLoading]=useState(true);
 const [uploading,setUploading]=useState(false);
 const [error,setError]=useState("");
 const [preview,setPreview]=useState<{item:DriveItem;url:string}|null>(null);

 const load=async(auth=token,parentId:string|null=folder?.id||null)=>{
  if(!auth){setLoading(false);return;}
  setLoading(true);setError("");
  try{setItems(await workspaceList({data:{token:auth,parent_id:parentId}}) as DriveItem[]);}
  catch(e){setError(e instanceof Error?e.message:"Impossible de charger LT Drive.");}
  finally{setLoading(false);}
 };
 useEffect(()=>{try{const s=JSON.parse(localStorage.getItem("ltmail-session")||"null") as {token?:string}|null;if(s?.token)setToken(s.token);else setLoading(false);}catch{setLoading(false);}},[]);
 useEffect(()=>{if(token)void load(token,null);},[token]);

 const openFolder=async(item:DriveItem)=>{if(folder)setFolderStack(old=>[...old,folder]);setFolder(item);await load(token,item.id);};
 const goUp=async()=>{const previous=folderStack[folderStack.length-1]||null;setFolderStack(old=>old.slice(0,-1));setFolder(previous);await load(token,previous?.id||null);};
 const upload=async(file:File)=>{
  if(!token)return;
  if(file.size>4*1024*1024){setError("Ce fichier dépasse la limite actuelle de 4 Mo par envoi.");return;}
  setUploading(true);setError("");
  try{
   const base64=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onerror=()=>reject(new Error("Lecture du fichier impossible."));reader.onload=()=>resolve(String(reader.result).split(",")[1]||"");reader.readAsDataURL(file);});
   await driveUpload({data:{token,name:file.name,mime_type:file.type||"application/octet-stream",parent_id:folder?.id||null,base64}});
   await load(token,folder?.id||null);
  }catch(e){setError(e instanceof Error?e.message:"Envoi impossible.");}
  finally{setUploading(false);}
 };
 const createFolder=async()=>{
  const name=window.prompt("Nom du dossier :");if(!name?.trim())return;
  try{await workspaceCreate({data:{token,name:name.trim(),item_type:"folder",parent_id:folder?.id||null,content:{}}});await load(token,folder?.id||null);}
  catch(e){setError(e instanceof Error?e.message:"Création du dossier impossible.");}
 };
 const openFile=async(item:DriveItem)=>{
  if(item.item_type!=="file" || /\.(docx|xlsx|xlsm)$/i.test(item.name)){window.location.href="/workspace?item="+item.id;return;}
  try{const result=await driveDownload({data:{token,id:item.id}}) as {url:string;name:string;mime_type:string};setPreview({item,url:result.url});}
  catch(e){setError(e instanceof Error?e.message:"Ouverture impossible.");}
 };
 const remove=async(item:DriveItem)=>{
  if(!window.confirm("Supprimer définitivement « "+item.name+" » ?"))return;
  try{await workspaceDelete({data:{token,id:item.id}});setItems(old=>old.filter(x=>x.id!==item.id));}
  catch(e){setError(e instanceof Error?e.message:"Suppression impossible.");}
 };
 if(!token)return <main className="grid min-h-screen place-items-center bg-[#f3f6f3] p-5 text-center"><div className="max-w-md rounded-3xl border border-[#dce7dd] bg-white p-8 shadow-xl"><HardDrive className="mx-auto h-10 w-10 text-[#b0924e]"/><h1 className="mt-4 text-2xl font-bold text-[#193126]">LT Drive</h1><p className="mt-2 text-sm text-slate-500">Connectez-vous à LT Mail pour accéder au stockage professionnel.</p><a href="/mail" className="mt-5 inline-flex rounded-xl bg-[#193d2b] px-5 py-3 text-sm font-semibold text-white">Se connecter à LT Mail</a></div></main>;

 return <main className="min-h-screen bg-[#f3f6f3] text-[#193126]">
  <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-2 border-b border-[#dce7dd] bg-white/95 px-3 py-2 shadow-sm backdrop-blur sm:px-5">
   <a href="/mail" className="text-sm font-extrabold tracking-wide">LT GROUP <span className="font-normal text-slate-400">/ LT Drive</span></a>
   <nav aria-label="Modules de communication" className="flex w-full flex-nowrap items-center justify-between gap-0 overflow-hidden rounded-xl border border-[#dce7dd] bg-[#f7faf7] p-1 sm:w-auto sm:justify-center sm:gap-1">    <a href="/mail" title="Mail" aria-label="Mail" className="flex min-w-0 flex-1 items-center justify-center rounded-lg px-1.5 py-2 text-[11px] font-semibold text-slate-600 hover:bg-white sm:flex-none sm:px-3"><Mail className="h-4 w-4 shrink-0"/><span className="hidden sm:inline">Mail</span></a>
    <a href="/agenda" title="Agenda" aria-label="Agenda" className="flex min-w-0 flex-1 items-center justify-center rounded-lg px-1.5 py-2 text-[11px] font-semibold text-slate-600 hover:bg-white sm:flex-none sm:px-3"><CalendarDays className="h-4 w-4 shrink-0"/><span className="hidden sm:inline">Agenda</span></a>
    <a href="/reunion" title="Visio" aria-label="Visio" className="flex min-w-0 flex-1 items-center justify-center rounded-lg px-1.5 py-2 text-[11px] font-semibold text-slate-600 hover:bg-white sm:flex-none sm:px-3"><Video className="h-4 w-4 shrink-0"/><span className="hidden sm:inline">Visio</span></a>
    <a href="/workspace" title="Espace de travail" aria-label="Espace de travail" className="flex min-w-0 flex-1 items-center justify-center rounded-lg px-1.5 py-2 text-[11px] font-semibold text-slate-600 hover:bg-white sm:flex-none sm:px-3"><BriefcaseBusiness className="h-4 w-4 shrink-0"/><span className="hidden sm:inline">Espace de travail</span></a>
    <span title="Drive" aria-label="Drive" className="flex min-w-0 flex-1 items-center justify-center rounded-lg bg-[#193d2b] px-1.5 py-2 text-[11px] font-bold text-white sm:flex-none sm:px-3"><HardDrive className="h-4 w-4 shrink-0"/><span className="hidden sm:inline">Drive</span></span>
   </nav>
   <span className="hidden text-xs text-slate-500 sm:block">Stockage privé LT GROUP</span>
  </header>
  <div className="mx-auto max-w-[1500px] p-3 sm:p-6">
   <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#a88d50]">Stockage professionnel</p><h1 className="mt-1 flex items-center gap-2 text-2xl font-bold sm:text-3xl"><HardDrive className="h-7 w-7 text-[#b0924e]"/> LT Drive</h1><p className="mt-1 text-sm text-slate-500">Centralisez vos fichiers, dossiers et ressources d'équipe.</p></div><div className="flex flex-wrap gap-2"><button onClick={()=>void createFolder()} className="inline-flex items-center gap-2 rounded-xl border border-[#d5e0d6] bg-white px-3 py-2.5 text-xs font-semibold hover:bg-[#f8faf8]"><FolderPlus className="h-4 w-4"/> Nouveau dossier</button><label className={"inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#193d2b] px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#28583c] "+(uploading?"pointer-events-none opacity-60":"")}><Upload className="h-4 w-4"/>{uploading?"Envoi…":"Importer un fichier"}<input type="file" className="hidden" disabled={uploading} onChange={e=>{const file=e.target.files?.[0];if(file)void upload(file);e.currentTarget.value="";}}/></label></div></div>
   {error&&<div role="alert" className="mt-4 flex items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"><span>{error}</span><button onClick={()=>setError("")} aria-label="Fermer"><X className="h-4 w-4"/></button></div>}
   <section className="mt-6 overflow-hidden rounded-2xl border border-[#dce7dd] bg-white shadow-sm">
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3"><div className="flex min-w-0 items-center gap-2 text-sm"><button onClick={()=>{setFolder(null);setFolderStack([]);void load(token,null);}} className="font-semibold text-[#315d42] hover:underline">Mon Drive</button>{folder&&<><span className="text-slate-300">/</span><span className="truncate font-semibold">{folder.name}</span></>}</div><div className="flex items-center gap-2"><span className="text-[11px] text-slate-400">{items.length} élément(s)</span><button onClick={()=>void load(token,folder?.id||null)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100" title="Actualiser"><RefreshCw className="h-4 w-4"/></button></div></div>
    {folder&&<div className="border-b border-slate-100 px-4 py-2"><button onClick={()=>void goUp()} className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-[#315d42]"><ArrowLeft className="h-3.5 w-3.5"/> Retour au niveau précédent</button></div>}
    {loading?<div className="flex items-center gap-2 p-10 text-sm text-slate-400"><LoaderCircle className="h-4 w-4 animate-spin"/> Chargement du Drive…</div>:items.length?<div className="divide-y divide-slate-100">{items.map(item=><div key={item.id} className="flex items-center gap-3 px-4 py-3 hover:bg-[#fafcf9]"><button onClick={()=>item.item_type==="folder"?void openFolder(item):void openFile(item)} className="flex min-w-0 flex-1 items-center gap-3 text-left">{item.item_type==="folder"?<Folder className="h-5 w-5 shrink-0 text-amber-600"/>:item.item_type==="document"?<FileText className="h-5 w-5 shrink-0 text-blue-600"/>:item.item_type==="spreadsheet"?<FileSpreadsheet className="h-5 w-5 shrink-0 text-emerald-600"/>:item.item_type==="presentation"?<FileText className="h-5 w-5 shrink-0 text-orange-600"/>:item.mime_type?.startsWith("image/")?<FileImage className="h-5 w-5 shrink-0 text-violet-600"/>:item.mime_type?.includes("pdf")?<FileText className="h-5 w-5 shrink-0 text-rose-600"/>:<File className="h-5 w-5 shrink-0 text-slate-500"/>}<span className="min-w-0"><strong className="block truncate text-sm font-semibold">{item.name}</strong><span className="block text-[11px] text-slate-400">{item.item_type==="folder"?"Dossier":item.item_type==="document"?"Document":item.item_type==="spreadsheet"?"Feuille de calcul":item.item_type==="presentation"?"Présentation":sizeLabel(item.size_bytes)} · {item.updated_at?new Date(item.updated_at).toLocaleDateString("fr-FR"):""}</span></span></button><button onClick={()=>item.item_type==="folder"?void openFolder(item):void openFile(item)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100" title="Ouvrir / prévisualiser"><Download className="h-4 w-4"/></button>{item.access !== "viewer" && item.access !== "editor" && <button onClick={()=>void remove(item)} className="rounded-lg p-2 text-slate-300 hover:bg-rose-50 hover:text-rose-600" title="Supprimer"><Trash2 className="h-4 w-4"/></button>}</div>)}</div>:<div className="p-12 text-center"><HardDrive className="mx-auto h-9 w-9 text-slate-300"/><p className="mt-3 text-sm font-semibold">Ce dossier est vide</p><p className="mt-1 text-xs text-slate-400">Importez un fichier ou créez un dossier pour commencer.</p></div>}
   </section>
   <p className="mt-3 text-[11px] text-slate-400">Stockage privé. Les fichiers sont accessibles uniquement après connexion à une boîte LT GROUP. Limite actuelle d'import : 4 Mo par fichier.</p>
  </div>
  {preview&&<div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-3 sm:p-8"><section className="flex h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"><header className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3"><strong className="min-w-0 truncate text-sm">{preview.item.name}</strong><div className="flex items-center gap-2"><a href={preview.url} target="_blank" rel="noreferrer" className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50" title="Télécharger"><Download className="h-4 w-4"/></a><button onClick={()=>setPreview(null)} className="rounded-lg bg-rose-50 p-2 text-rose-600 hover:bg-rose-100" title="Fermer"><X className="h-4 w-4"/></button></div></header><div className="min-h-0 flex-1 bg-slate-100">{preview.item.mime_type?.startsWith("image/")?<img src={preview.url} alt={preview.item.name} className="h-full w-full object-contain"/>:preview.item.mime_type?.startsWith("video/")?<video src={preview.url} controls className="h-full w-full"/>:preview.item.mime_type?.includes("pdf")?<iframe title={preview.item.name} src={preview.url} className="h-full w-full bg-white"/>:<div className="grid h-full place-items-center p-8 text-center"><div><File className="mx-auto h-10 w-10 text-slate-400"/><p className="mt-3 text-sm font-semibold">Aperçu non disponible pour ce format</p><a href={preview.url} target="_blank" rel="noreferrer" className="mt-3 inline-flex rounded-lg bg-[#193d2b] px-4 py-2 text-xs font-semibold text-white">Télécharger le fichier</a></div></div>}</div></section></div>}
 </main>;
}
