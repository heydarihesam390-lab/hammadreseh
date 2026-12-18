# Documentation

[English](README.md) · [فارسی](README.fa.md) · [Project overview](../README.md)

This directory contains architecture notes, platform audits, feature comparisons, and QA instructions. Some documents are historical engineering records; read their status and limitations before treating a proposal as implemented behaviour.

## Guides

| Document | Purpose |
|---|---|
| [Design systems plan](design-systems-plan.md) · [فارسی](design-systems-plan.fa.md) | Shared architecture and current status of the four web design languages. |
| [iPhone design system](iphone-design-system.md) · [فارسی](iphone-design-system.fa.md) | iPhone-inspired **web** theme, iOS HIG research, implementation decisions, and browser verification. It is not the native SwiftUI app. |
| [iPhone icon audit](iphone-icon-audit.md) · [فارسی](iphone-icon-audit.fa.md) | Icon sourcing, licensing notes, and the iPhone theme's current icon presentation. |
| [Windows 11 design architecture](windows-11-design-architecture.md) · [فارسی](windows-11-design-architecture.fa.md) | Research and proposal for the Windows 11 web theme. The document labels proposals and unverified assumptions; it is not proof that every proposal shipped. |
| [QA scripts](qa-scripts/README.md) | How to run the retained Playwright checks and what each script covers. |
| [Feature comparison](dayamooz-comparison.md) | A repository-based feature snapshot compared with Dayamooz. |

## Language editions

The project overview, native iOS guide, changelog, copyright notice, and feature comparison provide English and Persian editions. Long-form technical reports remain English-first. Persian companion summaries are provided for the main architecture and platform-audit documents; code identifiers and Persian UI labels are retained as written.

## Important distinctions

- The iPhone design system described in the web audits is a browser-based visual implementation.
- The native iOS application is the separate SwiftUI project under [`../ios/`](../ios/).
- A documented proposal, test script, or screenshot does not by itself establish that a feature is shipped or verified on physical hardware.
- Screenshots are retained under [`screenshots/`](screenshots/).
