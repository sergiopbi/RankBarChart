# Privacy Policy — Ranked Bar Chart (Power BI custom visual)

**Last updated:** July 2026

Ranked Bar Chart is a Power BI custom visual developed by Sergio ("the
developer", "we"). This policy explains how the visual handles data.

## Data collection

Ranked Bar Chart does **not** collect, store, transmit, or share any data.

- It does not make network requests of any kind (no HTTP/HTTPS calls, no
  WebSockets, no telemetry, no analytics, no crash reporting).
- It does not use browser local storage, cookies, or any other persistent
  storage.
- It does not access any external service or resource.

This is reflected in the visual's declared capabilities: the `privileges`
array in `capabilities.json` is empty, meaning Power BI grants the visual no
special access at all.

## Selection and cross-filtering

Clicking a bar selects it and cross-filters other visuals on the same
report page, and the visual responds to selections/highlights made in other
visuals. This uses Power BI's own built-in selection and highlight APIs —
the same mechanism any native Power BI visual uses. No selection data is
sent anywhere outside the report; it only affects what's displayed on the
report page itself.

## Data processing

All data shown by Ranked Bar Chart comes exclusively from the fields the
report author drags into the visual's data roles (Category, Value, Delta,
Tooltip fields) inside their own Power BI report. This data is processed
entirely **locally, in the user's browser or the Power BI Desktop/Service
rendering engine**, for the sole purpose of drawing the chart. Nothing is
copied, cached beyond the current rendering session, or sent anywhere else.

When the report is closed or the visual is removed from the page, no trace
of that data is retained by the visual.

## Third parties

Ranked Bar Chart does not integrate with, or send data to, any third-party
service, library backend, or analytics provider.

## Changes to this policy

If this visual's functionality changes in a way that affects this policy,
this document will be updated accordingly, and the version history will
remain available in the source repository.

## Contact

Questions about this policy or the visual can be raised via the support
channel listed in the AppSource listing, or as an issue on the source
repository:
https://github.com/sergiopbi/RankedBarChart
