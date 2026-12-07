import { useEffect, useRef, useState, type DragEvent } from "react"
import {
  FilePlusIcon,
  FolderOpenIcon,
  PanelLeftCloseIcon,
  PanelLeftIcon,
  SaveIcon,
  SearchIcon,
  SettingsIcon,
  XIcon,
} from "lucide-react"
import { editorBridge } from "@/editor/bridge"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { TooltipProvider } from "@/components/ui/tooltip"
import { WriteEditor, type WriteEditorHandle } from "@/components/write-editor"
import { cn } from "@/lib/utils"
import {
  createDocument,
  fileTitle,
  isDirty,
  isImagePath,
  loadRecent,
  loadTheme,
  prefersRaw,
  rememberRecent,
  saveTheme,
  wordCount,
  type DocumentRecord,
  type ThemeChoice,
} from "@/lib/documents"
import {
  importImage,
  isDesktop,
  listenForClose,
  listenForDrops,
  pickImage,
  pickOpen,
  pickSave,
  readBrowserImage,
  readText,
  rememberBrowserFile,
  resolveWikilink,
  setWindowTitle,
  takeLaunchPaths,
  writeText,
} from "@/lib/host"

type CloseChoice = "save" | "discard" | "cancel"
type Prompt = {
  title: string
  description: string
  allowDiscard: boolean
  settled: boolean
  resolve: (choice: CloseChoice) => void
}

const initialDocument = createDocument()
const SIDEBAR_KEY = "simple-write.sidebar"

function loadSidebarOpen() {
  try {
    const value = localStorage.getItem(SIDEBAR_KEY)
    if (value === null) return true
    return value !== "0"
  } catch {
    return true
  }
}

function saveSidebarOpen(open: boolean) {
  try {
    localStorage.setItem(SIDEBAR_KEY, open ? "1" : "0")
  } catch {
    /* ignore */
  }
}

function imageAlt(src: string) {
  if (src.startsWith("data:")) return "Image"
  const name = fileTitle(src).replace(/\.[^.]+$/, "")
  return name || "Image"
}

export default function App() {
  const [documents, setDocuments] = useState<DocumentRecord[]>([initialDocument])
  const [activeId, setActiveId] = useState(initialDocument.id)
  const [mode, setMode] = useState<"formatted" | "raw">("formatted")
  const [focus, setFocus] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(loadSidebarOpen)
  const [theme, setTheme] = useState<ThemeChoice>(loadTheme)
  const [recent, setRecent] = useState<string[]>(loadRecent)
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState("Ready")
  const [prompt, setPrompt] = useState<Prompt | null>(null)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const [linkOpen, setLinkOpen] = useState(false)
  const [linkValue, setLinkValue] = useState("https://")
  const [findOpen, setFindOpen] = useState(false)
  const [findQuery, setFindQuery] = useState("")
  const [findCursor, setFindCursor] = useState(0)
  const [findCount, setFindCount] = useState(0)
  const documentsRef = useRef(documents)
  const activeIdRef = useRef(activeId)
  const modeRef = useRef(mode)
  const editorRef = useRef<WriteEditorHandle>(null)
  const findInputRef = useRef<HTMLInputElement>(null)
  documentsRef.current = documents
  activeIdRef.current = activeId
  modeRef.current = mode

  const active = documents.find((document) => document.id === activeId) ?? documents[0]
  const dirty = active ? isDirty(active) : false
  const showSidebar = sidebarOpen && !focus

  function replaceDocument(id: string, recipe: (document: DocumentRecord) => DocumentRecord) {
    const next = documentsRef.current.map((document) => (document.id === id ? recipe(document) : document))
    documentsRef.current = next
    setDocuments(next)
  }

  function ask(title: string, description: string, allowDiscard: boolean) {
    return new Promise<CloseChoice>((resolve) => {
      setPrompt({ title, description, allowDiscard, settled: false, resolve })
    })
  }

  function finishPrompt(choice: CloseChoice) {
    setPrompt((current) => {
      if (!current || current.settled) return null
      current.settled = true
      current.resolve(choice)
      return null
    })
  }

  function toggleSidebar() {
    setSidebarOpen((open) => {
      const next = !open
      saveSidebarOpen(next)
      return next
    })
  }

  function openFind() {
    setFindOpen(true)
    setFindCursor(0)
    requestAnimationFrame(() => findInputRef.current?.focus())
  }

  async function saveDocument(id: string, saveAs = false) {
    const current = documentsRef.current.find((document) => document.id === id)
    if (!current) return false
    try {
      let path = saveAs ? null : current.path
      if (!path) {
        const chosen = await pickSave(current.path ?? "Untitled.md")
        if (!chosen) return false
        path = chosen
      }
      const latest = documentsRef.current.find((document) => document.id === id) ?? current
      await writeText(path, latest.draft)
      replaceDocument(id, (document) => ({ ...document, path, saved: document.draft }))
      if (!path.startsWith("/browser/")) setRecent((items) => rememberRecent(path, items))
      setStatus("Saved")
      setError(null)
      return true
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save the file.")
      return false
    }
  }

  async function openPaths(paths: string[]) {
    let nextActive = activeIdRef.current
    const additions: DocumentRecord[] = []
    for (const path of paths) {
      const open = documentsRef.current.find((document) => document.path === path) ?? additions.find((document) => document.path === path)
      if (open) {
        nextActive = open.id
        continue
      }
      try {
        const text = await readText(path)
        const document = createDocument(path, text)
        additions.push(document)
        nextActive = document.id
        if (!path.startsWith("/browser/")) setRecent((items) => rememberRecent(path, items))
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Could not open that file.")
      }
    }
    if (additions.length) {
      setDocuments((current) => {
        const untouched = current.length === 1 && !current[0].path && current[0].draft === "" && current[0].saved === ""
        const next = untouched ? additions : [...current, ...additions]
        documentsRef.current = next
        return next
      })
      if (additions.some((document) => prefersRaw(document.draft))) setMode("raw")
    }
    setActiveId(nextActive)
    activeIdRef.current = nextActive
  }

  function newTab() {
    const document = createDocument()
    setDocuments((current) => {
      const next = [...current, document]
      documentsRef.current = next
      return next
    })
    setActiveId(document.id)
    activeIdRef.current = document.id
    setMode("formatted")
    setError(null)
  }

  function removeTab(id: string) {
    setDocuments((current) => {
      const next = current.filter((document) => document.id !== id)
      if (!next.length) {
        const fresh = createDocument()
        activeIdRef.current = fresh.id
        setActiveId(fresh.id)
        documentsRef.current = [fresh]
        return [fresh]
      }
      if (activeIdRef.current === id) {
        const index = current.findIndex((document) => document.id === id)
        const neighbor = next[Math.max(0, index - 1)]
        activeIdRef.current = neighbor.id
        setActiveId(neighbor.id)
      }
      documentsRef.current = next
      return next
    })
  }

  async function closeTab(id: string) {
    const document = documentsRef.current.find((item) => item.id === id)
    if (!document) return true
    if (isDirty(document)) {
      setActiveId(id)
      const choice = await ask("Save changes?", `${fileTitle(document.path)} has unsaved changes.`, true)
      if (choice === "cancel") return false
      if (choice === "save") {
        const saved = await saveDocument(id)
        if (!saved) return false
      }
    }
    removeTab(id)
    return true
  }

  async function attachSources(sources: string[]) {
    const id = activeIdRef.current
    let document = documentsRef.current.find((item) => item.id === id)
    if (!document || !sources.length) return
    if (!document.path) {
      const choice = await ask("Save this document", "Images are copied beside the saved file.", false)
      if (choice !== "save") return
      const saved = await saveDocument(id)
      if (!saved) return
      document = documentsRef.current.find((item) => item.id === id)
    }
    for (const source of sources) {
      try {
        const src = document?.path ? await importImage(document.path, source) : source
        editorRef.current?.insertImage(src, imageAlt(source))
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Could not attach that image.")
      }
    }
  }

  async function chooseImage() {
    const id = activeIdRef.current
    const document = documentsRef.current.find((item) => item.id === id)
    if (document && !document.path) {
      const choice = await ask("Save this document", "Images are copied beside the saved file.", false)
      if (choice !== "save") return
      const saved = await saveDocument(id)
      if (!saved) return
    }
    const source = await pickImage()
    if (source) await attachSources([source])
  }

  async function openLinked(target: string) {
    const document = documentsRef.current.find((item) => item.id === activeIdRef.current)
    if (!document?.path) {
      setError("Save the document before opening a linked note.")
      return
    }
    try {
      const resolved = await resolveWikilink(document.path, target)
      if (!resolved) {
        setError(`No file named ${target} beside this document.`)
        return
      }
      await openPaths([resolved])
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not open that linked note.")
    }
  }

  async function openFromPicker() {
    const selected = await pickOpen()
    if (selected?.length) await openPaths(selected)
  }

  editorBridge.documentPath = active?.path ?? null
  editorBridge.requestImage = () => {
    void chooseImage()
  }
  editorBridge.openWiki = (target) => {
    void openLinked(target)
  }

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)")
    const apply = () => {
      const dark = theme === "dark" || (theme === "system" && media.matches)
      document.documentElement.classList.toggle("dark", dark)
    }
    apply()
    saveTheme(theme)
    media.addEventListener("change", apply)
    return () => media.removeEventListener("change", apply)
  }, [theme])

  useEffect(() => {
    const title = `${active && isDirty(active) ? "• " : ""}${fileTitle(active?.path ?? null)} — Simple Write`
    void setWindowTitle(title)
  }, [active])

  useEffect(() => {
    void takeLaunchPaths().then((paths) => {
      if (paths.length) void openPaths(paths)
    })
    let dropUnlisten = () => {}
    let closeUnlisten = () => {}
    void listenForDrops((paths) => {
      const images = paths.filter(isImagePath)
      const files = paths.filter((path) => !isImagePath(path))
      if (files.length) void openPaths(files)
      if (images.length) void attachSources(images)
    }).then((unlisten) => {
      dropUnlisten = unlisten
    })
    void listenForClose(async () => {
      for (const document of documentsRef.current.filter(isDirty)) {
        setActiveId(document.id)
        const choice = await ask("Save changes?", `${fileTitle(document.path)} has unsaved changes.`, true)
        if (choice === "cancel") return false
        if (choice === "save") {
          const saved = await saveDocument(document.id)
          if (!saved) return false
        }
      }
      return true
    }).then((unlisten) => {
      closeUnlisten = unlisten
    })
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (documentsRef.current.some(isDirty)) {
        event.preventDefault()
        event.returnValue = ""
      }
    }
    window.addEventListener("beforeunload", onBeforeUnload)
    return () => {
      dropUnlisten()
      closeUnlisten()
      window.removeEventListener("beforeunload", onBeforeUnload)
    }
    // Mount-only listeners keep the latest documents through refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "F1") {
        event.preventDefault()
        setShortcutsOpen(true)
        return
      }
      const mod = event.metaKey || event.ctrlKey
      if (!mod) return
      const key = event.key.toLowerCase()
      if (key === "n") {
        event.preventDefault()
        newTab()
      } else if (key === "o") {
        event.preventDefault()
        void openFromPicker()
      } else if (key === "s" && event.shiftKey) {
        event.preventDefault()
        void saveDocument(activeIdRef.current, true)
      } else if (key === "s") {
        event.preventDefault()
        void saveDocument(activeIdRef.current)
      } else if (key === "w") {
        event.preventDefault()
        void closeTab(activeIdRef.current)
      } else if (key === "f") {
        event.preventDefault()
        openFind()
      } else if (key === "b" && event.shiftKey) {
        event.preventDefault()
        if (!focus) toggleSidebar()
      } else if (key === "m" && event.shiftKey) {
        event.preventDefault()
        setMode((current) => (current === "formatted" ? "raw" : "formatted"))
      } else if (key === "enter" && event.shiftKey) {
        event.preventDefault()
        setFocus((current) => !current)
      } else if (event.key === "Tab") {
        event.preventDefault()
        const items = documentsRef.current
        const index = items.findIndex((document) => document.id === activeIdRef.current)
        const next = items[(index + 1) % items.length]
        if (next) setActiveId(next.id)
      } else if (key === "k") {
        event.preventDefault()
        setLinkOpen(true)
      } else if ((key === "b" || key === "i") && modeRef.current === "raw") {
        event.preventDefault()
        editorRef.current?.wrap(key === "b" ? "**" : "*")
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
    // Keyboard actions read the latest documents through refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus])

  async function onBrowserDrop(event: DragEvent) {
    if (isDesktop()) return
    event.preventDefault()
    const files = [...event.dataTransfer.files]
    const texts: string[] = []
    const images: string[] = []
    for (const file of files) {
      if (file.type.startsWith("image/")) images.push(await readBrowserImage(file))
      else texts.push(await rememberBrowserFile(file))
    }
    if (texts.length) await openPaths(texts)
    if (images.length) await attachSources(images)
  }

  const statusLabel =
    status === "Saved" && !dirty ? "Saved" : dirty ? "Unsaved" : "No changes"

  return (
    <TooltipProvider>
      <div
        className="flex h-svh bg-[var(--ag-bg-shell)] text-[var(--ag-text-primary)]"
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => void onBrowserDrop(event)}
      >
        {showSidebar ? (
          <aside className="flex w-[252px] shrink-0 flex-col justify-between px-3 pt-2 pb-3">
            <div className="flex min-h-0 flex-1 flex-col gap-3">
              <div className="flex items-center gap-3 pl-1">
                <img src="/images/logo.png" alt="Simple Write" className="size-[18px] object-cover" />
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Collapse sidebar"
                  className="size-4 p-0 text-[var(--ag-text-secondary)] hover:bg-transparent hover:text-[var(--ag-text-primary)]"
                  onClick={toggleSidebar}
                >
                  <PanelLeftCloseIcon className="size-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Find"
                  aria-pressed={findOpen}
                  className="size-4 p-0 text-[var(--ag-text-secondary)] hover:bg-transparent hover:text-[var(--ag-text-primary)]"
                  onClick={() => {
                    if (findOpen) setFindOpen(false)
                    else openFind()
                  }}
                >
                  <SearchIcon className="size-4" />
                </Button>
              </div>

              <div className="flex flex-col gap-2">
                <Button variant="secondary" className="h-[38px] w-full justify-center" onClick={newTab}>
                  <FilePlusIcon data-icon="inline-start" className="size-4" />
                  New Document
                </Button>
                <Button variant="ghost" size="sm" className="h-8 w-full justify-start px-2.5" onClick={() => void openFromPicker()}>
                  <FolderOpenIcon data-icon="inline-start" className="size-4" />
                  Open…
                </Button>
              </div>

              <ScrollArea className="min-h-0 flex-1">
                <div className="flex flex-col gap-4 pr-1">
                  <div className="flex flex-col gap-0.5" role="tablist" aria-label="Open documents">
                    <p className="px-2.5 pb-1 text-[12px] font-medium tracking-[0.1px] text-[var(--ag-text-muted)]">
                      Open
                    </p>
                    {documents.map((document) => {
                      const title = fileTitle(document.path)
                      const selected = document.id === active.id
                      const documentDirty = isDirty(document)
                      return (
                        <div
                          key={document.id}
                          className={cn(
                            "group relative flex h-9 items-center gap-2.5 rounded-[8px] px-2.5",
                            selected
                              ? "ag-nav-active text-[var(--ag-text-primary)]"
                              : "text-[var(--ag-text-secondary)] hover:bg-[var(--ag-bg-control-subtle)] hover:text-[var(--ag-text-primary)]",
                          )}
                        >
                          <button
                            type="button"
                            role="tab"
                            aria-selected={selected}
                            className="flex min-w-0 flex-1 items-center gap-2 text-left text-[13px] font-medium outline-none"
                            onClick={() => setActiveId(document.id)}
                          >
                            <span
                              className={cn(
                                "size-1.5 shrink-0 rounded-full",
                                documentDirty ? "bg-[var(--ag-accent-primary)]" : "bg-transparent",
                              )}
                              aria-hidden={!documentDirty}
                            />
                            <span className="truncate">{title}</span>
                          </button>
                          <Button
                            variant="ghost"
                            size="icon-xs"
                            className={cn(
                              "size-5 shrink-0 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100",
                              selected && "opacity-70",
                            )}
                            aria-label={`Close ${title}`}
                            onClick={() => void closeTab(document.id)}
                          >
                            <XIcon className="size-3" />
                          </Button>
                        </div>
                      )
                    })}
                  </div>

                  <div className="flex flex-col gap-0.5">
                    <p className="px-2.5 pb-1 text-[12px] font-medium tracking-[0.1px] text-[var(--ag-text-muted)]">
                      Recent
                    </p>
                    {recent.length ? (
                      recent.map((path) => (
                        <button
                          key={path}
                          type="button"
                          title={path}
                          className="truncate rounded-[8px] px-2.5 py-2 text-left text-[13px] text-[var(--ag-text-secondary)] hover:bg-[var(--ag-bg-control-subtle)] hover:text-[var(--ag-text-primary)]"
                          onClick={() => void openPaths([path])}
                        >
                          {fileTitle(path)}
                        </button>
                      ))
                    ) : (
                      <p className="px-2.5 py-2 text-[12px] text-[var(--ag-text-muted)]">No recent files</p>
                    )}
                  </div>
                </div>
              </ScrollArea>
            </div>

            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-[18px] justify-start gap-2.5 px-2.5 text-[13px] font-medium text-[var(--ag-text-primary)] hover:bg-transparent"
                  >
                    <SettingsIcon className="size-4" />
                    Settings
                  </Button>
                }
              />
              <DropdownMenuContent align="start" side="top" className="w-64 min-w-64">
                <DropdownMenuItem onClick={() => void saveDocument(active.id, true)}>Save As</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                  <DropdownMenuLabel>Theme</DropdownMenuLabel>
                  <DropdownMenuRadioGroup value={theme} onValueChange={(value) => setTheme(value as ThemeChoice)}>
                    <DropdownMenuRadioItem value="system">System</DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="light">Light</DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="dark">Dark</DropdownMenuRadioItem>
                  </DropdownMenuRadioGroup>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => setFocus(true)}>Focus mode</DropdownMenuItem>
                <DropdownMenuItem onClick={() => setShortcutsOpen(true)}>Keyboard shortcuts</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </aside>
        ) : null}

        <div
          className={cn(
            "flex min-w-0 flex-1 flex-col",
            focus ? "p-0" : showSidebar ? "py-2.5 pr-2.5" : "p-2.5",
          )}
        >
          <div
            className={cn(
              "flex min-h-0 flex-1 flex-col overflow-hidden border border-[var(--ag-border-canvas)] bg-[var(--ag-bg-canvas)]",
              focus ? "rounded-none border-0" : "rounded-[16px]",
            )}
          >
            {focus ? (
              <div className="flex justify-end px-4 py-3">
                <Button variant="secondary" size="sm" onClick={() => setFocus(false)}>
                  Exit focus
                </Button>
              </div>
            ) : (
              <header className="flex flex-col gap-3 px-7 pt-[22px]">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex min-w-0 items-center gap-2.5">
                    {!showSidebar ? (
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Expand sidebar"
                        className="size-7 shrink-0 text-[var(--ag-text-secondary)]"
                        onClick={toggleSidebar}
                      >
                        <PanelLeftIcon className="size-4" />
                      </Button>
                    ) : null}
                    <h1 className="truncate text-[20px] leading-[26px] font-semibold tracking-[-0.3px] text-[var(--ag-text-primary)]">
                      {fileTitle(active.path)}
                    </h1>
                    <Badge variant="default">{statusLabel}</Badge>
                  </div>
                  <div className="flex shrink-0 items-center gap-2.5">
                    <ToggleGroup
                      aria-label="Editor mode"
                      size="sm"
                      value={[mode]}
                      onValueChange={(value) => {
                        const next = value.at(-1)
                        if (next === "formatted" || next === "raw") setMode(next)
                      }}
                    >
                      <ToggleGroupItem value="formatted">Formatted</ToggleGroupItem>
                      <ToggleGroupItem value="raw">Markdown</ToggleGroupItem>
                    </ToggleGroup>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-pressed={findOpen}
                      className={findOpen ? "bg-[var(--ag-bg-control-subtle)]" : undefined}
                      onClick={() => {
                        if (findOpen) setFindOpen(false)
                        else openFind()
                      }}
                    >
                      Find
                    </Button>
                    <Button className="h-[38px] min-w-[110px]" onClick={() => void saveDocument(active.id)}>
                      <SaveIcon data-icon="inline-start" className="size-4" />
                      Save
                    </Button>
                  </div>
                </div>

                {findOpen ? (
                  <div className="flex items-center gap-2 pb-1">
                    <div className="flex min-w-0 flex-1 items-center gap-2 rounded-[8px] bg-[var(--ag-bg-input)] px-2.5">
                      <SearchIcon className="size-3.5 shrink-0 text-[var(--ag-text-muted)]" />
                      <Input
                        ref={findInputRef}
                        aria-label="Find"
                        value={findQuery}
                        className="h-[34px] border-0 bg-transparent px-0 shadow-none focus-visible:border-0 focus-visible:ring-0"
                        placeholder="Search in document…"
                        onChange={(event) => {
                          setFindQuery(event.target.value)
                          setFindCursor(0)
                        }}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") {
                            event.preventDefault()
                            setFindCursor((cursor) => cursor + (event.shiftKey ? -1 : 1))
                          }
                          if (event.key === "Escape") setFindOpen(false)
                        }}
                      />
                    </div>
                    <span className="font-mono text-[12px] text-[var(--ag-text-muted)]">{findCount}</span>
                    <Button variant="ghost" size="sm" onClick={() => setFindCursor((cursor) => cursor - 1)}>
                      Previous
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setFindCursor((cursor) => cursor + 1)}>
                      Next
                    </Button>
                  </div>
                ) : null}
              </header>
            )}

            {error ? (
              <Alert variant="destructive" className="mx-7 mt-3">
                <AlertTitle>Something went wrong</AlertTitle>
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            ) : null}

            <main className="min-h-0 flex-1 overflow-auto px-7 py-4">
              <WriteEditor
                key={active.id}
                ref={editorRef}
                draft={active.draft}
                mode={mode}
                find={{ open: findOpen, query: findQuery, cursor: findCursor }}
                onDraft={(draft) => replaceDocument(active.id, (document) => ({ ...document, draft }))}
                onFindCount={setFindCount}
              />
            </main>

            {focus ? null : (
              <footer className="flex items-center gap-3 border-t border-[var(--ag-border-subtle)] px-7 py-3 font-mono text-[12px] leading-4 text-[var(--ag-text-muted)]">
                <span className="min-w-0 flex-1 truncate">{active.path ?? "Not saved yet"}</span>
                <span aria-live="polite">{status === "Saved" && !dirty ? "Saved" : dirty ? "Unsaved changes" : "No changes"}</span>
                <span>{wordCount(active.draft)} words</span>
              </footer>
            )}
          </div>
        </div>

        <Dialog open={prompt !== null} onOpenChange={(open) => { if (!open) finishPrompt("cancel") }}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{prompt?.title ?? "Save changes?"}</DialogTitle>
              <DialogDescription>{prompt?.description}</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="ghost" onClick={() => finishPrompt("cancel")}>Cancel</Button>
              {prompt?.allowDiscard ? (
                <Button variant="destructive" onClick={() => finishPrompt("discard")}>Discard</Button>
              ) : null}
              <Button onClick={() => finishPrompt("save")}>Save</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={linkOpen} onOpenChange={setLinkOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add a link</DialogTitle>
              <DialogDescription>The selected text becomes a link. Leave the address empty to remove it.</DialogDescription>
            </DialogHeader>
            <Input aria-label="Link address" value={linkValue} onChange={(event) => setLinkValue(event.target.value)} />
            <DialogFooter>
              <Button
                onClick={() => {
                  editorRef.current?.applyLink(linkValue.trim())
                  setLinkOpen(false)
                }}
              >
                Apply
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={shortcutsOpen} onOpenChange={setShortcutsOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Keyboard shortcuts</DialogTitle>
              <DialogDescription>File commands follow the usual text editor keys.</DialogDescription>
            </DialogHeader>
            <ul className="flex flex-col gap-2 font-mono text-[12px] text-[var(--ag-text-secondary)]">
              <li>New: Ctrl+N</li>
              <li>Open: Ctrl+O</li>
              <li>Save: Ctrl+S</li>
              <li>Save As: Ctrl+Shift+S</li>
              <li>Close: Ctrl+W</li>
              <li>Find: Ctrl+F</li>
              <li>Toggle sidebar: Ctrl+Shift+B</li>
              <li>Next tab: Ctrl+Tab</li>
              <li>Markdown: Ctrl+Shift+M</li>
              <li>Focus mode: Ctrl+Shift+Enter</li>
              <li>Bold, italic, link: Ctrl+B, Ctrl+I, Ctrl+K</li>
              <li>Indent: Tab inserts four spaces. In a list, Tab nests the item.</li>
            </ul>
          </DialogContent>
        </Dialog>
      </div>
    </TooltipProvider>
  )
}
