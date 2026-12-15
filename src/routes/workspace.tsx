import { useEffect, useMemo, useRef, useState } from "react";
import { LtAccessGate } from "@/components/site/LtAccessGate";
import { CommShell } from "@/components/comm/CommShell";
import { createFileRoute } from "@tanstack/react-router";
import { workspaceCreate, workspaceDelete, workspaceGet, workspaceList, workspaceSave, driveDownload, workspaceVersionList, workspaceVersionRestore, workspaceCommentList, workspaceCommentCreate, workspaceMemberList, workspaceMemberInvite, workspaceMemberRevoke, workspacePresenceHeartbeat, workspacePresenceList } from "@/lib/workspace.functions";
import { evaluateFormula } from "@/lib/spreadsheet";
import { importExcelWorkbook } from "@/lib/office-import";
import mammoth from "mammoth/mammoth.browser";
import ExcelJS from "exceljs";
import { ArrowLeft, Bold, FilePlus2, FileSpreadsheet, FileText, Folder, FolderPlus, HardDrive, Italic, List, LoaderCircle, Plus, Presentation, Save, Share2, Strikethrough, Underline, Users, RefreshCw, X } from "lucide-react";

import { Mail, CalendarDays, Video, BriefcaseBusiness } from "lucide-react";

export const Route = createFileRoute("/workspace")({ validateSearch: (search: Record<string, unknown>) => ({ item: typeof search["item"] === "string" ? search["item"] : undefined }), component: WorkspacePage });

type ItemType = "folder" | "document" | "spreadsheet" | "presentation" | "file";
type WorkspaceItem = {
  id: string; name: string; item_type: ItemType; parent_id: string | null;
  content?: Record<string, unknown>; mime_type?: string | null; size_bytes?: number;
  created_at?: string; updated_at?: string; access?: "owner" | "viewer" | "editor";
};
type Slide = { title: string; body: string };
type CellGrid = string[][];
type SheetData = { name: string; cells: CellGrid; cellStyles?: ({ font?: Record<string, unknown>; fill?: Record<string, unknown>; alignment?: Record<string, unknown>; border?: Record<string, unknown>; numFmt?: string } | null)[][]; columnWidths?: (number | undefined)[]; rowHeights?: (number | undefined)[]; merges?: string[] };
type WorkspaceComment = { id: string; author_email: string; body: string; created_at: string };
type WorkspaceVersion = { id: string; editor_email: string; name: string; created_at: string };
type WorkspaceMember = { id: string; member_email: string; permission: "viewer" | "editor"; created_at: string };
type WorkspacePresence = { user_email: string; is_editing: boolean; last_seen: string };

const emptyGrid = (): CellGrid => Array.from({ length: 18 }, () => Array.from({ length: 10 }, () => ""));
const initialSlides: Slide[] = [{ title: "Titre de la présentation", body: "Ajoutez votre contenu ici." }];

function cleanEditorHtml(html: string) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.querySelectorAll("script,style,iframe,object,embed,form,svg,video,audio").forEach((node) => node.remove());
  doc.body.querySelectorAll("*").forEach((node) => {
    [...node.attributes].forEach((attr) => {
      if (attr.name.toLowerCase().startsWith("on") || (["href", "src"].includes(attr.name.toLowerCase()) && /^\s*javascript:/i.test(attr.value))) node.removeAttribute(attr.name);
    });
  });
  return doc.body.innerHTML;
}

function columnName(index: number) {
  let n = index + 1, out = "";
  while (n > 0) { const rem = (n - 1) % 26; out = String.fromCharCode(65 + rem) + out; n = Math.floor((n - 1) / 26); }
  return out;
}

function cellValue(raw: string, grid: CellGrid): string {
  return evaluateFormula(raw, grid);
}

function formatBytes(bytes = 0) {
  if (bytes < 1024) return bytes + " o";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " Ko";
  return (bytes / (1024 * 1024)).toFixed(1) + " Mo";
}

function WorkspacePage() {
  const { item: itemId } = Route.useSearch();
  const [token, setToken] = useState("");
  const [items, setItems] = useState<WorkspaceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [editor, setEditor] = useState<WorkspaceItem | null>(null);
  const [docHtml, setDocHtml] = useState("<p>Commencez à rédiger votre document…</p>");
  const [docHeader, setDocHeader] = useState("");
  const [docFooter, setDocFooter] = useState("");
  const [docMargins, setDocMargins] = useState("24mm");
  const [grid, setGrid] = useState<CellGrid>(emptyGrid);
  const [sheetData, setSheetData] = useState<SheetData[]>([{ name: "Feuil1", cells: emptyGrid() }]);
  const [activeSheetIndex, setActiveSheetIndex] = useState(0);
  const [activeCell, setActiveCell] = useState("A1");
  const [slides, setSlides] = useState<Slide[]>(initialSlides);
  const [activeSlide, setActiveSlide] = useState(0);
  const [rename, setRename] = useState("");
  const [comments, setComments] = useState<WorkspaceComment[]>([]);
  const [versions, setVersions] = useState<WorkspaceVersion[]>([]);
  const [commentDraft, setCommentDraft] = useState("");
  const [sidePanel, setSidePanel] = useState<"comments" | "history" | "sharing" | null>(null);
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [activeCollaborators, setActiveCollaborators] = useState<WorkspacePresence[]>([]);
  const [canManageSharing, setCanManageSharing] = useState(false);
  const [shareEmail, setShareEmail] = useState("");
  const [sharePermission, setSharePermission] = useState<"viewer" | "editor">("editor");
  const [dirty, setDirty] = useState(false);
  const dirtyRef = useRef(false);
  const [remoteUpdate, setRemoteUpdate] = useState<WorkspaceItem | null>(null);
  const [progress, setProgress] = useState("Traitement en cours…");
  const importInputRef = useRef<HTMLInputElement>(null);
  const docRef = useRef<HTMLDivElement>(null);
  const markDirty = () => { dirtyRef.current = true; setDirty(true); };
  const clearDirty = () => { dirtyRef.current = false; setDirty(false); setRemoteUpdate(null); };

  const load = async (auth = token) => {
    if (!auth) { setLoading(false); return; }
    setLoading(true);
    try { setItems(await workspaceList({ data: { token: auth, parent_id: null } }) as WorkspaceItem[]); setNotice(""); }
    catch (e) { setNotice(e instanceof Error ? e.message : "Impossible de charger l'espace de travail."); }
    finally { setLoading(false); }
  };

  useEffect(() => {
    try { const session = JSON.parse(localStorage.getItem("ltmail-session") || "null") as { token?: string } | null; if (session?.token) setToken(session.token); else setLoading(false); }
    catch { setLoading(false); }
  }, []);
  useEffect(() => { if (token) void load(token); }, [token]);

  const loadReviewData = async (id: string) => {
    if (!token) return;
    try {
      const [nextComments, nextVersions] = await Promise.all([
        workspaceCommentList({ data: { token, item_id: id } }),
        workspaceVersionList({ data: { token, item_id: id } }),
      ]);
      setComments(nextComments as WorkspaceComment[]);
      setVersions(nextVersions as WorkspaceVersion[]);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Les commentaires et l'historique sont indisponibles.");
    }
  };

  const addComment = async () => {
    if (!token || !editor || !commentDraft.trim()) return;
    try {
      await workspaceCommentCreate({ data: { token, item_id: editor.id, body: commentDraft.trim() } });
      setCommentDraft("");
      await loadReviewData(editor.id);
      setSidePanel("comments");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Impossible d'ajouter le commentaire.");
    }
  };

  const restoreVersion = async (version: WorkspaceVersion) => {
    if (!token || !editor || !window.confirm("Restaurer la version du " + new Date(version.created_at).toLocaleString("fr-FR") + " ?")) return;
    const currentAccess = editor.access;
    setBusy(true);
    try {
      const restored = await workspaceVersionRestore({ data: { token, version_id: version.id } }) as WorkspaceItem;
      openItem({ ...restored, ...(currentAccess ? { access: currentAccess } : {}) });
      setNotice("Version restaurée. L'état précédent a été conservé dans l'historique.");
      await loadReviewData(restored.id);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Restauration impossible.");
    } finally { setBusy(false); }
  };

  const loadMembers = async (id: string) => {
    if (!token) return;
    try {
      const rows = await workspaceMemberList({ data: { token, item_id: id } }) as WorkspaceMember[];
      setMembers(rows);
      setCanManageSharing(true);
    } catch {
      setMembers([]);
      setCanManageSharing(false);
    }
  };

  const inviteMember = async () => {
    if (!token || !editor || !shareEmail.trim()) return;
    try {
      await workspaceMemberInvite({ data: { token, item_id: editor.id, member_email: shareEmail.trim(), permission: sharePermission } });
      setShareEmail("");
      await loadMembers(editor.id);
      setNotice("Accès partagé. Le collaborateur pourra ouvrir ce document après sa connexion à LT Mail.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Impossible de partager ce document.");
    }
  };

  const revokeMember = async (member: WorkspaceMember) => {
    if (!token || !editor || !window.confirm("Retirer l'accès de " + member.member_email + " ?")) return;
    try {
      await workspaceMemberRevoke({ data: { token, item_id: editor.id, member_id: member.id } });
      await loadMembers(editor.id);
      setNotice("Accès retiré.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Impossible de retirer cet accès.");
    }
  };

  const openItem = (item: WorkspaceItem) => {
    setEditor(item); setRename(item.name); setSidePanel(null); clearDirty(); void loadReviewData(item.id); void loadMembers(item.id);
    if (item.item_type === "document") { setDocHtml(String(item.content?.["html"] || "<p></p>")); setDocHeader(String(item.content?.["header"] || "")); setDocFooter(String(item.content?.["footer"] || "")); setDocMargins(String(item.content?.["margins"] || "24mm")); }
    if (item.item_type === "spreadsheet") {
      const fallbackCells = Array.isArray(item.content?.["cells"]) ? item.content["cells"] as CellGrid : emptyGrid();
      const storedSheets = Array.isArray(item.content?.["sheets"]) ? item.content["sheets"] as SheetData[] : [];
      const nextSheets = storedSheets.length ? storedSheets : [{ name: String(item.content?.["sourceSheet"] || "Feuil1"), cells: fallbackCells }];
      setSheetData(nextSheets);
      setActiveSheetIndex(0);
      setGrid(nextSheets[0]?.cells || fallbackCells);
    }
    if (item.item_type === "presentation") { const data = Array.isArray(item.content?.["slides"]) ? item.content["slides"] as Slide[] : initialSlides; setSlides(data); setActiveSlide(0); }
    setNotice("");
  };

  const createItem = async (kind: ItemType) => {
    if (!token) return;
    const names: Record<ItemType,string> = { document: "Document sans titre", spreadsheet: "Feuille de calcul sans titre", presentation: "Présentation sans titre", folder: "Nouveau dossier", file: "Fichier" };
    const content: Record<string,unknown> = kind === "document" ? { html: "<p>Commencez à rédiger votre document…</p>" } : kind === "spreadsheet" ? { cells: emptyGrid() } : kind === "presentation" ? { slides: initialSlides } : {};
    setBusy(true);
    try { const item = await workspaceCreate({ data: { token, name: names[kind], item_type: kind, parent_id: null, content } }) as WorkspaceItem; await load(); if (kind !== "folder") openItem(item); else setNotice("Dossier créé."); }
    catch (e) { setNotice(e instanceof Error ? e.message : "Création impossible."); }
    finally { setBusy(false); }
  };

  useEffect(() => {
    if (!token || !itemId) return;
    void workspaceGet({ data: { token, id: itemId } })
      .then(async (value) => {
        const item = value as WorkspaceItem;
        if (item.item_type === "file" && /\.(docx|xlsx|xlsm)$/i.test(item.name)) {
          setBusy(true);
          setProgress("Ouverture du fichier Office depuis LT Drive…");
          try {
            const download = await driveDownload({ data: { token, id: item.id } }) as { url: string; mime_type: string };
            const response = await fetch(download.url);
            if (!response.ok) throw new Error("Téléchargement du fichier Office impossible.");
            const blob = await response.blob();
            await importOfficeFile(new File([blob], item.name, { type: download.mime_type || blob.type }));
          } finally { setBusy(false); setProgress("Traitement en cours…"); }
        } else openItem(item);
      })
      .catch((e) => setNotice(e instanceof Error ? e.message : "Document introuvable."));
  }, [token, itemId]);

  const saveEditor = async () => {
    if (!token || !editor) return;
    setBusy(true);
    try {
      let content: Record<string,unknown> = {};
      if (editor.item_type === "document") content = { html: cleanEditorHtml(docRef.current?.innerHTML || docHtml), header: docHeader, footer: docFooter, margins: docMargins };
      if (editor.item_type === "spreadsheet") content = { cells: grid, sheets: sheetData.map((sheet, index) => index === activeSheetIndex ? { ...sheet, cells: grid } : sheet), activeSheetIndex };
      if (editor.item_type === "presentation") content = { slides };
      const saved = await workspaceSave({ data: { token, id: editor.id, name: rename, content, expected_updated_at: editor.updated_at } }) as WorkspaceItem;
      setEditor({ ...editor, name: saved.name, content, updated_at: saved.updated_at || new Date().toISOString() }); clearDirty(); setNotice("Modifications enregistrées."); await load(); await loadReviewData(editor.id);
    } catch (e) { setNotice(e instanceof Error ? e.message : "Enregistrement impossible."); }
    finally { setBusy(false); }
  };

  const importOfficeFile = async (file: File) => {
    if (!token) return;
    const extension = file.name.split(".").pop()?.toLowerCase();
    setBusy(true);
    try {
      if (extension === "docx") {
        setProgress("Lecture du document Word…");
        const result = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() });
        const html = cleanEditorHtml(result.value || "<p></p>");
        const item = await workspaceCreate({ data: {
          token, name: file.name.replace(/\.docx$/i, ""), item_type: "document",
          parent_id: null, content: { html, importedFrom: file.name, importWarnings: result.messages.map((message) => message.message) },
        } }) as WorkspaceItem;
        await load();
        openItem(item);
        setNotice("Document Word importé. Vérifiez sa mise en page avant diffusion.");
      } else if (extension === "xlsx" || extension === "xlsm") {
        setProgress("Lecture du classeur Excel…");
        const importedSheets = await importExcelWorkbook(await file.arrayBuffer());
        const cells = importedSheets[0]!.cells;
        const item = await workspaceCreate({ data: {
          token, name: file.name.replace(/\.(xlsx|xlsm)$/i, ""), item_type: "spreadsheet",
          parent_id: null, content: { cells, sheets: importedSheets, activeSheetIndex: 0, importedFrom: file.name },
        } }) as WorkspaceItem;
        await load();
        openItem(item);
        setNotice("Classeur Excel importé avec ses " + importedSheets.length + " feuille(s). Les formules sont conservées lorsqu’elles sont compatibles.");
      } else {
        throw new Error("Formats acceptés : Word .docx et Excel .xlsx ou .xlsm.");
      }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Import du fichier impossible.");
    } finally {
      setBusy(false);
      setProgress("Traitement en cours…");
      if (importInputRef.current) importInputRef.current.value = "";
    }
  };

  const insertDocTable = () => {
    if (!docRef.current || editor?.access === "viewer") return;
    const rows = 3, columns = 3;
    const html = '<table style="width:100%;border-collapse:collapse;margin:12px 0"><tbody>' +
      Array.from({ length: rows }, () => '<tr>' + Array.from({ length: columns }, () => '<td style="border:1px solid #9ca3af;padding:8px;min-width:70px"><p><br></p></td>').join("") + '</tr>').join("") +
      '</tbody></table><p><br></p>';
    docRef.current.focus();
    document.execCommand("insertHTML", false, html);
    setDocHtml(docRef.current.innerHTML);
    markDirty();
  };

  const applyDocCommand = (command: string, value?: string) => {
    if (!docRef.current || editor?.access === "viewer") return;
    docRef.current.focus();
    document.execCommand(command, false, value);
    setDocHtml(docRef.current.innerHTML);
    markDirty();
  };

  const selectSheet = (index: number) => {
    if (index === activeSheetIndex || !sheetData[index]) return;
    setSheetData(old => old.map((sheet, i) => i === activeSheetIndex ? { ...sheet, cells: grid } : sheet));
    setGrid(sheetData[index]!.cells);
    setActiveSheetIndex(index);
  };

  const addSheet = () => {
    const next = { name: "Feuil" + (sheetData.length + 1), cells: emptyGrid() };
    setSheetData(old => [...old.map((sheet, i) => i === activeSheetIndex ? { ...sheet, cells: grid } : sheet), next]);
    setGrid(next.cells);
    setActiveSheetIndex(sheetData.length);
    markDirty();
  };

  const exportSpreadsheet = async () => {
    if (!editor || editor.item_type !== "spreadsheet") return;
    try {
      const workbook = new ExcelJS.Workbook();
      const allSheets = sheetData.map((sheet, index) => index === activeSheetIndex ? { ...sheet, cells: grid } : sheet);
      for (const sheetDataItem of allSheets) {
        const worksheet = workbook.addWorksheet(sheetDataItem.name.slice(0, 31));
        sheetDataItem.columnWidths?.forEach((width, index) => { if (width) worksheet.getColumn(index + 1).width = width; });
        sheetDataItem.rowHeights?.forEach((height, index) => { if (height) worksheet.getRow(index + 1).height = height; });
        sheetDataItem.merges?.forEach((range) => { try { worksheet.mergeCells(range); } catch { /* Ignore invalid legacy merge metadata. */ } });
        sheetDataItem.cells.forEach((row, rowIndex) => row.forEach((raw, columnIndex) => {
          const cell = worksheet.getCell(rowIndex + 1, columnIndex + 1);
          if (raw.startsWith("=")) cell.value = { formula: raw.slice(1) };
          else if (raw.trim() !== "" && Number.isFinite(Number(raw))) cell.value = Number(raw);
          else cell.value = raw;
          const style = sheetDataItem.cellStyles?.[rowIndex]?.[columnIndex];
          if (style?.font) cell.font = style.font as ExcelJS.Font;
          if (style?.fill) cell.fill = style.fill as ExcelJS.Fill;
          if (style?.alignment) cell.alignment = style.alignment as ExcelJS.Alignment;
          if (style?.border) cell.border = style.border as ExcelJS.Borders;
          if (style?.numFmt) cell.numFmt = style.numFmt;
        }));
      }
      const buffer = await workbook.xlsx.writeBuffer();
      const url = URL.createObjectURL(new Blob([new Uint8Array(buffer)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = (rename.trim() || "Classeur LT GROUP") + ".xlsx";
      link.click();
      URL.revokeObjectURL(url);
      setNotice("Classeur exporté au format Excel (.xlsx).");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Export Excel impossible.");
    }
  };

  const removeItem = async (item: WorkspaceItem) => {
    if (!token || !window.confirm("Supprimer « " + item.name + " » ?")) return;
    try { await workspaceDelete({ data: { token, id: item.id } }); setItems((old)=>old.filter((x)=>x.id!==item.id)); setNotice("Élément supprimé."); if (editor?.id===item.id) setEditor(null); }
    catch (e) { setNotice(e instanceof Error ? e.message : "Suppression impossible."); }
  };

  useEffect(() => {
    if (!token || !editor) return;
    const itemId = editor.id;
    let active = true;
    const syncPresence = async () => {
      try {
        await workspacePresenceHeartbeat({ data: { token, item_id: itemId, is_editing: dirtyRef.current } });
        const people = await workspacePresenceList({ data: { token, item_id: itemId } }) as WorkspacePresence[];
        if (active) setActiveCollaborators(people);
      } catch { /* Presence is advisory and must not interrupt editing. */ }
    };
    void syncPresence();
    const presenceTimer = window.setInterval(() => void syncPresence(), 5000);
    return () => { active = false; window.clearInterval(presenceTimer); };
  }, [token, editor?.id, dirty]);

  useEffect(() => {
    if (!token || !editor) return;
    const itemId = editor.id;
    const timer = window.setInterval(async () => {
      try {
        const latest = await workspaceGet({ data: { token, id: itemId } }) as WorkspaceItem;
        if (!latest.updated_at || latest.updated_at === editor.updated_at) return;
        if (!dirtyRef.current) {
          openItem(latest);
          setNotice("Document actualisé : une modification d'un collaborateur est disponible.");
        } else {
          setRemoteUpdate(latest);
        }
      } catch { /* A temporary network error must not interrupt local editing. */ }
    }, 4000);
    return () => window.clearInterval(timer);
  }, [token, editor?.id, editor?.updated_at]);

  const selectedCell = useMemo(() => {
    const match = activeCell.match(/^([A-Z]+)(\d+)$/); if (!match) return { row: 0, col: 0 };
    let col = 0; for (const ch of match[1]!) col = col * 26 + ch.charCodeAt(0) - 64;
    return { row: Number(match[2]!)-1, col: col-1 };
  }, [activeCell]);

  if (!token) return <LtAccessGate title="Espace de travail" description="Connectez-vous avec votre adresse professionnelle pour ouvrir vos documents, tableaux et présentations." icon={<BriefcaseBusiness className="h-5 w-5" />} onConnected={(value) => { setLoading(true); setToken(value); }} />;

  return <CommShell active="workspace"><main className="min-h-screen bg-[#f3f6f3] text-[#193126]">
    <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-2 border-b border-[#dce7dd] bg-white/95 px-3 py-2 shadow-sm backdrop-blur sm:px-5">
      <a href="/mail" className="text-sm font-extrabold tracking-wide">LT GROUP <span className="font-normal text-slate-400">/ Espace de travail</span></a>
      <nav aria-label="Modules de communication" className="flex w-full flex-nowrap items-center justify-between gap-0 overflow-hidden rounded-xl border border-[#dce7dd] bg-[#f7faf7] p-1 sm:w-auto sm:justify-center sm:gap-1">        <a href="/mail" title="Mail" aria-label="Mail" className="flex min-w-0 flex-1 items-center justify-center rounded-lg px-1.5 py-2 text-[11px] font-semibold text-slate-600 hover:bg-white sm:flex-none sm:px-3"><Mail className="h-4 w-4 shrink-0"/><span className="hidden sm:inline">Mail</span></a>
        <a href="/agenda" title="Agenda" aria-label="Agenda" className="flex min-w-0 flex-1 items-center justify-center rounded-lg px-1.5 py-2 text-[11px] font-semibold text-slate-600 hover:bg-white sm:flex-none sm:px-3"><CalendarDays className="h-4 w-4 shrink-0"/><span className="hidden sm:inline">Agenda</span></a>
        <a href="/reunion" title="Visio" aria-label="Visio" className="flex min-w-0 flex-1 items-center justify-center rounded-lg px-1.5 py-2 text-[11px] font-semibold text-slate-600 hover:bg-white sm:flex-none sm:px-3"><Video className="h-4 w-4 shrink-0"/><span className="hidden sm:inline">Visio</span></a>
        <span title="Espace de travail" aria-label="Espace de travail" className="flex min-w-0 flex-1 items-center justify-center rounded-lg bg-[#193d2b] px-1.5 py-2 text-[11px] font-bold text-white sm:flex-none sm:px-3"><BriefcaseBusiness className="h-4 w-4 shrink-0"/><span className="hidden sm:inline">Espace de travail</span></span>
        <a href="/drive" title="Drive" aria-label="Drive" className="flex min-w-0 flex-1 items-center justify-center rounded-lg px-1.5 py-2 text-[11px] font-semibold text-slate-600 hover:bg-white sm:flex-none sm:px-3"><HardDrive className="h-4 w-4 shrink-0"/><span className="hidden sm:inline">Drive</span></a>
      </nav>
      <div className="flex items-center gap-2">
        <input ref={importInputRef} type="file" accept=".docx,.xlsx,.xlsm" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; if (file) void importOfficeFile(file); }} />
        <button onClick={() => importInputRef.current?.click()} className="inline-flex rounded-lg border border-[#d5e0d6] bg-white px-2.5 py-2 text-[11px] font-semibold text-[#315d42] hover:bg-[#f8faf8] sm:px-3 sm:text-xs">Importer Word / Excel</button>
        <details className="relative">
          <summary className="cursor-pointer list-none rounded-lg bg-[#193d2b] px-3 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#28583c]">+ Créer</summary>
          <div className="absolute right-0 top-full z-50 mt-2 w-52 rounded-xl border border-[#dce7dd] bg-white p-1.5 shadow-xl">
            <button onClick={() => void createItem("document")} className="block w-full rounded-lg px-3 py-2.5 text-left text-xs font-medium hover:bg-[#f1f6f2]">Document</button>
            <button onClick={() => void createItem("spreadsheet")} className="block w-full rounded-lg px-3 py-2.5 text-left text-xs font-medium hover:bg-[#f1f6f2]">Feuille de calcul</button>
            <button onClick={() => void createItem("presentation")} className="block w-full rounded-lg px-3 py-2.5 text-left text-xs font-medium hover:bg-[#f1f6f2]">Présentation</button>
          </div>
        </details>
      </div>
    </header>

    <div className="mx-auto max-w-[1600px] p-3 sm:p-6">
      {notice && <div role="status" className="mb-4 flex items-start justify-between gap-3 rounded-xl border border-[#d8e4d9] bg-white px-4 py-3 text-sm text-[#315d42]"><span>{notice}</span><button onClick={()=>setNotice("")} aria-label="Fermer" className="text-slate-400"><X className="h-4 w-4"/></button></div>}
      {!editor ? <>
        <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#a88d50]">Suite collaborative LT GROUP</p><h1 className="mt-1 text-2xl font-bold sm:text-3xl">Espace de travail</h1><p className="mt-1 text-sm text-slate-500">Créez, retrouvez et organisez vos documents professionnels.</p></div><a href="/drive" className="inline-flex items-center gap-2 rounded-xl border border-[#d5e0d6] bg-white px-4 py-2.5 text-sm font-semibold shadow-sm hover:bg-[#f8faf8]"><HardDrive className="h-4 w-4 text-[#b0924e]"/> Ouvrir LT Drive</a></div>
        <section className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <button disabled={busy} onClick={()=>void createItem("document")} className="group rounded-2xl border border-[#dce7dd] bg-white p-4 text-left shadow-sm transition hover:-translate-y-1 hover:shadow-lg"><span className="grid h-11 w-11 place-items-center rounded-xl bg-blue-50 text-blue-700"><FileText/></span><strong className="mt-3 block text-sm">Document</strong><span className="mt-1 block text-xs text-slate-500">Rédiger et mettre en forme un texte</span></button>
          <button disabled={busy} onClick={()=>void createItem("spreadsheet")} className="group rounded-2xl border border-[#dce7dd] bg-white p-4 text-left shadow-sm transition hover:-translate-y-1 hover:shadow-lg"><span className="grid h-11 w-11 place-items-center rounded-xl bg-emerald-50 text-emerald-700"><FileSpreadsheet/></span><strong className="mt-3 block text-sm">Feuille de calcul</strong><span className="mt-1 block text-xs text-slate-500">Organiser des données et calculs</span></button>
          <button disabled={busy} onClick={()=>void createItem("presentation")} className="group rounded-2xl border border-[#dce7dd] bg-white p-4 text-left shadow-sm transition hover:-translate-y-1 hover:shadow-lg"><span className="grid h-11 w-11 place-items-center rounded-xl bg-amber-50 text-amber-700"><Presentation/></span><strong className="mt-3 block text-sm">Présentation</strong><span className="mt-1 block text-xs text-slate-500">Créer des diapositives</span></button>
          <button disabled={busy} onClick={()=>void createItem("folder")} className="group rounded-2xl border border-[#dce7dd] bg-white p-4 text-left shadow-sm transition hover:-translate-y-1 hover:shadow-lg"><span className="grid h-11 w-11 place-items-center rounded-xl bg-slate-100 text-slate-700"><FolderPlus/></span><strong className="mt-3 block text-sm">Nouveau dossier</strong><span className="mt-1 block text-xs text-slate-500">Classer les éléments du travail</span></button>
        </section>
        <section className="mt-8 rounded-2xl border border-[#dce7dd] bg-white shadow-sm"><div className="flex items-center justify-between border-b border-slate-100 px-4 py-3"><div><h2 className="text-sm font-bold">Récemment utilisés</h2><p className="text-[11px] text-slate-400">Vos documents et dossiers</p></div><span className="text-xs text-slate-400">{items.length} élément(s)</span></div>
          {loading ? <div className="flex items-center gap-2 p-8 text-sm text-slate-400"><LoaderCircle className="h-4 w-4 animate-spin"/> Chargement…</div> : items.length ? <div className="divide-y divide-slate-100">{items.map(item=><div key={item.id} className="flex items-center gap-3 px-4 py-3 hover:bg-[#fafcf9]"><button onClick={()=>item.item_type==="folder"?setNotice("L'ouverture des sous-dossiers est disponible depuis LT Drive."):openItem(item)} className="flex min-w-0 flex-1 items-center gap-3 text-left">{item.item_type==="folder"?<Folder className="h-5 w-5 shrink-0 text-amber-600"/>:item.item_type==="document"?<FileText className="h-5 w-5 shrink-0 text-blue-600"/>:item.item_type==="spreadsheet"?<FileSpreadsheet className="h-5 w-5 shrink-0 text-emerald-600"/>:item.item_type==="presentation"?<Presentation className="h-5 w-5 shrink-0 text-orange-600"/>:<HardDrive className="h-5 w-5 shrink-0 text-slate-500"/>}<span className="min-w-0"><strong className="block truncate text-sm font-semibold">{item.name}</strong><span className="block text-[11px] capitalize text-slate-400">{item.item_type==="document"?"Document":item.item_type==="spreadsheet"?"Feuille de calcul":item.item_type==="presentation"?"Présentation":item.item_type==="folder"?"Dossier":"Fichier"} · {item.updated_at?new Date(item.updated_at).toLocaleDateString("fr-FR"):""}</span></span></button><button onClick={()=>void removeItem(item)} title="Supprimer" className="rounded-lg p-2 text-slate-300 hover:bg-rose-50 hover:text-rose-600"><X className="h-4 w-4"/></button></div>)}</div> : <div className="p-10 text-center"><FilePlus2 className="mx-auto h-8 w-8 text-slate-300"/><p className="mt-2 text-sm font-semibold">Aucun document pour le moment</p><p className="mt-1 text-xs text-slate-400">Créez votre premier document ou ouvrez LT Drive.</p></div>}
        </section>
      </> : <section className="overflow-hidden rounded-2xl border border-[#dce7dd] bg-white shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-3 py-2"><div className="flex min-w-0 items-center gap-2"><button onClick={()=>setEditor(null)} className="rounded-lg p-2 hover:bg-slate-100" title="Retour"><ArrowLeft className="h-4 w-4"/></button><input value={rename} disabled={editor.access === "viewer"} onChange={e=>{setRename(e.target.value);markDirty();}} className="h-9 min-w-0 max-w-[min(65vw,420px)] rounded-lg border border-transparent px-2 text-sm font-semibold outline-none focus:border-[#cbd8cc]"/><span className="inline-flex items-center gap-1 rounded-lg bg-[#f3f7f3] px-2 py-1.5 text-[10px] font-semibold text-[#315d42]" title={activeCollaborators.map(person=>person.user_email).join(", ")}><Users className="h-3.5 w-3.5"/>{activeCollaborators.length} actif(s){activeCollaborators.some(person=>person.is_editing)?" · édition":""}</span><span className={"hidden text-[10px] sm:inline "+(dirty?"text-amber-700":"text-slate-400")}>{dirty?"Modifications non enregistrées":"Synchronisation active"}</span></div><div className="flex flex-wrap items-center gap-1.5">
          {editor.access === "owner" && canManageSharing && <button onClick={()=>setSidePanel(sidePanel==="sharing"?null:"sharing")} className={"inline-flex items-center gap-1 rounded-lg border px-2.5 py-2 text-[11px] font-semibold "+(sidePanel==="sharing"?"border-[#b0924e] bg-[#faf6e9] text-[#6f5827]":"border-slate-200 text-slate-600 hover:bg-slate-50")}><Share2 className="h-3.5 w-3.5"/> Partager</button>}
          {remoteUpdate && <button onClick={()=>{openItem(remoteUpdate);setNotice("Dernière version chargée.");}} className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-2 text-[11px] font-semibold text-amber-800"><RefreshCw className="h-3.5 w-3.5"/> Charger la version récente</button>}
          <button onClick={()=>setSidePanel(sidePanel==="comments"?null:"comments")}  className={"rounded-lg border px-2.5 py-2 text-[11px] font-semibold "+(sidePanel==="comments"?"border-[#b0924e] bg-[#faf6e9] text-[#6f5827]":"border-slate-200 text-slate-600 hover:bg-slate-50")}>Commentaires</button>
          <button onClick={()=>setSidePanel(sidePanel==="history"?null:"history")} className={"rounded-lg border px-2.5 py-2 text-[11px] font-semibold "+(sidePanel==="history"?"border-[#b0924e] bg-[#faf6e9] text-[#6f5827]":"border-slate-200 text-slate-600 hover:bg-slate-50")}>Historique</button>
          <button onClick={()=>void saveEditor()} disabled={busy || editor.access === "viewer"} className="inline-flex items-center gap-2 rounded-lg bg-[#193d2b] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"><Save className="h-4 w-4"/>{busy?"Enregistrement…":editor.access === "viewer"?"Lecture seule":"Enregistrer"}</button>
        </div></div>

        {editor.item_type==="document" && <div className="mx-auto max-w-5xl p-3 sm:p-7"><div className="mb-3 flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1.5">{[{label:"Gras",icon:<Bold/>,cmd:"bold"},{label:"Italique",icon:<Italic/>,cmd:"italic"},{label:"Souligner",icon:<Underline/>,cmd:"underline"},{label:"Barré",icon:<Strikethrough/>,cmd:"strikeThrough"},{label:"Liste",icon:<List/>,cmd:"insertUnorderedList"}].map(x=><button key={x.cmd} title={x.label} onMouseDown={e=>e.preventDefault()} onClick={()=>{docRef.current?.focus();document.execCommand(x.cmd);setDocHtml(docRef.current?.innerHTML||"");}} className="rounded-lg p-2 text-slate-600 hover:bg-white hover:shadow-sm">{x.icon}</button>)}<button onClick={()=>{docRef.current?.focus();document.execCommand("formatBlock",false,"h2");}} className="rounded-lg px-2 py-2 text-xs font-bold text-slate-600 hover:bg-white">Titre</button><button onClick={()=>applyDocCommand("formatBlock","p")} className="rounded-lg px-2 py-2 text-xs text-slate-600 hover:bg-white">Paragraphe</button><button onClick={()=>applyDocCommand("insertOrderedList")} title="Liste numérotée" className="rounded-lg px-2 py-2 text-xs text-slate-600 hover:bg-white">1. Liste</button><button onClick={()=>applyDocCommand("justifyLeft")} title="Aligner à gauche" className="rounded-lg px-2 py-2 text-xs text-slate-600 hover:bg-white">←</button><button onClick={()=>applyDocCommand("justifyCenter")} title="Centrer" className="rounded-lg px-2 py-2 text-xs text-slate-600 hover:bg-white">↔</button><button onClick={()=>applyDocCommand("justifyRight")} title="Aligner à droite" className="rounded-lg px-2 py-2 text-xs text-slate-600 hover:bg-white">→</button><button onClick={insertDocTable} title="Insérer un tableau 3 × 3" className="rounded-lg px-2 py-2 text-xs font-semibold text-slate-600 hover:bg-white">Tableau</button><label title="Couleur du texte" className="flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-slate-600 hover:bg-white">A<input type="color" aria-label="Couleur du texte" defaultValue="#193126" onChange={e=>applyDocCommand("foreColor",e.target.value)} className="h-6 w-6 cursor-pointer border-0 bg-transparent p-0"/></label><label title="Surlignage" className="flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-slate-600 hover:bg-white">Surligner<input type="color" aria-label="Couleur de surlignage" defaultValue="#fff2a8" onChange={e=>applyDocCommand("hiliteColor",e.target.value)} className="h-6 w-6 cursor-pointer border-0 bg-transparent p-0"/></label></div><div className="mb-2 grid gap-2 rounded-lg border border-slate-200 bg-white p-2 sm:grid-cols-[1fr_140px_1fr]"><input value={docHeader} onChange={e=>{setDocHeader(e.target.value);markDirty();}} placeholder="En-tête du document" className="rounded border border-slate-200 px-2 py-1.5 text-xs"/><select value={docMargins} onChange={e=>{setDocMargins(e.target.value);markDirty();}} className="rounded border border-slate-200 px-2 py-1.5 text-xs"><option value="15mm">Marges étroites</option><option value="20mm">Marges modérées</option><option value="24mm">Marges normales</option><option value="30mm">Marges larges</option></select><input value={docFooter} onChange={e=>{setDocFooter(e.target.value);markDirty();}} placeholder="Pied de page du document" className="rounded border border-slate-200 px-2 py-1.5 text-xs"/></div><div ref={docRef} contentEditable={editor.access !== "viewer"} suppressContentEditableWarning onInput={()=>{setDocHtml(docRef.current?.innerHTML||"");markDirty();}} dangerouslySetInnerHTML={{__html:docHtml}} style={{ color: "#193126", caretColor: "#193126", colorScheme: "light", padding: docMargins }} className="min-h-[65vh] rounded-xl border border-slate-200 bg-white text-[15px] leading-8 text-[#193126] outline-none focus:border-[#b9cbbd] [&_h2]:mb-3 [&_h2]:mt-5 [&_h2]:text-2xl [&_h2]:font-bold [&_p]:mb-3 [&_ul]:list-disc [&_ul]:pl-6"/></div>}

        {editor.item_type==="spreadsheet" && <div className="p-3"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div className="flex flex-wrap items-center gap-1">{sheetData.map((sheet,index)=><button key={sheet.name+index} onClick={()=>selectSheet(index)} className={"rounded-lg border px-3 py-1.5 text-[11px] font-semibold "+(activeSheetIndex===index?"border-[#b0924e] bg-[#faf6e9] text-[#6f5827]":"border-slate-200 bg-white text-slate-500")}>{sheet.name}</button>)}<button disabled={editor.access === "viewer"} onClick={addSheet} className="rounded-lg border border-dashed border-slate-300 px-2.5 py-1.5 text-[11px] text-slate-500 hover:bg-slate-50">+ Feuille</button></div><button onClick={()=>void exportSpreadsheet()} className="rounded-lg border border-[#d5e0d6] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#315d42] hover:bg-[#f8faf8]">Exporter .xlsx</button></div><div className="mb-2 flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2"><span className="w-12 text-xs font-bold text-slate-500">{activeCell}</span><span className="text-slate-300">fx</span><input disabled={editor.access === "viewer"} value={grid[selectedCell.row]?.[selectedCell.col]||""} onChange={e=>{setGrid(old=>old.map((row,r)=>row.map((v,col)=>r===selectedCell.row&&col===selectedCell.col?e.target.value:v)));markDirty();}} className="min-w-0 flex-1 bg-transparent text-sm outline-none" placeholder="Valeur ou formule, ex. =SUM(A1:A5)"/></div><div className="max-h-[68vh] overflow-auto rounded-lg border border-slate-200"><table className="border-collapse text-xs"><thead className="sticky top-0 z-10 bg-slate-100"><tr><th className="sticky left-0 min-w-9 border border-slate-200 bg-slate-100 p-2"></th>{Array.from({length:10},(_,c)=><th key={c} className="min-w-28 border border-slate-200 px-2 py-2 font-semibold text-slate-500">{columnName(c)}</th>)}</tr></thead><tbody>{grid.map((row,r)=><tr key={r}><th className="sticky left-0 border border-slate-200 bg-slate-100 px-2 text-slate-500">{r+1}</th>{row.map((value,col)=><td key={col} className={"border border-slate-200 p-0 "+(activeCell===columnName(col)+(r+1)?"ring-2 ring-inset ring-[#b0924e]":"")}><input disabled={editor.access === "viewer"} aria-label={columnName(col)+(r+1)} value={value.startsWith("=")?cellValue(value,grid):value} onFocus={()=>setActiveCell(columnName(col)+(r+1))} onChange={e=>{setGrid(old=>old.map((line,ri)=>line.map((v,ci)=>ri===r&&ci===col?e.target.value:v)));markDirty();}} style={(() => { const style = sheetData[activeSheetIndex]?.cellStyles?.[r]?.[col]; const font = style?.font || {}; const fill = style?.fill || {}; const fg = (fill as Record<string, unknown>).fgColor as Record<string, unknown> | undefined; const color = fg?.argb ? "#" + String(fg.argb).slice(-6) : undefined; const fontColor = (font.color as Record<string, unknown> | undefined)?.argb; return { fontWeight: font.bold ? "bold" : undefined, fontStyle: font.italic ? "italic" : undefined, textDecoration: font.underline ? "underline" : undefined, color: typeof fontColor === "string" ? "#" + fontColor.slice(-6) : undefined, backgroundColor: color }; })()} className="h-9 w-full min-w-28 bg-transparent px-2 outline-none focus:bg-amber-50"/><span className="sr-only">{cellValue(value,grid)}</span></td>)}</tr>)}</tbody></table></div><p className="mt-2 text-[10px] text-slate-400">Formules disponibles : =SUM(A1:A5), =AVERAGE(A1:A5), =MIN(...), =MAX(...), =COUNT(...) et opérations simples entre deux cellules.</p></div>}

        {editor.item_type==="presentation" && <div className="grid min-h-[70vh] gap-3 bg-[#f4f5f3] p-3 md:grid-cols-[180px_minmax(0,1fr)]"><aside className="space-y-2">{slides.map((slide,i)=><button key={i} onClick={()=>setActiveSlide(i)} className={"w-full rounded-lg border p-2 text-left "+(activeSlide===i?"border-[#b0924e] bg-white shadow-sm":"border-slate-200 bg-white/60")}><span className="mb-1 block text-[10px] text-slate-400">Diapositive {i+1}</span><span className="block truncate text-xs font-semibold">{slide.title||"Sans titre"}</span></button>)}<button disabled={editor.access === "viewer"} onClick={()=>{setSlides(old=>[...old,{title:"Nouvelle diapositive",body:"Votre contenu"}]);setActiveSlide(slides.length);}} className="flex w-full items-center justify-center gap-1 rounded-lg border border-dashed border-slate-300 p-2 text-xs text-slate-500 hover:bg-white"><Plus className="h-3 w-3"/> Ajouter</button></aside><div className="flex min-w-0 flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-4 shadow-sm"><div className="aspect-video w-full max-w-4xl rounded-lg border border-slate-200 bg-white p-6 shadow-inner sm:p-12"><input disabled={editor.access === "viewer"} value={slides[activeSlide]?.title||""} onChange={e=>{setSlides(old=>old.map((s,i)=>i===activeSlide?{...s,title:e.target.value}:s));markDirty();}} className="w-full border-b border-transparent bg-transparent text-xl font-bold outline-none focus:border-slate-200 sm:text-3xl" placeholder="Titre de la diapositive"/><textarea disabled={editor.access === "viewer"} value={slides[activeSlide]?.body||""} onChange={e=>{setSlides(old=>old.map((s,i)=>i===activeSlide?{...s,body:e.target.value}:s));markDirty();}} className="mt-6 h-[55%] w-full resize-none bg-transparent text-sm leading-7 text-slate-600 outline-none sm:text-lg" placeholder="Ajoutez le contenu de la diapositive"/></div><div className="mt-3 flex w-full max-w-4xl justify-end"><button disabled={editor.access === "viewer"} onClick={()=>{if(slides.length>1){setSlides(old=>old.filter((_,i)=>i!==activeSlide));setActiveSlide(Math.max(0,activeSlide-1));}}} className="rounded-lg px-3 py-2 text-xs text-rose-600 hover:bg-rose-50">Supprimer la diapositive</button></div></div></div>}
        {sidePanel && <aside className="border-t border-slate-200 bg-[#fbfcfb] p-3 sm:p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div><h3 className="text-sm font-bold">{sidePanel === "comments" ? "Commentaires du document" : sidePanel === "history" ? "Historique des versions" : "Partager ce document"}</h3><p className="text-[10px] text-slate-500">{sidePanel === "comments" ? "Notes internes liées à ce document." : sidePanel === "history" ? "Les états précédents sont conservés à chaque enregistrement." : "Accès réservé aux adresses professionnelles LT GROUP."}</p></div>
            <button onClick={()=>setSidePanel(null)} aria-label="Fermer le panneau" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X className="h-4 w-4"/></button>
          </div>
          {sidePanel === "sharing" ? <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(260px,.8fr)]"><div className="space-y-2">{members.length ? members.map(member=><div key={member.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5"><div className="min-w-0"><strong className="block truncate text-xs">{member.member_email}</strong><span className="text-[10px] text-slate-400">{member.permission==="editor"?"Peut modifier":"Lecture seule"} · {new Date(member.created_at).toLocaleDateString("fr-FR")}</span></div><button onClick={()=>void revokeMember(member)} className="rounded-lg border border-rose-200 px-2.5 py-1.5 text-[10px] font-semibold text-rose-700 hover:bg-rose-50">Retirer</button></div>) : <p className="rounded-xl border border-dashed border-slate-200 p-5 text-center text-xs text-slate-400">Aucun collaborateur invité.</p>}</div><div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3"><label className="block text-[11px] font-semibold text-slate-600">Adresse professionnelle</label><input type="email" value={shareEmail} onChange={event=>setShareEmail(event.target.value)} placeholder="nom@ltgroup-ci.com" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-[#b0924e]"/><select value={sharePermission} onChange={event=>setSharePermission(event.target.value as "viewer"|"editor")} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"><option value="editor">Peut modifier</option><option value="viewer">Lecture seule</option></select><button onClick={()=>void inviteMember()} disabled={!shareEmail.trim()} className="w-full rounded-lg bg-[#193d2b] px-3 py-2.5 text-xs font-semibold text-white disabled:opacity-40">Partager le document</button><p className="text-[10px] leading-4 text-slate-400">Le destinataire doit se connecter à LT Mail avec cette adresse pour accéder au document partagé.</p></div></div> : sidePanel === "comments" ? <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(240px,.65fr)]">
            <div className="max-h-56 space-y-2 overflow-y-auto">
              {comments.length ? comments.map(comment=><article key={comment.id} className="rounded-xl border border-slate-200 bg-white p-3"><div className="flex flex-wrap items-center justify-between gap-2"><strong className="text-[11px]">{comment.author_email}</strong><time className="text-[10px] text-slate-400">{new Date(comment.created_at).toLocaleString("fr-FR")}</time></div><p className="mt-2 whitespace-pre-wrap text-xs leading-5 text-slate-700">{comment.body}</p></article>) : <p className="rounded-xl border border-dashed border-slate-200 p-5 text-center text-xs text-slate-400">Aucun commentaire pour le moment.</p>}
            </div>
            <div className="flex flex-col gap-2"><textarea value={commentDraft} onChange={event=>setCommentDraft(event.target.value)} rows={3} maxLength={4000} placeholder="Ajouter une note ou une remarque…" className="w-full resize-y rounded-xl border border-slate-200 bg-white p-3 text-xs outline-none focus:border-[#b0924e]"/><button onClick={()=>void addComment()} disabled={!commentDraft.trim()} className="self-end rounded-lg bg-[#193d2b] px-3 py-2 text-xs font-semibold text-white disabled:opacity-40">Publier le commentaire</button></div>
          </div> : <div className="max-h-56 space-y-2 overflow-y-auto">
            {versions.length ? versions.map(version=><div key={version.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5"><div><strong className="block text-xs">{version.name}</strong><span className="text-[10px] text-slate-400">{new Date(version.created_at).toLocaleString("fr-FR")} · {version.editor_email}</span></div>{editor.access !== "viewer" && <button onClick={()=>void restoreVersion(version)} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-50">Restaurer</button>}</div>) : <p className="rounded-xl border border-dashed border-slate-200 p-5 text-center text-xs text-slate-400">Aucune version antérieure. Un point de restauration sera créé au prochain enregistrement modifié.</p>}
          </div>}
        </aside>}
      </section>}
      {busy && <div role="status" aria-live="polite" className="fixed inset-0 z-[90] grid place-items-center bg-[#102b20]/25 p-4 backdrop-blur-[2px]"><div className="w-full max-w-sm rounded-2xl border border-[#dce7dd] bg-white p-5 shadow-2xl"><div className="flex items-center gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#edf4ee] text-[#28583c]"><LoaderCircle className="h-5 w-5 animate-spin"/></span><div><strong className="block text-sm text-[#193126]">LT Workspace</strong><p className="mt-0.5 text-xs text-slate-500">{progress}</p></div></div><div className="mt-4 h-1.5 overflow-hidden rounded-full bg-[#e8eee9]"><div className="h-full w-2/3 animate-pulse rounded-full bg-[#b0924e]"/></div></div></div>}
    </div>
  </main></CommShell>;
}
