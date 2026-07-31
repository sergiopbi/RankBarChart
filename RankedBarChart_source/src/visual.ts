"use strict";

import powerbi from "powerbi-visuals-api";
import * as d3 from "d3";
import { FormattingSettingsService } from "powerbi-visuals-utils-formattingmodel";
import { valueFormatter as vf } from "powerbi-visuals-utils-formattingutils";
type IValueFormatter = vf.IValueFormatter;
import "./../style/visual.less";

import VisualConstructorOptions = powerbi.extensibility.visual.VisualConstructorOptions;
import VisualUpdateOptions = powerbi.extensibility.visual.VisualUpdateOptions;
import IVisual = powerbi.extensibility.visual.IVisual;
import IVisualEventService = powerbi.extensibility.IVisualEventService;
import DataView = powerbi.DataView;
import VisualTooltipDataItem = powerbi.extensibility.VisualTooltipDataItem;
import ISelectionId = powerbi.visuals.ISelectionId;
import ISelectionManager = powerbi.extensibility.ISelectionManager;

import { VisualFormattingSettingsModel } from "./settings";

interface TooltipEntry {
    displayName: string;
    formattedValue: string;
}

interface RowDatum {
    category: string;
    baseValue: number;
    highlightValue: number | null;
    baseDelta: number | null;
    highlightDelta: number | null;
    valueFormatString: string;
    deltaFormatString: string;
    tooltipEntries: TooltipEntry[];
    selectionId: ISelectionId;
}

let measureCanvas: HTMLCanvasElement | null = null;
function measureTextWidth(text: string, fontSize: number, fontFamily: string): number {
    if (!measureCanvas) {
        measureCanvas = document.createElement("canvas");
    }
    const ctx = measureCanvas.getContext("2d");
    if (!ctx) return text.length * fontSize * 0.6;
    ctx.font = `${fontSize}px ${fontFamily}`;
    return ctx.measureText(text).width;
}

function truncateToWidth(text: string, maxWidth: number, fontSize: number, fontFamily: string): string {
    if (measureTextWidth(text, fontSize, fontFamily) <= maxWidth) return text;
    let lo = 0, hi = text.length;
    const ellipsis = "…";
    while (lo < hi) {
        const mid = Math.ceil((lo + hi) / 2);
        const candidate = text.slice(0, mid).trimEnd() + ellipsis;
        if (measureTextWidth(candidate, fontSize, fontFamily) <= maxWidth) {
            lo = mid;
        } else {
            hi = mid - 1;
        }
    }
    return lo <= 0 ? ellipsis : text.slice(0, lo).trimEnd() + ellipsis;
}

function wrapToLines(text: string, maxWidth: number, fontSize: number, fontFamily: string, maxLines: number): string[] {
    const words = text.split(/\s+/).filter(w => w.length > 0);
    if (words.length === 0) return [""];
    const lines: string[] = [];
    let current = "";
    let wordIdx = 0;
    for (; wordIdx < words.length; wordIdx++) {
        const word = words[wordIdx];
        const candidate = current ? current + " " + word : word;
        if (measureTextWidth(candidate, fontSize, fontFamily) <= maxWidth) {
            current = candidate;
        } else {
            if (current) {
                lines.push(current);
                current = word;
            } else {
                // single word longer than the line: hard-truncate it
                lines.push(truncateToWidth(word, maxWidth, fontSize, fontFamily));
                current = "";
            }
            if (lines.length === maxLines) { wordIdx++; break; }
        }
    }
    if (lines.length < maxLines && current) {
        lines.push(current);
        wordIdx++;
    }

    if (wordIdx < words.length && lines.length > 0) {
        const lastIdx = lines.length - 1;
        lines[lastIdx] = truncateToWidth(lines[lastIdx] + "…", maxWidth, fontSize, fontFamily);
    }
    return lines.length > 0 ? lines : [""];
}

export class Visual implements IVisual {
    private events: IVisualEventService;
    private target: HTMLElement;
    private scrollContainer: HTMLElement;
    private svg: d3.Selection<SVGSVGElement, unknown, null, undefined>;
    private formattingSettings: VisualFormattingSettingsModel;
    private formattingSettingsService: FormattingSettingsService;
    private host: powerbi.extensibility.visual.IVisualHost;
    private selectionManager: ISelectionManager;
    private localizationManager: powerbi.extensibility.ILocalizationManager;
    private landingPageEl: HTMLElement;

    constructor(options: VisualConstructorOptions) {
        this.events = options.host.eventService;
        this.host = options.host;
        this.selectionManager = options.host.createSelectionManager();
        this.localizationManager = options.host.createLocalizationManager();
        this.formattingSettingsService = new FormattingSettingsService(this.localizationManager);
        this.target = options.element;

        this.scrollContainer = document.createElement("div");
        this.scrollContainer.className = "rbc-scroll-container";
        this.target.appendChild(this.scrollContainer);

        this.svg = d3.select(this.scrollContainer)
            .append("svg")
            .attr("class", "rbc-svg");

        // Empty-space context menu: the per-row handler further down only fires when
        // right-clicking an actual bar. Power BI's guidelines require right-click on
        // empty space within the visual to also show the standard context menu.
        this.svg.node().addEventListener("contextmenu", (event: MouseEvent) => {
            if (event.target !== this.svg.node()) {
                return; // a bar (or its own listener) already handled this
            }
            if (this.host.hostCapabilities.allowInteractions === false) {
                return;
            }
            event.preventDefault();
            const emptySelectionId = this.host.createSelectionIdBuilder().createSelectionId();
            this.selectionManager.showContextMenu(emptySelectionId, { x: event.clientX, y: event.clientY });
        });

        this.landingPageEl = document.createElement("div");
        this.landingPageEl.className = "rbc-landing-page";
        this.landingPageEl.style.display = "none";
        this.target.appendChild(this.landingPageEl);
    }

    private getLocalized(key: string, fallback: string): string {
        try {
            const value = this.localizationManager.getDisplayName(key);
            return value || fallback;
        } catch (e) {
            return fallback;
        }
    }

    private showLandingPage(): void {
        this.scrollContainer.style.display = "none";
        this.landingPageEl.style.display = "flex";
        this.landingPageEl.textContent = "";
        const title = document.createElement("div");
        title.className = "rbc-landing-title";
        title.textContent = this.getLocalized("LandingPage_Title", "Ranked bar chart");
        const body = document.createElement("div");
        body.className = "rbc-landing-body";
        body.textContent = this.getLocalized("LandingPage_Body", "Add a Category and a Value field to get started.");
        this.landingPageEl.appendChild(title);
        this.landingPageEl.appendChild(body);
    }

    private hideLandingPage(): void {
        this.landingPageEl.style.display = "none";
        this.scrollContainer.style.display = "block";
    }

    public update(options: VisualUpdateOptions) {
        this.events.renderingStarted(options);
        try {
            const dataView: DataView = options.dataViews && options.dataViews[0];
            this.formattingSettings = this.formattingSettingsService.populateFormattingSettingsModel(VisualFormattingSettingsModel, dataView);
            this.applyConditionalVisibility(this.formattingSettings);

            if (!dataView || !dataView.categorical || !dataView.categorical.categories || !dataView.categorical.values
                || !dataView.categorical.values.some(v => v.source.roles && v.source.roles["value"])) {
                this.showLandingPage();
                this.events.renderingFinished(options);
                return;
            }
            this.hideLandingPage();

            const viewport = options.viewport;
            this.scrollContainer.style.width = viewport.width + "px";
            this.scrollContainer.style.height = viewport.height + "px";
            // measure AFTER sizing the container so scrollbar-gutter is accounted for
            const width = this.scrollContainer.clientWidth;

            const categorical = dataView.categorical;
            const categoryColumn = categorical.categories[0];
            const valuesGroup = categorical.values;

            const valueCol = valuesGroup.filter(v => v.source.roles && v.source.roles["value"])[0];
            const deltaCol = valuesGroup.filter(v => v.source.roles && v.source.roles["delta"])[0];
            const tooltipCols = valuesGroup.filter(v => v.source.roles && v.source.roles["tooltip"]);

            // Dynamic DAX format strings (Format string expression on a measure) don't
            // come through source.format — they're per-datapoint, under objects[i].general.formatString.
            // Always fall back to source.format for plain static-format measures.
            const resolveFormatString = (col: powerbi.DataViewValueColumn | undefined, rowIndex: number, fallback: string): string => {
                if (!col) return fallback;
                const objs = col.objects as unknown as { general?: { formatString?: string } }[] | undefined;
                const dynamic = objs && objs[rowIndex] && objs[rowIndex].general && objs[rowIndex].general.formatString;
                if (dynamic) return dynamic;
                return col.source.format || fallback;
            };

            const formatterCache = new Map<string, IValueFormatter>();
            const getFormatter = (fmt: string): IValueFormatter => {
                let f = formatterCache.get(fmt);
                if (!f) {
                    f = vf.create({ format: fmt, cultureSelector: this.host.locale });
                    formatterCache.set(fmt, f);
                }
                return f;
            };

            const tooltipFormatters: IValueFormatter[] = tooltipCols.map(c =>
                vf.create({ format: c.source.format || "0", cultureSelector: this.host.locale })
            );

            const settings = this.formattingSettings;

            // Display units (K/M/B): done manually rather than via valueFormatter's own
            // auto-unit system, which double-scales when combined with a custom format string.
            const parseFormatSection = (section: string): { prefix: string; suffix: string } => {
                const match = /[#0][#0,. ]*[#0]|[#0]/.exec(section || "");
                if (!match) return { prefix: (section || "").trim(), suffix: "" };
                return { prefix: section.slice(0, match.index), suffix: section.slice(match.index + match[0].length) };
            };

            const unitOption = settings.valuesCard.valueDisplayUnits.value.value as string;
            const unitDecimals = settings.valuesCard.valueUnitDecimals.value;

            const formatWithUnits = (value: number, formatString: string): string => {
                if (/%/.test(formatString || "")) {
                    // percentages don't get K/M/B — format normally
                    return this.safeFormat(getFormatter(formatString), value, value.toString());
                }
                const { prefix, suffix } = parseFormatSection((formatString || "").split(";")[0]);
                const abs = Math.abs(value);
                let divisor = 1, unitLetter = "";
                if (unitOption === "thousands" || (unitOption === "auto" && abs >= 1e3 && abs < 1e6)) { divisor = 1e3; unitLetter = "K"; }
                else if (unitOption === "millions" || (unitOption === "auto" && abs >= 1e6 && abs < 1e9)) { divisor = 1e6; unitLetter = "M"; }
                else if (unitOption === "billions" || (unitOption === "auto" && abs >= 1e9)) { divisor = 1e9; unitLetter = "B"; }
                const numberText = (value / divisor).toLocaleString(this.host.locale, { minimumFractionDigits: unitDecimals, maximumFractionDigits: unitDecimals });
                return `${prefix}${numberText}${unitLetter}${suffix}`;
            };

            const formatValueDisplay = (value: number, formatString: string): string => {
                if (unitOption === "none") {
                    return this.safeFormat(getFormatter(formatString), value, value.toString());
                }
                try {
                    return formatWithUnits(value, formatString);
                } catch (e) {
                    console.error("[UNITS]", e);
                    return this.safeFormat(getFormatter(formatString), value, value.toString());
                }
            };

            const hasDeltaField = !!deltaCol;
            const deltaShown = hasDeltaField && settings.valuesCard.deltaShow.value;
            const isHighContrast = this.host.colorPalette.isHighContrast;
            const hcForeground = isHighContrast ? this.host.colorPalette.foreground.value : "";
            const colorOf = (normal: string): string => isHighContrast ? hcForeground : normal;
            const selectedIds = this.selectionManager.getSelectionIds() as ISelectionId[];
            const hasSelection = selectedIds.length > 0;
            const highlightActive = !!(valueCol && valueCol.highlights);
            const displayValueOf = (r: RowDatum): number => highlightActive ? (r.highlightValue ?? 0) : r.baseValue;
            const displayDeltaOf = (r: RowDatum): number | null => highlightActive ? r.highlightDelta : r.baseDelta;

            const toNullableNumber = (v: powerbi.PrimitiveValue | undefined): number | null =>
                v === null || v === undefined ? null : Number(v);

            let rows: RowDatum[] = categoryColumn.values.map((cat, i) => {
                const selectionId = this.host.createSelectionIdBuilder()
                    .withCategory(categoryColumn, i)
                    .createSelectionId();
                return {
                    category: cat === null || cat === undefined ? "(Blank)" : String(cat),
                    baseValue: valueCol ? Number(valueCol.values[i]) : 0,
                    highlightValue: valueCol && valueCol.highlights ? toNullableNumber(valueCol.highlights[i]) : null,
                    baseDelta: deltaCol ? toNullableNumber(deltaCol.values[i]) : null,
                    highlightDelta: deltaCol && deltaCol.highlights ? toNullableNumber(deltaCol.highlights[i]) : null,
                    valueFormatString: resolveFormatString(valueCol, i, "0"),
                    deltaFormatString: resolveFormatString(deltaCol, i, "0.0%"),
                    tooltipEntries: tooltipCols.map((c, ti) => {
                        let formatted = "";
                        try {
                            formatted = tooltipFormatters[ti].format(c.values[i]);
                        } catch (e) {
                            formatted = String(c.values[i]);
                        }
                        return { displayName: c.source.displayName, formattedValue: formatted };
                    }),
                    selectionId
                };
            });

            const sortBy = settings.sortCard.sortBy.value.value as string;
            rows = this.sortRows(rows, sortBy);

            // --- geometry: each row's height is computed from ITS OWN category line
            // count, so only rows that actually wrap grow taller; short rows stay compact.
            const fontFamily = settings.valuesCard.fontFamily.value;
            const catFontSize = settings.valuesCard.categoryFontSize.value;
            const catLineHeight = catFontSize * 1.25;
            const wrap = settings.valuesCard.wrapCategoryText.value;
            const maxCatLines = wrap ? 2 : 1;
            const topPadding = 8;
            const bottomPadding = 6;
            const barThickness = settings.layoutCard.barThickness.value;
            const edgePadding = 4;
            const valueColWidth = 70;
            const deltaColWidth = deltaShown ? 60 : 0;
            const rightReserve = valueColWidth + deltaColWidth;
            // category text must stop BEFORE the value/delta column, or it visually
            // collides with the numbers instead of wrapping/truncating.
            const categoryMaxWidth = Math.max(width - rightReserve - edgePadding, 10);

            // value/delta always align with the FIRST line of the category label,
            // regardless of how many lines that row wraps to or where its bar sits.
            const labelY = topPadding + catFontSize;

            interface RowLayout {
                row: RowDatum;
                lines: string[];
                barY: number;
                rowHeight: number;
                offsetY: number;
            }

            let cumulativeY = 0;
            const layouts: RowLayout[] = rows.map(row => {
                const lines = wrap
                    ? wrapToLines(row.category, categoryMaxWidth, catFontSize, fontFamily, maxCatLines)
                    : [truncateToWidth(row.category, categoryMaxWidth, catFontSize, fontFamily)];
                const catBlockHeight = topPadding + lines.length * catLineHeight;
                const barY = catBlockHeight + settings.layoutCard.categoryToBarSpacing.value;
                const rowHeight = Math.max(settings.layoutCard.minCategoryHeight.value, barY + barThickness + bottomPadding)
                    + settings.layoutCard.categorySpacing.value;
                const layout: RowLayout = { row, lines, barY, rowHeight, offsetY: cumulativeY };
                cumulativeY += rowHeight;
                return layout;
            });
            const totalHeight = cumulativeY;

            this.svg
                .attr("width", width)
                .attr("height", Math.max(totalHeight, viewport.height));

            this.svg.selectAll("*").remove();

            // The bar spans (almost) the full visual width — the longest bar is 100%,
            // numbers are drawn afterwards so they sit on top of the bar.
            const barMaxWidth = Math.max(width - edgePadding, 10);

            const maxValue = d3.max(rows, d => Math.abs(d.baseValue)) || 1;
            const scaleType = settings.layoutCard.barScaleType.value.value as string;
            const xScale = scaleType === "sqrt"
                ? d3.scaleSqrt().domain([0, maxValue]).range([0, barMaxWidth]).clamp(true)
                : d3.scaleLinear().domain([0, maxValue]).range([0, barMaxWidth]).clamp(true);

            if (!isHighContrast && settings.layoutCard.barColorMode.value.value === "gradient") {
                const defs = this.svg.append("defs");
                const grad = defs.append("linearGradient")
                    .attr("id", "rbc-bar-gradient")
                    .attr("gradientUnits", "userSpaceOnUse")
                    .attr("x1", 0).attr("x2", barMaxWidth)
                    .attr("y1", 0).attr("y2", 0);
                grad.append("stop").attr("offset", "0%").attr("stop-color", settings.layoutCard.barGradientStart.value.value);
                grad.append("stop").attr("offset", "50%").attr("stop-color", settings.layoutCard.barGradientMid.value.value);
                grad.append("stop").attr("offset", "100%").attr("stop-color", settings.layoutCard.barGradientEnd.value.value);
            }

            const rowSel = this.svg.selectAll<SVGGElement, RowLayout>("g.rbc-row")
                .data(layouts)
                .enter()
                .append("g")
                .attr("class", "rbc-row")
                .attr("transform", l => `translate(0, ${l.offsetY})`)
                .style("opacity", l => hasSelection && !this.isSelected(l.row.selectionId, selectedIds) ? 0.2 : 1);

            // bar drawn FIRST so text (value/delta/category) sits on top of it.
            // When a highlight is active, draw a muted background bar for the TOTAL
            // and a full-color foreground bar for the HIGHLIGHTED subset — the same
            // "total vs. selected" language native visuals use.
            const barFill = isHighContrast
                ? hcForeground
                : (settings.layoutCard.barColorMode.value.value === "gradient"
                    ? "url(#rbc-bar-gradient)"
                    : settings.layoutCard.barSolidColor.value.value);

            if (highlightActive) {
                rowSel.append("rect")
                    .attr("class", "rbc-bar-background")
                    .attr("x", 0)
                    .attr("y", l => l.barY)
                    .attr("width", l => xScale(Math.abs(l.row.baseValue)))
                    .attr("height", barThickness)
                    .attr("rx", settings.layoutCard.barCornerRadius.value)
                    .attr("fill", barFill)
                    .attr("opacity", 0.25);

                rowSel.append("rect")
                    .attr("class", "rbc-bar-highlight")
                    .attr("x", 0)
                    .attr("y", l => l.barY)
                    .attr("width", l => xScale(Math.abs(l.row.highlightValue ?? 0)))
                    .attr("height", barThickness)
                    .attr("rx", settings.layoutCard.barCornerRadius.value)
                    .attr("fill", barFill);
            } else {
                rowSel.append("rect")
                    .attr("class", "rbc-bar")
                    .attr("x", 0)
                    .attr("y", l => l.barY)
                    .attr("width", l => xScale(Math.abs(l.row.baseValue)))
                    .attr("height", barThickness)
                    .attr("rx", settings.layoutCard.barCornerRadius.value)
                    .attr("fill", barFill);
            }

            // category label (already wrapped/truncated per row in the layout pass)
            rowSel.each((l, i, nodes) => {
                const g = d3.select(nodes[i]);
                const text = g.append("text")
                    .attr("x", 0)
                    .attr("fill", colorOf(settings.valuesCard.categoryColor.value.value))
                    .attr("font-size", catFontSize)
                    .attr("font-family", fontFamily)
                    .attr("text-anchor", "start");

                l.lines.forEach((line, li) => {
                    text.append("tspan")
                        .attr("x", 0)
                        .attr("y", topPadding + catFontSize + li * catLineHeight)
                        .text(line);
                });
            });

            const rightTextPadding = 7;
            const valueX = (deltaShown ? width - deltaColWidth : width) - rightTextPadding;

            rowSel.append("text")
                .attr("x", valueX)
                .attr("y", labelY)
                .attr("fill", colorOf(settings.valuesCard.valueColor.value.value))
                .attr("font-size", settings.valuesCard.valueFontSize.value)
                .attr("font-family", fontFamily)
                .attr("font-weight", settings.valuesCard.valueBold.value ? "bold" : "normal")
                .attr("text-anchor", "end")
                .text(l => formatValueDisplay(displayValueOf(l.row), l.row.valueFormatString));

            if (deltaShown) {
                const direction = settings.valuesCard.deltaDirection.value.value as string;
                const displayUnit = settings.valuesCard.deltaDisplayUnit.value.value as string;

                rowSel.filter(l => displayDeltaOf(l.row) !== null && !isNaN(displayDeltaOf(l.row) as number))
                    .append("text")
                    .attr("x", width - rightTextPadding)
                    .attr("y", labelY)
                    .attr("font-size", settings.valuesCard.deltaFontSize.value)
                    .attr("font-family", fontFamily)
                    .attr("text-anchor", "end")
                    .attr("fill", l => this.deltaColor(displayDeltaOf(l.row) as number, direction, settings, isHighContrast, hcForeground))
                    .text(l => {
                        const val = displayDeltaOf(l.row) as number;
                        if (displayUnit === "absolute") {
                            return formatValueDisplay(val, l.row.valueFormatString);
                        }
                        return this.safeFormat(getFormatter(l.row.deltaFormatString), val, val.toString());
                    });
            }

            const allowInteractions = this.host.hostCapabilities.allowInteractions;

            const selectRow = (l: RowLayout, isMultiSelect: boolean) => {
                const d = l.row;
                const current = this.selectionManager.getSelectionIds() as ISelectionId[];
                const isSameSingleSelection = !isMultiSelect && current.length === 1 && current[0].equals(d.selectionId);

                const selectPromise = isSameSingleSelection
                    ? this.selectionManager.clear()
                    : this.selectionManager.select(d.selectionId, isMultiSelect);

                Promise.resolve(selectPromise).then(() => {
                    const newSelection = this.selectionManager.getSelectionIds() as ISelectionId[];
                    const anySelected = newSelection.length > 0;
                    rowSel.style("opacity", (rl: RowLayout) =>
                        anySelected && !this.isSelected(rl.row.selectionId, newSelection) ? 0.2 : 1
                    );
                });
            };

            // keyboard focus: each row is a tab stop with the same action as a click
            rowSel
                .attr("tabindex", allowInteractions ? 0 : null)
                .attr("role", "button")
                .attr("aria-label", l => `${l.row.category}: ${formatValueDisplay(displayValueOf(l.row), l.row.valueFormatString)}`);

            if (allowInteractions) {
                // click = select category, cross-filter/highlight other visuals
                rowSel.on("click", (event: MouseEvent, l: RowLayout) => {
                    selectRow(l, event.ctrlKey || event.metaKey);
                    event.stopPropagation();
                });

                rowSel.on("keydown", (event: KeyboardEvent, l: RowLayout) => {
                    if (event.key === "Enter" || event.key === " ") {
                        selectRow(l, event.ctrlKey || event.metaKey);
                        event.preventDefault();
                    }
                });

                // right-click = native context menu (e.g. "Include"/"Exclude")
                rowSel.on("contextmenu", (event: MouseEvent, l: RowLayout) => {
                    if (this.host.hostCapabilities.allowInteractions === false) {
                        return;
                    }
                    this.selectionManager.showContextMenu(l.row.selectionId, { x: event.clientX, y: event.clientY });
                    event.preventDefault();
                });

                // tooltip
                rowSel.on("mouseover.tooltip mousemove.tooltip", (event: MouseEvent, l: RowLayout) => {
                    const d = l.row;
                    const items: VisualTooltipDataItem[] = [
                        { displayName: categoryColumn.source.displayName, value: d.category }
                    ];
                    if (highlightActive) {
                        items.push({ displayName: `${valueCol ? valueCol.source.displayName : "Value"} (highlighted)`, value: formatValueDisplay(displayValueOf(d), d.valueFormatString) });
                        items.push({ displayName: `${valueCol ? valueCol.source.displayName : "Value"} (total)`, value: formatValueDisplay(d.baseValue, d.valueFormatString) });
                    } else {
                        items.push({ displayName: valueCol ? valueCol.source.displayName : "Value", value: formatValueDisplay(d.baseValue, d.valueFormatString) });
                    }
                    if (unitOption !== "none") {
                        // scaled labels can make different values look identical (two rows both "50K") —
                        // always offer the exact, unscaled number in the tooltip.
                        items.push({ displayName: `${valueCol ? valueCol.source.displayName : "Value"} (exact)`, value: this.safeFormat(getFormatter(d.valueFormatString), displayValueOf(d), displayValueOf(d).toString()) });
                    }
                    const deltaVal = displayDeltaOf(d);
                    if (deltaCol && deltaVal !== null && !isNaN(deltaVal)) {
                        items.push({ displayName: deltaCol.source.displayName, value: this.safeFormat(getFormatter(d.deltaFormatString), deltaVal, deltaVal.toString()) });
                    }
                    d.tooltipEntries.forEach(te => items.push({ displayName: te.displayName, value: te.formattedValue }));

                    this.host.tooltipService.show({
                        coordinates: [event.clientX, event.clientY],
                        isTouchEvent: false,
                        dataItems: items,
                        identities: [d.selectionId]
                    });
                }).on("mouseout.tooltip", () => {
                    this.host.tooltipService.hide({ immediately: true, isTouchEvent: false });
                });

                // clicking empty space clears selection
                this.svg.on("click", () => {
                    this.selectionManager.clear().then(() => {
                        rowSel.style("opacity", 1);
                    });
                });
            }

            this.events.renderingFinished(options);
        } catch (error) {
            console.error("[RENDER]", error);
            this.events.renderingFailed(options, String(error));
        }
    }

    private isSelected(id: ISelectionId, selection: ISelectionId[]): boolean {
        return selection.some(s => s.equals(id));
    }

    private safeFormat(formatter: IValueFormatter, value: number, fallback: string): string {
        try {
            const result = formatter.format(value);
            return result && result.length > 0 ? result : fallback;
        } catch (e) {
            console.error("[FORMAT]", e);
            return fallback;
        }
    }

    private applyConditionalVisibility(settings: VisualFormattingSettingsModel): void {
        const isGradient = settings.layoutCard.barColorMode.value.value === "gradient";
        settings.layoutCard.barSolidColor.visible = !isGradient;
        settings.layoutCard.barGradientStart.visible = isGradient;
        settings.layoutCard.barGradientMid.visible = isGradient;
        settings.layoutCard.barGradientEnd.visible = isGradient;
    }

    private sortRows(rows: RowDatum[], sortBy: string): RowDatum[] {
        const sorted = rows.slice();
        switch (sortBy) {
            case "valueAsc":
                sorted.sort((a, b) => a.baseValue - b.baseValue);
                break;
            case "categoryAsc":
                sorted.sort((a, b) => a.category.localeCompare(b.category));
                break;
            case "categoryDesc":
                sorted.sort((a, b) => b.category.localeCompare(a.category));
                break;
            case "valueDesc":
            default:
                sorted.sort((a, b) => b.baseValue - a.baseValue);
                break;
        }
        return sorted;
    }

    private deltaColor(delta: number, direction: string, settings: VisualFormattingSettingsModel, isHighContrast: boolean, hcForeground: string): string {
        if (isHighContrast) return hcForeground;
        if (delta === 0) return settings.valuesCard.deltaNeutralColor.value.value;
        const isPositive = delta > 0;
        const isGoodDirectionUp = direction === "upGood";
        const isGood = isGoodDirectionUp ? isPositive : !isPositive;
        return isGood ? settings.valuesCard.deltaPositiveColor.value.value : settings.valuesCard.deltaNegativeColor.value.value;
    }

    public getFormattingModel(): powerbi.visuals.FormattingModel {
        return this.formattingSettingsService.buildFormattingModel(this.formattingSettings);
    }
}
