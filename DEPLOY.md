# Deploy Runbook (Windows / PowerShell)

Prereqs: Salesforce CLI v2.130.7+ (`sf --version`, `sf update`), Node.js v22+, an authorized Dev Hub.

> Confirm you are in the project root before every command. Stale sibling folders
> have caused wrong-org deploys before — `sf config get target-org` and check.

## 1. Create the scratch org
```powershell
sf org create scratch -d -f config/project-scratch-def.json -a advisor-cockpit
```

## 2. Deploy metadata (objects, fields, Apex, permission set)
```powershell
sf project deploy start -d force-app
```

## 3. Assign the permission set
```powershell
sf org assign permset -n Advisor_Cockpit
```

## 4. Load seed data
```powershell
sf data tree import -p data/data-plan.json
```

## 5. Run Apex tests (sanity)
```powershell
sf apex run test -n RiskServiceTest -r human -w 10
```

## 6. Build + deploy the React UI Bundle
Follow `react-src/HOW-TO-WIRE-THE-BUNDLE.md` to scaffold the bundle, copy in the
source, install packages, run `graphql:schema` + `graphql:codegen` + `build`, then:
```powershell
sf project deploy start
```

## 7. Open
```powershell
sf org open
```
Search your app label in the App Launcher.

## Notes
- Beta: scratch org / sandbox only, English default, no production deploy.
- If a field reads null in the app, check the running user's FLS first (permission set applied?).
- The `sf template generate ui-bundle` command requires the UI Bundle plugin bundled with
  CLI v2.130.7+. If it's missing, run `sf update`.
