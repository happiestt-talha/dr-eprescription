"use client"

import * as React from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { ArrowDown, ArrowUp, ChevronsUpDown, SearchX } from "lucide-react"
import { Spinner } from "@/components/ui/spinner"
import { cn, scrollBehavior } from "@/lib/utils"
import { SearchInput } from "@/components/ui/search-input"
import { DensityToggle } from "@/components/ui/density-toggle"
import { Highlight, HighlightProvider } from "@/components/ui/highlight"
import { ListStatus, Pagination } from "@/components/ui/pagination"
import { EmptyState } from "@/components/ui/empty-state"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { listStateFrom, DEFAULT_PAGE_SIZE, filterRows, paginate, parsePageSize, parseSort, sortRows } from "@/lib/list-state"

const SERVER_DEBOUNCE_MS = 300

// Wording of the two directions in the phones' "Sort by" menu.
const SORT_WORDS = {
  text: [": A to Z", ": Z to A"],
  number: [": lowest first", ": highest first"],
  date: [": oldest first", ": newest first"],
  group: ["", " (reversed)"],
}
const sortLabel = (col) => col.sort.label ?? col.header

/**
 * The app's one list/table: search, filters, sorting and pagination over rows the page
 * already loaded, all in the browser (instant, no requests). Rows come from a
 * loader in lib/lists.js: plain display strings plus `searchText`.
 *
 * columns: [{ key, header, cell?(row), className?, mobile?: "title" | "subtitle" | "badge" | "hidden", sort? }]
 *   (no `cell` = show row[key]; `mobile` places the column in the phone card)
 *   Custom cells wrap searchable text in <Highlight text>, so matches are marked.
 *   `sort` makes the column sortable: { by?, type?, label? } where `by` is the
 *   row's raw value (defaults to `key`), `type` is text, number, date or group,
 *   and `label` replaces `header` in the phones' menu.
 * Row clicks: put `data-row-open` on the row's main link or button and a click
 *   anywhere on the row clicks it. `data-row-ignore` marks an area that doesn't.
 * filters: [{ key, label, options: [{ value, label }], value?(row) }] ("" = all)
 * actions(row): buttons/links for the row (table's last column, card footer)
 * toolbar: extra controls next to the search box (tabs, buttons)
 *
 * State (q, page, size, sort and filters) is kept in the URL with replaceState, so
 * refresh, back and shared links restore the view without a server request.
 *
 * Fallback for very large tables: `server={{ total, page, pageSize, query, sort, sortable }}`
 * when the loader couldn't send every row. Then search, sorting and paging go
 * through the URL (?q=&sort=&page=) and the server, and `rows` is just the current page.
 */
export function DataList({
  rows,
  columns,
  actions,
  filters = [],
  toolbar,
  empty,
  searchPlaceholder = "Search",
  noun = "rows",
  defaultPageSize = DEFAULT_PAGE_SIZE,
  initial = {},
  server,
  className,
  rowClassName,
}) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  // Server mode: URLs keep the page's other params (e.g. ?view=past).
  const serverHref = (changes) => {
    const params = new URLSearchParams(searchParams.toString())
    for (const [k, v] of Object.entries(changes)) (v && !(k === "page" && Number(v) <= 1) ? params.set(k, String(v)) : params.delete(k))
    return `${pathname}${params.toString() ? `?${params}` : ""}`
  }
  const topRef = React.useRef(null)
  const rowsRef = React.useRef(null)
  // A brief fade when the rows change as a set (filter, page, page size), never
  // while typing. Played on the existing element, so no row is rebuilt.
  const fadeRows = () => rowsRef.current?.animate([{ opacity: 0.4 }, { opacity: 1 }], { duration: 180, easing: "ease-out" })
  // After Back, the router may bring an older copy of the page: the address is right.
  const [start] = React.useState(() => (server ? initial : { ...initial, ...listStateFrom(Object.fromEntries(searchParams), filters.map((f) => f.key)) }))
  const [query, setQuery] = React.useState(start.q ?? "")
  const [page, setPage] = React.useState(Number(start.page) || 1)
  const [pageSize, setPageSize] = React.useState(parsePageSize(start.size ?? defaultPageSize))
  const [active, setActive] = React.useState(() => Object.fromEntries(filters.map((f) => [f.key, start[f.key] ?? ""])))
  const [chosenSort, setChosenSort] = React.useState(start.sort ?? "")
  const [isPending, startTransition] = React.useTransition()

  // Big lists only sort by the columns their loader allows.
  const shownColumns = server ? columns.map((c) => (c.sort && !server.sortable?.includes(c.key) ? { ...c, sort: undefined } : c)) : columns
  const sortCol = shownColumns.find((c) => c.sort && c.key === parseSort(chosenSort)?.key)
  const sort = sortCol ? chosenSort : "" // an unknown value in the URL is ignored
  const sortField = sortCol ? sortCol.sort.by ?? sortCol.key : null
  const sortDir = parseSort(sort)?.dir

  // ---- in-browser mode ----
  const filtered = React.useMemo(
    () => (server ? rows : filterRows(rows, { query, filters: active, filterDefs: filters })),
    [rows, query, active, filters, server]
  )
  const sorted = React.useMemo(() => (sortField && !server ? sortRows(filtered, sortField, sortDir) : filtered), [filtered, sortField, sortDir, server])
  const view = server
    ? {
        rows,
        page: server.page,
        lastPage: Math.max(1, Math.ceil(server.total / server.pageSize)),
        total: server.total,
        from: server.total ? (server.page - 1) * server.pageSize + 1 : 0,
        to: Math.min(server.page * server.pageSize, server.total),
      }
    : paginate(sorted, page, pageSize)

  // Keep the URL in step (no navigation, no request).
  React.useEffect(() => {
    if (server) return
    const params = new URLSearchParams(window.location.search)
    const set = (k, v, fallback = "") => (v && String(v) !== String(fallback) ? params.set(k, v) : params.delete(k))
    set("q", query.trim())
    set("page", view.page, 1)
    set("size", pageSize, defaultPageSize)
    set("sort", sort)
    for (const f of filters) set(f.key, active[f.key])
    const next = `${pathname}${params.toString() ? `?${params}` : ""}`
    if (next !== `${window.location.pathname}${window.location.search}`) window.history.replaceState(window.history.state, "", next)
    // `rows`: after a save the router puts its own address back.
  }, [server, rows, query, view.page, pageSize, sort, active, filters, pathname, defaultPageSize])

  // ---- server fallback: debounced ?q=, immediate ?sort= ----
  React.useEffect(() => {
    if (!server) return
    const q = query.trim()
    const sortChanged = sort !== (server.sort ?? "")
    if (q === (server.query ?? "") && !sortChanged) return
    const timer = setTimeout(() => {
      startTransition(() => router.replace(serverHref({ q, sort, page: 1 }), { scroll: false }))
    }, sortChanged ? 0 : SERVER_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [server, query, sort])

  function goTo(p) {
    fadeRows()
    setPage(p)
    // Bring the top of the list into view when paging from the bottom.
    const top = topRef.current
    if (top && top.getBoundingClientRect().top < 0) top.scrollIntoView({ block: "start", behavior: scrollBehavior() })
  }

  function changeSort(next) {
    fadeRows()
    setChosenSort(next)
    setPage(1)
  }

  const sortItems = { "": "Sort by: usual order" }
  for (const c of shownColumns) {
    if (!c.sort) continue
    const [up, down] = SORT_WORDS[c.sort.type ?? "text"]
    sortItems[c.key] = `${sortLabel(c)}${up}`
    sortItems[`-${c.key}`] = `${sortLabel(c)}${down}`
  }

  const searching = Boolean(query.trim() || server?.query) || Object.values(active).some(Boolean)
  const totalRows = server ? server.total : rows.length

  // Nothing at all (not a search miss): the list's own empty state.
  if (!totalRows && !searching) {
    return (
      <div className={className}>
        {toolbar ? <div className="mb-4 flex flex-wrap items-center justify-end gap-2">{toolbar}</div> : null}
        <EmptyState {...empty} />
      </div>
    )
  }

  return (
    <div ref={topRef} tabIndex={-1} className={cn("min-w-0 scroll-mt-4 outline-none md:scroll-mt-20", className)}>
      <ListStatus text={view.total ? `Showing ${view.from} to ${view.to} of ${view.total} ${noun}` : `No ${noun} match`} />
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center lg:max-w-2xl">
          <div className="flex w-full items-center gap-2 sm:max-w-sm">
            <SearchInput
              value={query}
              onValueChange={(v) => {
                setQuery(v)
                setPage(1)
              }}
              placeholder={searchPlaceholder}
            />
            <DensityToggle />
            {isPending ? <Spinner label="Loading" className="text-muted-foreground" /> : null}
          </div>
          {!server &&
            filters.map((f) => {
              const items = { "": `All ${f.label.toLowerCase()}`, ...Object.fromEntries(f.options.map((o) => [o.value, o.label])) }
              return (
                <Select
                  key={f.key}
                  value={active[f.key]}
                  onValueChange={(v) => {
                    fadeRows()
                    setActive((prev) => ({ ...prev, [f.key]: v ?? "" }))
                    setPage(1)
                  }}
                  items={items}>
                  <SelectTrigger aria-label={f.label} className={cn("h-11 w-full sm:w-44 md:h-9", active[f.key] && "border-primary/60 bg-primary/5")}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">{items[""]}</SelectItem>
                    {f.options.map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )
            })}
          {/* Phones show cards, which have no headings to click. */}
          {Object.keys(sortItems).length > 1 ? (
            <Select value={sort} onValueChange={(v) => changeSort(v ?? "")} items={sortItems}>
              <SelectTrigger aria-label="Sort by" className={cn("h-11 w-full sm:w-44 md:hidden", sort && "border-primary/60 bg-primary/5")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(sortItems).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {value ? label : "Usual order"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null}
        </div>
        {toolbar ? <div className="flex flex-wrap items-center gap-2">{toolbar}</div> : null}
      </div>

      {view.total === 0 ? (
        <EmptyState
          icon={SearchX}
          title={query.trim() ? `No ${noun} match “${query.trim()}”` : `No ${noun} match these filters`}
          action={
            <button
              type="button"
              onClick={() => {
                topRef.current?.focus({ preventScroll: true }) // this button goes away
                setQuery("")
                setActive(Object.fromEntries(filters.map((f) => [f.key, ""])))
                setPage(1)
              }}
              className="text-xs font-medium text-primary underline-offset-2 hover:underline max-md:min-h-11">
              Clear search and filters
            </button>
          }
        />
      ) : (
        <div className={cn("transition-opacity", isPending && "opacity-60")}>
          <div ref={rowsRef}>
            <DataListRows
              rows={view.rows}
              columns={shownColumns}
              actions={actions}
              rowClassName={rowClassName}
              query={server ? server.query : query}
              sort={sort}
              onSortChange={changeSort}
            />
          </div>

          <Pagination
            page={view.page}
            lastPage={view.lastPage}
            from={view.from}
            to={view.to}
            total={view.total}
            unfilteredTotal={server ? undefined : rows.length}
            pageSize={server ? server.pageSize : pageSize}
            noun={noun}
            onPageChange={goTo}
            onPageSizeChange={
              server
                ? undefined
                : (n) => {
                    fadeRows()
                    setPageSize(n)
                    setPage(1)
                  }
            }
            hrefFor={server ? (p) => serverHref({ q: server.query, sort: server.sort, page: p }) : undefined}
          />
        </div>
      )}
    </div>
  )
}

const CONTROLS = "a, button, input, select, textarea, label, summary, [role=button], [role=switch], [role=combobox], [data-row-actions], [data-row-ignore]"

/** The link or button a click on this row stands for, or null if the click means something else. */
function rowTarget(event) {
  const row = event.currentTarget
  // Clicks in a dialog or menu opened from the row reach it through React, not the page.
  if (event.defaultPrevented || !row.contains(event.target) || event.target.closest(CONTROLS)) return null
  return row.querySelector("[data-row-open]")
}

/** Clicks the row's own link, so new tabs, the leave warning and loading feedback behave as they do for the link. */
function openRow(event) {
  const target = rowTarget(event)
  if (!target) return
  const selection = window.getSelection()
  if (selection && !selection.isCollapsed && selection.containsNode(event.currentTarget, true)) return // selecting text
  // Only links have a "new tab".
  const newTab = event.type === "auxclick"
  if (newTab && (event.button !== 1 || target.tagName !== "A")) return
  if (target.tagName !== "A") target.focus({ preventScroll: true }) // focus returns here when its dialog closes
  target.dispatchEvent(
    new MouseEvent("click", {
      bubbles: true,
      cancelable: true,
      view: window,
      ctrlKey: newTab || event.ctrlKey,
      metaKey: newTab || event.metaKey,
      shiftKey: event.shiftKey,
    })
  )
}

const rowEvents = {
  onClick: openRow,
  onAuxClick: openRow,
  // Middle button: open a tab instead of starting the browser's autoscroll.
  onMouseDown: (event) => {
    if (event.button === 1 && rowTarget(event)?.tagName === "A") event.preventDefault()
  },
}

/** A column heading that sorts: up, down, then back to the usual order. */
function SortButton({ col, sort, onSortChange }) {
  const dir = parseSort(sort)?.key === col.key ? parseSort(sort).dir : null
  const next = dir === "asc" ? `-${col.key}` : dir === "desc" ? "" : col.key
  const Icon = dir === "asc" ? ArrowUp : dir === "desc" ? ArrowDown : ChevronsUpDown
  return (
    <button
      type="button"
      onClick={() => onSortChange(next)}
      title={dir === "desc" ? "Back to the usual order" : `Sort by ${sortLabel(col).toLowerCase()}`}
      className={cn(
        "group/sort -mx-1.5 inline-flex h-7 items-center gap-1 rounded-md px-1.5 font-sans outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
        dir && "text-foreground"
      )}>
      {col.header}
      <Icon
        aria-hidden="true"
        className={cn("size-3.5 transition-opacity", !dir && "opacity-40 group-hover/sort:opacity-100 group-focus-visible/sort:opacity-100")}
      />
    </button>
  )
}

/**
 * True while the table is wider than the space it has. Only then does it get
 * its own sideways scrolling, because a scrolling box stops the headings from
 * sticking to the page.
 */
function useTooWide() {
  const boxRef = React.useRef(null)
  const [tooWide, setTooWide] = React.useState(true)
  React.useEffect(() => {
    const box = boxRef.current
    const table = box?.querySelector("table")
    if (!table) return
    const observer = new ResizeObserver(() => {
      // Hidden on phones, where both are 0.
      if (box.clientWidth) setTooWide(table.offsetWidth > box.clientWidth + 1)
    })
    observer.observe(box)
    observer.observe(table)
    return () => observer.disconnect()
  }, [])
  return [boxRef, tooWide]
}

/**
 * The rows of a list: cards on phones, a table from md up. Used by DataList,
 * and directly by lists that page on the server (the audit log), so every
 * list in the app looks the same. Same `columns`/`actions` shape as DataList.
 * `query` marks search matches; headings sort only when `onSortChange` is given.
 */
export function DataListRows({ rows, columns, actions, rowClassName, query = "", sort = "", onSortChange }) {
  const [boxRef, tooWide] = useTooWide()
  const titleCol = columns.find((c) => c.mobile === "title") ?? columns[0]
  const subtitleCols = columns.filter((c) => c.mobile === "subtitle")
  const badgeCols = columns.filter((c) => c.mobile === "badge")
  const detailCols = columns.filter((c) => c !== titleCol && !c.mobile)
  const cell = (col, row) => (col.cell ? col.cell(row) : row[col.key] ? <Highlight text={row[col.key]} /> : row[col.key])
  const sorted = parseSort(sort)

  return (
    <HighlightProvider value={query}>
      {/* Phones: cards */}
      <ul className="space-y-3 md:hidden">
        {rows.map((row) => (
          <li key={row.id} {...rowEvents} className={cn("space-y-3 rounded-lg border bg-card p-4 has-[[data-row-open]]:cursor-pointer", rowClassName?.(row))}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="truncate font-medium text-foreground">{cell(titleCol, row)}</div>
                {subtitleCols.map((c) => (
                  <div key={c.key} className="mt-0.5 truncate text-xs text-muted-foreground">
                    {cell(c, row)}
                  </div>
                ))}
              </div>
              {badgeCols.length ? <div className="flex shrink-0 flex-col items-end gap-1">{badgeCols.map((c) => <React.Fragment key={c.key}>{cell(c, row)}</React.Fragment>)}</div> : null}
            </div>
            {detailCols.length ? (
              <dl className="space-y-1.5 text-xs">
                {detailCols.map((c) => (
                  <div key={c.key} className="flex items-start justify-between gap-3">
                    <dt className="shrink-0 text-muted-foreground">{c.header}</dt>
                    <dd className="min-w-0 text-right font-medium text-foreground">{cell(c, row) || "—"}</dd>
                  </div>
                ))}
              </dl>
            ) : null}
            {actions ? <div data-row-actions className="flex cursor-default flex-wrap gap-2 border-t pt-3 [&>*]:flex-1">{actions(row)}</div> : null}
          </li>
        ))}
      </ul>

      {/* Tablets and up: table */}
      <div ref={boxRef} data-list-table data-fits={!tooWide || undefined} className={cn("hidden overflow-clip rounded-lg border bg-card md:block", !tooWide && "[&>[data-slot=table-container]]:overflow-visible")}>
        <Table className="w-full">
          <TableHeader className="[&_tr]:border-b-0">
            <TableRow className="hover:bg-transparent">
              {columns.map((c) => (
                <TableHead
                  key={c.key}
                  className={c.className}
                  aria-sort={c.sort && onSortChange ? (sorted?.key === c.key ? (sorted.dir === "asc" ? "ascending" : "descending") : "none") : undefined}>
                  {c.sort && onSortChange ? <SortButton col={c} sort={sort} onSortChange={onSortChange} /> : c.header}
                </TableHead>
              ))}
              {actions ? <TableHead className="text-right"><span className="sr-only">Actions</span></TableHead> : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow
                key={row.id}
                {...rowEvents}
                className={cn(
                  // scroll-mt: a focused control never hides under the headings.
                  "transition-colors hover:bg-muted/30 has-[[data-row-open]]:cursor-pointer has-[[data-row-open]]:hover:bg-muted/50 [&_:is(a,button)]:scroll-mt-28",
                  rowClassName?.(row)
                )}>
                {columns.map((c) => (
                  <TableCell key={c.key} className={c.className}>
                    {cell(c, row)}
                  </TableCell>
                ))}
                {actions ? (
                  <TableCell data-row-actions className="cursor-default text-right">
                    <div className="flex justify-end gap-1.5">{actions(row)}</div>
                  </TableCell>
                ) : null}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </HighlightProvider>
  )
}
