# Architecture Decision Records (ADRs)

## ADR-001: Svelte 5 + SvelteKit als UI-Framework

**Status:** Akzeptiert  
**Kontext:** Auswahl des Frontend-Frameworks für ein datenintensives Simulations-UI.  
**Entscheidung:** Svelte 5 mit SvelteKit statt React oder Vue.  
**Begründung:**
- Compiler-basiert: Keine Runtime, kleinste Bundle Size (~15 KB vs 45 KB React)
- Runes-Syntax ($state, $derived) vereinfacht State Management
- SvelteFlow bietet ReactFlow-Parität für den Flow-Editor
- Schnellste Lernkurve im Team

**Konsequenzen:** Kleineres Ecosystem als React; kompensiert durch Battle-tested Libraries (SvelteFlow, ECharts).

---

## ADR-002: SYNAMO Types direkt im Frontend

**Status:** Akzeptiert  
**Kontext:** Frontend braucht Typen für Simulation-Konfiguration und -Ergebnisse.  
**Entscheidung:** SYNAMO-Types per `export type` re-exportieren, Frontend-Extensions als separate Interfaces.  
**Begründung:**
- Single Source of Truth für Typ-Definitionen
- Compile-Time-Fehler bei API-Änderungen
- Kein manuelles Type-Mirroring

**Konsequenzen:** Frontend hat harte Dependency auf SYNAMO-Package; Version-Pinning erforderlich.

---

## ADR-003: SimulationRunner auf Main Thread (MVP)

**Status:** Akzeptiert  
**Kontext:** SYNAMO-Engine muss im Browser laufen. Web Worker wäre ideal für Performance.  
**Entscheidung:** MVP nutzt Main Thread mit async/setTimeout-basiertem Stepping.  
**Begründung:**
- Einfacheres Debugging
- Kein Worker-Serialisierungs-Overhead für Snapshots
- Ausreichend performant für <1000 Entities

**Konsequenzen:** UI kann bei sehr grossen Modellen kurz blockieren. Web Worker als Phase-2-Migration geplant.

---

## ADR-004: IndexedDB statt localStorage

**Status:** Akzeptiert  
**Kontext:** Modelle müssen persistent gespeichert werden, auch offline.  
**Entscheidung:** IndexedDB mit nativem Wrapper (kein idb-Package im MVP).  
**Begründung:**
- Unbegrenzte Speichergröße (vs. 5-10 MB localStorage)
- Async API blockiert nicht die UI
- Transaktionen für Datenintegrität
- Strukturierte Daten (Object Stores, Indexes)

**Konsequenzen:** Komplexerer API als localStorage; Wrapper-Code nötig.

---

## ADR-005: ECharts lazy-loaded

**Status:** Akzeptiert  
**Kontext:** Analytics braucht leistungsfähige Charts, aber Bundle Size muss <150 KB bleiben.  
**Entscheidung:** ECharts per dynamic import() nur in der Analytics-Route laden.  
**Begründung:**
- ECharts: ~180 KB gzipped, zu gross für Initial Load
- Lazy Loading: Initial Bundle bleibt bei ~120 KB
- ECharts unterstützt 100k+ Datenpunkte, Histogramme, Heatmaps, Sankey

**Konsequenzen:** Erste Nutzung des Analytics-Tabs hat ~200ms Ladezeit für ECharts.

---

## ADR-006: Dagre als Default Layout

**Status:** Akzeptiert  
**Kontext:** Flow-Diagramme brauchen Auto-Layout.  
**Entscheidung:** Dagre als Default (~20 KB), ELK als optionale Erweiterung (lazy).  
**Begründung:**
- Dagre: <50ms für <100 Nodes, hierarchisch optimal für Prozess-Flows
- ELK: 400 KB, nur für >100 Nodes oder komplexe Constraints nötig

**Konsequenzen:** ELK nicht im MVP; bei Bedarf nachrüstbar.

---

## ADR-007: Deutsche Lokalisierung mit Lean-Terminologie

**Status:** Akzeptiert  
**Kontext:** Zielgruppe sind deutschsprachige Process Engineers.  
**Entscheidung:** Gesamtes UI auf Deutsch, konsistente Lean-Begriffe.  
**Begründung:**
- Persona: Lean-Experten ohne Simulations-Background
- Vertraute Begriffe reduzieren Lernkurve (Prozessschritt statt Stage, Auftrag statt Entity)

**Konsequenzen:** i18n-Framework nicht eingebaut; Internationalisierung erfordert Refactoring aller Strings.

---

## ADR-008: CSS Custom Properties statt Tailwind/CSS-in-JS

**Status:** Akzeptiert  
**Kontext:** Theming für Dark/Light Mode, konsistentes Design System.  
**Entscheidung:** CSS Custom Properties auf `:root`, Svelte scoped styles.  
**Begründung:**
- Kein Build-Step für CSS nötig
- Dark Mode per Klasse-Toggle auf `<html>`
- Svelte's scoped `<style>` verhindert Konflikte
- Keine externe Dependency

**Konsequenzen:** Manuelle Design-Token-Pflege; kein Utility-Framework.
