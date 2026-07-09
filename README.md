# Advisor Cockpit — Salesforce Multi-Framework (React) Demo

A high-density financial-advisor book-of-business console built on **Salesforce
Multi-Framework** (React on the Agentforce 360 Platform, Open Beta). It's an SE
demo asset that proves what React does on-platform that LWC/SLDS can't easily
match: a virtualized data grid, bring-your-own design system, rich charting, and
the React ecosystem — all against governed Salesforce data.

## What's in here

| Path | What it is |
|---|---|
| `GUIDE.md` | Full walkthrough: the demo concept, `createDataSDK` + GraphQL pattern (basic → production), and a demo talk-track |
| `DEPLOY.md` | Step-by-step Windows/PowerShell deploy runbook |
| `force-app/main/default/objects/` | `Account` custom fields + `Financial_Account__c` object & fields |
| `force-app/main/default/classes/` | `RiskService` Apex REST endpoint + test class |
| `force-app/main/default/permissionsets/` | `Advisor_Cockpit` permission set |
| `data/` | Seed households + financial accounts (`sf data import tree`) |
| `react-src/` | React SDK/hook/component source + bundle-wiring instructions |

## Quick start
```powershell
sf org create scratch -d -f config/project-scratch-def.json -a advisor-cockpit
sf project deploy start -d force-app
sf org assign permset -n Advisor_Cockpit
sf data tree import -p data/data-plan.json
sf apex run test -n RiskServiceTest -r human -w 10
```
Then follow `react-src/HOW-TO-WIRE-THE-BUNDLE.md` to build and deploy the React app.

## Data model (FSC-free, deploys in any scratch org)
- `Account` = Household: `AUM__c`, `Segment__c`, `Risk_Tier__c`, `Last_Review_Date__c`, `Held_Away_Assets__c`
- `Contact` = primary client (standard)
- `Financial_Account__c` = investment accounts: `Account__c` (lookup), `Type__c`, `Balance__c`, `YTD_Return__c`

## Beta constraints
Scratch org / sandbox only, English default, no production deploy, no Lightning App
Builder drag-and-drop yet. See `GUIDE.md` for the full list.
