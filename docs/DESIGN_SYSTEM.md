# SYNAMO Frontend – Design-System

Vollständige Dokumentation des Token-basierten Design-Systems, Typografie, Farbpalette, Dark Mode und CSS-Architektur.

**Stand:** Februar 2026 | **Ästhetik:** Industrial Precision – clean, data-fokussiert, utilitaristisch

---

## Architektur

Das Design-System basiert auf **CSS Custom Properties** (Design-Tokens), die in `src/app.css` (437 Zeilen) definiert sind. Alle Komponenten referenzieren ausschließlich Tokens – keine Hardcoded-Farben oder Größen.

```
app.css (437 LOC)
├── :root              ~80 Properties (Light Mode)
├── [data-theme="dark"]  ~38 Overrides (Dark Mode)
├── Reset               Box-Model, Typografie
├── Utility Classes     Text, Buttons, Inputs, Panels, Badges
├── SvelteFlow Overrides Canvas, Edges, Handles
└── Animations          fadeIn, slideIn
```

**Prinzip:** Kein `!important` außer SvelteFlow-Overrides. Komponentenstile leben in Svelte `<style>` Tags (scoped).

---

## Typografie

### Font-Stack

| Verwendung | Font-Family | Variable | Quelle |
|-----------|-------------|----------|--------|
| Display / Body | Instrument Sans | `--font-display`, `--font-body` | Google Fonts |
| Monospace | JetBrains Mono | `--font-mono` | Google Fonts |
| Fallback | system-ui, sans-serif | – | System |

### Typografie-Skala

| Token | Größe | Verwendung |
|-------|-------|-----------|
| `--text-xs` | 11 px | Badges, Labels (uppercase), Zeitstempel |
| `--text-sm` | 12 px | Formularfelder, Buttons, Sidebar-Einträge |
| `--text-base` | 13 px | Standard-Body-Text, Default-Größe |
| `--text-md` | 14 px | Panel-Header, wichtigere Texte |
| `--text-lg` | 16 px | Sektion-Überschriften, Dialog-Titel |
| `--text-xl` | 20 px | Dashboard-Kennzahlen |
| `--text-2xl` | 24 px | Hauptüberschriften, Welcome-Screen |

### Text-Utilities

```css
.mono     { font-family: var(--font-mono); }
.display  { font-family: var(--font-display); }
.text-xs  { font-size: var(--text-xs); }
.text-sm  { font-size: var(--text-sm); }
.text-md  { font-size: var(--text-md); }
.text-lg  { font-size: var(--text-lg); }
.text-secondary { color: var(--text-secondary); }
.text-tertiary  { color: var(--text-tertiary); }
.truncate { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
```

---

## Farbpalette

### Neutral (11-stufig)

| Token | Light | Dark | Verwendung |
|-------|-------|------|-----------|
| `--gray-50` | #f8f9fa | #161b22 | Canvas-Hintergrund, Hover-Flächen |
| `--gray-100` | #f1f3f5 | #1a1d24 | App-Hintergrund |
| `--gray-200` | #e9ecef | #2d333b | Borders Standard |
| `--gray-300` | #dee2e6 | #3d444d | Borders Stark, Scrollbar |
| `--gray-400` | #ced4da | #545d68 | Edge-Farben, Handles, Deaktiviert |
| `--gray-500` | #adb5bd | #6e7681 | Tertiär-Text |
| `--gray-600` | #868e96 | #8b949e | Sekundär-Text |
| `--gray-700` | #495057 | #b1bac4 | Primär-Text (Light) |
| `--gray-800` | #343a40 | #c9d1d9 | – |
| `--gray-900` | #212529 | #e6edf3 | Primär-Text (Dark) |
| `--gray-950` | #16191d | #f0f3f6 | – |

### Semantische Farben

| Token | Wert | Verwendung |
|-------|------|-----------|
| `--blue-400` | #60a5fa | Links (Dark), Fokus |
| `--blue-500` | #3b82f6 | Aktive Elemente, Selektion |
| `--blue-600` | #2563eb | Primär-Buttons, Links (Light) |
| `--blue-700` | #1d4ed8 | Primär-Button Hover |
| `--emerald-400` | #34d399 | – |
| `--emerald-500` | #10b981 | Erfolgs-Indikatoren |
| `--emerald-600` | #059669 | Erfolgs-Text |
| `--amber-400` | #fbbf24 | Warn-Indikatoren (Dark) |
| `--amber-500` | #f59e0b | Warn-Indikatoren |
| `--green-400` | #4ade80 | Sparklines positiv, Trend ↑ |
| `--green-500` | #22c55e | Erfolgs-Badges |
| `--red-400` | #f87171 | Fehler (Dark), Danger hover |
| `--red-500` | #ef4444 | Fehler-Anzeige |
| `--red-600` | #dc2626 | Danger-Buttons, Fehler-Text |
| `--violet-500` | #8b5cf6 | Composite-Stages |
| `--violet-600` | #7c3aed | – |

### Lean-Kategorie-Farben

| Token | Light | Dark | Bedeutung |
|-------|-------|------|-----------|
| `--lean-value-add` | #16a34a | #4ade80 | Wertschöpfend (grüner Rand) |
| `--lean-non-value-add` | #dc2626 | #f87171 | Nicht wertschöpfend (roter Rand) |
| `--lean-necessary-nva` | #d97706 | #fbbf24 | Notwendig nicht-wertschöpfend (oranger Rand) |
| `--lean-unclassified` | var(--gray-400) | #6e7681 | Nicht klassifiziert (grauer Rand) |

---

## Surface-Tokens

| Token | Light | Dark | Verwendung |
|-------|-------|------|-----------|
| `--bg-app` | var(--gray-100) | #111318 | Äußerster Hintergrund |
| `--bg-panel` | #ffffff | #1a1d24 | Panels, Sidebar, Properties |
| `--bg-canvas` | var(--gray-50) | #0f1117 | SvelteFlow Canvas |
| `--bg-input` | #ffffff | #22262e | Formularfelder |
| `--bg-input-hover` | var(--gray-50) | #282d36 | Formularfeld Hover |
| `--bg-hover` | var(--gray-100) | #252930 | Interaktive Hover-Flächen |
| `--bg-active` | var(--blue-500) | var(--blue-500) | Aktiver Tab/Button |
| `--bg-selected` | #eff6ff | #1e293b | Selektierte Zeile |
| `--bg-danger-subtle` | #fef2f2 | #3b1c1c | Fehler-Hintergrund (subtil) |
| `--bg-blue-subtle` | #eff6ff | #1e293b | Info-Hintergrund (subtil) |

---

## Border- & Shadow-Tokens

### Borders

| Token | Light | Dark |
|-------|-------|------|
| `--border-color` | var(--gray-200) | #2d333b |
| `--border-strong` | var(--gray-300) | #3d444d |
| `--border-focus` | var(--blue-500) | var(--blue-500) |
| `--border-blue-subtle` | #bfdbfe | #1e3a5f |

### Radii

| Token | Wert | Verwendung |
|-------|------|-----------|
| `--radius-sm` | 4 px | Buttons, Inputs, Badges |
| `--radius-md` | 6 px | Panels, Dialoge |
| `--radius-lg` | 8 px | Nodes, Karten |

### Shadows

| Token | Light | Dark |
|-------|-------|------|
| `--shadow-sm` | `0 1px 2px rgba(0,0,0,0.05)` | `0 1px 2px rgba(0,0,0,0.3)` |
| `--shadow-md` | `0 1px 3px rgba(0,0,0,0.1), 0 1px 2px rgba(0,0,0,0.06)` | `0 1px 3px rgba(0,0,0,0.4), 0 1px 2px rgba(0,0,0,0.3)` |
| `--shadow-lg` | `0 4px 6px rgba(0,0,0,0.07), 0 2px 4px rgba(0,0,0,0.06)` | `0 4px 6px rgba(0,0,0,0.35), 0 2px 4px rgba(0,0,0,0.3)` |

---

## Spacing-System

8-stufige Skala auf 4 px Basis:

| Token | Wert | Verwendung |
|-------|------|-----------|
| `--space-1` | 4 px | Minimaler Abstand, Icon-Gap |
| `--space-2` | 8 px | Eng beieinander (Badge-Padding) |
| `--space-3` | 12 px | Panel-Section-Padding, Label-Margin |
| `--space-4` | 16 px | Standard-Padding (Panels) |
| `--space-5` | 20 px | Sektion-Abstand |
| `--space-6` | 24 px | Größerer Abstand |
| `--space-8` | 32 px | Canvas-Margins |
| `--space-10` | 40 px | Seitenränder |

---

## Layout-Tokens

| Token | Wert | Beschreibung |
|-------|------|-------------|
| `--sidebar-width` | 240 px | Default-Breite Sidebar (min 180, max 480) |
| `--properties-width` | 300 px | Default-Breite Properties-Panel |
| `--header-height` | 44 px | Höhe der Top-Toolbar |
| `--toolbar-height` | 36 px | Höhe der Editor-Toolbar |

---

## Dark Mode

### Implementierung

```
createThemeStore() in ui.ts
    → Prüft localStorage('synamo:theme')
    → Falls leer: respektiert prefers-color-scheme
    → Setzt document.documentElement.setAttribute('data-theme', 'light'|'dark')
    → Setzt document.documentElement.classList.toggle('dark', isDark)
```

### Strategie

- 38 CSS Custom Properties werden in `[data-theme="dark"]` überschrieben
- Neutralskala invertiert (gray-50 wird dunkel, gray-900 wird hell)
- Shadows: Stärkere Opazität (0.3–0.4 statt 0.05–0.1)
- Lean-Farben: Aufgehellte Varianten (z.B. #4ade80 statt #16a34a) für Kontrast auf dunklem Grund
- SvelteFlow: Canvas-Hintergrund `#0f1117`

### WCAG-Konformität

- Minimum-Kontrast: 4.5:1 (WCAG AA) für allen Text
- Text auf Panel-Hintergrund: `--text-primary` auf `--bg-panel` ≥ 7:1
- Border-Sichtbarkeit: `--border-color` ≥ 3:1 Kontrast zu Hintergrund

### ECharts-Theme

ECharts reagiert auf `$theme`-Store via Subscription in `EChart.svelte`. Bei Theme-Wechsel: Chart wird mit neuem Theme (`'dark'` / null) reinitialisiert. Achsen-Farben, Tooltip-Hintergründe und Gitterlinien werden automatisch angepasst.

---

## Utility-Klassen

### Buttons

| Klasse | Beschreibung |
|--------|-------------|
| `.btn` | Base-Button: Inline-flex, Gap 6px, Border, Hover-Effect, Active-Press |
| `.btn-primary` | Blauer Hintergrund, weiße Schrift |
| `.btn-danger` | Roter Text, Danger-Hover-Background |
| `.btn-icon` | Quadratisch, nur Icon (min-width 28px) |
| `.btn-sm` | Kleiner (padding 3px 8px, text-xs) |
| `.btn:disabled` | Opacity 0.4, cursor not-allowed |

### Formular-Elemente

| Klasse | Beschreibung |
|--------|-------------|
| `.input` | Standard-Eingabefeld mit Border, Hover, Focus-Ring |
| `.select` | Dropdown mit Custom-Pfeil (SVG background-image) |
| `.label` | Uppercase, text-xs, font-weight 500, letter-spacing 0.05em |
| `.hint` | Muted Hilfetext unter Feldern |

### Panels

| Klasse | Beschreibung |
|--------|-------------|
| `.panel` | Container mit Background + Border |
| `.panel-header` | Header-Zeile: uppercase, font-weight 600, flex between |
| `.panel-body` | Content-Bereich mit padding |
| `.panel-section` | Abschnitt innerhalb eines Panels (border-bottom) |

### Badges

| Klasse | Farbe | Verwendung |
|--------|-------|-----------|
| `.badge` | Base | Inline-Pill, mono, text-xs |
| `.badge-blue` | Blau | Info, Typ-Badges, Default-Edge |
| `.badge-green` | Grün | Erfolg, Value-Add |
| `.badge-amber` | Amber | Warnung, Necessary-NVA |
| `.badge-red` | Rot | Fehler, Non-Value-Add, Bottleneck |

### Animationen

| Klasse | Keyframes | Beschreibung |
|--------|-----------|-------------|
| `.fade-in` | fadeIn 0.2s | Opacity 0→1, translateY -4→0 |
| `.slide-in` | slideIn 0.2s | Opacity 0→1, translateX -8→0 |

---

## SvelteFlow-Overrides

Da SvelteFlow eigene Styles mitbringt, werden diese gezielt überschrieben:

| Selektor | Override |
|----------|---------|
| `.svelte-flow` | background: `var(--bg-canvas)` |
| `.svelte-flow__edge-path` | stroke: `var(--gray-400)`, stroke-width: 2 |
| `.svelte-flow__edge.selected .svelte-flow__edge-path` | stroke: `var(--blue-500)`, stroke-width: 2.5 |
| `.svelte-flow__handle` | 8×8 px, `var(--gray-400)`, Border: `var(--bg-panel)` |
| `.svelte-flow__handle:hover` | `var(--blue-500)` |

---

## Scrollbar-Design

Customized Webkit-Scrollbars für konsistentes Look:

```css
::-webkit-scrollbar        { width: 6px; height: 6px; }
::-webkit-scrollbar-track  { background: transparent; }
::-webkit-scrollbar-thumb  { background: var(--gray-300); border-radius: 3px; }
::-webkit-scrollbar-thumb:hover { background: var(--gray-400); }
```

---

## Chart-Farbsystem

Zentrales Farbsystem für alle ECharts-Visualisierungen in `analytics/chart-colors.ts`:

**Kategorie-Farben (max. 10):**

| Index | Light | Dark | Verwendung |
|-------|-------|------|-----------|
| 0 | #3b82f6 | #60a5fa | Primäre Serie |
| 1 | #10b981 | #34d399 | Zweite Serie |
| 2 | #f59e0b | #fbbf24 | Dritte Serie |
| 3 | #ef4444 | #f87171 | Vierte Serie |
| 4 | #8b5cf6 | #a78bfa | Fünfte Serie |
| … | … | … | Weitere Serien |

**Heatmap-Gradient:** Grün (#22c55e) → Gelb (#fbbf24) → Rot (#ef4444)

**Sankey-Farben:** Pro Quell-Node unterschiedliche Farbe, Rework-Flows orange.

---

## Responsive Verhalten

### Viewport-Zielgrößen

| Auflösung | Status | Optimierung |
|-----------|--------|-------------|
| 1280×720 | Minimum (MUST) | Panels schmal, Font-Size beibehalten |
| 1920×1080 | Optimiert | Standard-Layout |
| 2560×1440 | Optimiert | Mehr Canvas-Raum |

### Panel-Resize

- Sidebar: 180–480 px, Default 240 px
- Properties: 180–480 px, Default 300 px
- Canvas: `flex: 1` – nimmt restlichen Platz ein
- Panel-Breiten per `PanelDivider` Drag veränderbar
- Gespeichert in localStorage per Modus

---

## Sprache & Lokalisierung

Alle UI-Texte in **Deutsch** mit **Lean-Terminologie**:

| Technisch | Im UI |
|-----------|-------|
| Entity | Auftrag / Auftragstyp |
| Stage | Prozessschritt |
| Queue | Warteschlange |
| Node | Knoten |
| Edge | Verbindung |
| Resource | Ressource |
| WIP Limit | WIP-Limit (beibehalten) |
| Lead Time | Durchlaufzeit |
| Cycle Time | Zykluszeit |
| Throughput | Durchsatz |
| Utilization | Auslastung |
| Bottleneck | Engpass |
| Flow Efficiency | Fluss-Effizienz |
| Value-Add | Wertschöpfend |
| Non-Value-Add | Nicht wertschöpfend |
| Rework | Nacharbeit |

---

## Konventionen für neue Komponenten

1. Nur Design-Tokens verwenden – keine Hardcoded-Farben
2. Scoped `<style>` Tags – kein globales CSS in Komponenten
3. `.panel-*` Klassen für Container-Elemente
4. `.btn-*` Klassen für Buttons
5. `var(--text-primary)` für Text, nie `color: black`
6. Dark-Mode testen: `[data-theme="dark"]` muss funktionieren
7. Lean-Terminologie in Labels und Tooltips
