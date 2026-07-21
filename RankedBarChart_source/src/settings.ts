"use strict";

import { formattingSettings } from "powerbi-visuals-utils-formattingmodel";

import FormattingSettingsCard = formattingSettings.SimpleCard;
import FormattingSettingsSlice = formattingSettings.Slice;
import FormattingSettingsModel = formattingSettings.Model;

class LayoutCardSettings extends FormattingSettingsCard {
    barColorMode = new formattingSettings.ItemDropdown({
        name: "barColorMode",
        displayName: "Bar color mode",
        items: [
            { value: "solid", displayName: "Solid" },
            { value: "gradient", displayName: "Gradient (3 colors)" }
        ],
        value: { value: "solid", displayName: "Solid" }
    });

    barSolidColor = new formattingSettings.ColorPicker({
        name: "barSolidColor",
        displayName: "Bar color",
        value: { value: "#AF0AD4" }
    });

    barGradientStart = new formattingSettings.ColorPicker({
        name: "barGradientStart",
        displayName: "Gradient start",
        value: { value: "#5B0AD4" }
    });

    barGradientMid = new formattingSettings.ColorPicker({
        name: "barGradientMid",
        displayName: "Gradient middle",
        value: { value: "#AF0AD4" }
    });

    barGradientEnd = new formattingSettings.ColorPicker({
        name: "barGradientEnd",
        displayName: "Gradient end",
        value: { value: "#E80AD4" }
    });

    barCornerRadius = new formattingSettings.NumUpDown({
        name: "barCornerRadius",
        displayName: "Bar corner radius",
        value: 3,
        options: {
            minValue: { type: 0, value: 0 },
            maxValue: { type: 1, value: 20 }
        }
    });

    barThickness = new formattingSettings.NumUpDown({
        name: "barThickness",
        displayName: "Bar thickness (px)",
        value: 8,
        options: {
            minValue: { type: 0, value: 2 },
            maxValue: { type: 1, value: 40 }
        }
    });

    barScaleType = new formattingSettings.ItemDropdown({
        name: "barScaleType",
        displayName: "Bar scale",
        items: [
            { value: "linear", displayName: "Linear (largest = 100%)" },
            { value: "sqrt", displayName: "Square root (boosts small values)" }
        ],
        value: { value: "linear", displayName: "Linear (largest = 100%)" }
    });

    minCategoryHeight = new formattingSettings.NumUpDown({
        name: "minCategoryHeight",
        displayName: "Minimum row height (px)",
        value: 52,
        options: {
            minValue: { type: 0, value: 24 },
            maxValue: { type: 1, value: 200 }
        }
    });

    categorySpacing = new formattingSettings.NumUpDown({
        name: "categorySpacing",
        displayName: "Spacing between rows (px)",
        value: 0,
        options: {
            minValue: { type: 0, value: 0 },
            maxValue: { type: 1, value: 40 }
        }
    });

    categoryToBarSpacing = new formattingSettings.NumUpDown({
        name: "categoryToBarSpacing",
        displayName: "Distance from label to bar (px)",
        value: 6,
        options: {
            minValue: { type: 0, value: -20 },
            maxValue: { type: 1, value: 60 }
        }
    });

    name: string = "layoutCard";
    displayName: string = "Layout";
    displayNameKey: string = "Card_Layout";
    slices: Array<FormattingSettingsSlice> = [
        this.barColorMode, this.barSolidColor,
        this.barGradientStart, this.barGradientMid, this.barGradientEnd,
        this.barCornerRadius, this.barThickness, this.barScaleType,
        this.minCategoryHeight, this.categorySpacing, this.categoryToBarSpacing
    ];
}

class ValuesCardSettings extends FormattingSettingsCard {
    fontFamily = new formattingSettings.FontPicker({
        name: "fontFamily",
        displayName: "Font family",
        value: "Segoe UI, wf_segoe-ui_normal, helvetica, arial, sans-serif"
    });

    categoryFontSize = new formattingSettings.NumUpDown({
        name: "categoryFontSize",
        displayName: "Category font size",
        value: 12
    });

    categoryColor = new formattingSettings.ColorPicker({
        name: "categoryColor",
        displayName: "Category color",
        value: { value: "#a0aab4" }
    });

    wrapCategoryText = new formattingSettings.ToggleSwitch({
        name: "wrapCategoryText",
        displayName: "Wrap category text",
        value: false
    });

    valueFontSize = new formattingSettings.NumUpDown({
        name: "valueFontSize",
        displayName: "Value font size",
        value: 12
    });

    valueColor = new formattingSettings.ColorPicker({
        name: "valueColor",
        displayName: "Value color",
        value: { value: "#e8edf2" }
    });

    valueBold = new formattingSettings.ToggleSwitch({
        name: "valueBold",
        displayName: "Value bold",
        value: true
    });

    valueDisplayUnits = new formattingSettings.ItemDropdown({
        name: "valueDisplayUnits",
        displayName: "Display units",
        items: [
            { value: "none", displayName: "None" },
            { value: "auto", displayName: "Auto" },
            { value: "thousands", displayName: "Thousands (K)" },
            { value: "millions", displayName: "Millions (M)" },
            { value: "billions", displayName: "Billions (B)" }
        ],
        value: { value: "none", displayName: "None" }
    });

    valueUnitDecimals = new formattingSettings.NumUpDown({
        name: "valueUnitDecimals",
        displayName: "Decimal places",
        value: 1,
        options: {
            minValue: { type: 0, value: 0 },
            maxValue: { type: 1, value: 4 }
        }
    });

    deltaShow = new formattingSettings.ToggleSwitch({
        name: "deltaShow",
        displayName: "Show delta labels",
        value: true
    });

    deltaDisplayUnit = new formattingSettings.ItemDropdown({
        name: "deltaDisplayUnit",
        displayName: "Delta display as",
        items: [
            { value: "percent", displayName: "Percentage" },
            { value: "absolute", displayName: "Absolute value" }
        ],
        value: { value: "percent", displayName: "Percentage" }
    });

    deltaDirection = new formattingSettings.ItemDropdown({
        name: "deltaDirection",
        displayName: "Delta direction",
        items: [
            { value: "upGood", displayName: "Increase is good" },
            { value: "upBad", displayName: "Increase is bad" }
        ],
        value: { value: "upGood", displayName: "Increase is good" }
    });

    deltaFontSize = new formattingSettings.NumUpDown({
        name: "deltaFontSize",
        displayName: "Delta font size",
        value: 12
    });

    deltaPositiveColor = new formattingSettings.ColorPicker({
        name: "deltaPositiveColor",
        displayName: "Delta positive color",
        value: { value: "#4ecb88" }
    });

    deltaNegativeColor = new formattingSettings.ColorPicker({
        name: "deltaNegativeColor",
        displayName: "Delta negative color",
        value: { value: "#e56060" }
    });

    deltaNeutralColor = new formattingSettings.ColorPicker({
        name: "deltaNeutralColor",
        displayName: "Delta neutral color (zero)",
        value: { value: "#e8edf2" }
    });

    name: string = "valuesCard";
    displayName: string = "Values";
    displayNameKey: string = "Card_Values";
    slices: Array<FormattingSettingsSlice> = [
        this.fontFamily, this.categoryFontSize, this.categoryColor, this.wrapCategoryText,
        this.valueFontSize, this.valueColor, this.valueBold, this.valueDisplayUnits, this.valueUnitDecimals,
        this.deltaShow, this.deltaDisplayUnit, this.deltaDirection, this.deltaFontSize,
        this.deltaPositiveColor, this.deltaNegativeColor, this.deltaNeutralColor
    ];
}

class SortCardSettings extends FormattingSettingsCard {
    sortBy = new formattingSettings.ItemDropdown({
        name: "sortBy",
        displayName: "Sort by",
        items: [
            { value: "valueDesc", displayName: "Value (high to low)" },
            { value: "valueAsc", displayName: "Value (low to high)" },
            { value: "categoryAsc", displayName: "Category (A-Z)" },
            { value: "categoryDesc", displayName: "Category (Z-A)" }
        ],
        value: { value: "valueDesc", displayName: "Value (high to low)" }
    });

    name: string = "sortCard";
    displayName: string = "Sort";
    displayNameKey: string = "Card_Sort";
    slices: Array<FormattingSettingsSlice> = [this.sortBy];
}

export class VisualFormattingSettingsModel extends FormattingSettingsModel {
    layoutCard = new LayoutCardSettings();
    valuesCard = new ValuesCardSettings();
    sortCard = new SortCardSettings();

    cards = [this.layoutCard, this.valuesCard, this.sortCard];
}
