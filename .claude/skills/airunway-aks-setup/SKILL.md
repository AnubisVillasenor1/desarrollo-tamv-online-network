---
name: airunway-aks-setup
description: TAMV CROWN-governed AI Runway setup and AKS verification.
allowed-tools: Bash(kubectl:*)
---

# AI Runway AKS Ω — TAMV CROWN extension

Use Microsoft's upstream airunway-aks-setup flow as the source of truth for supported controller and provider versions. Do not invent CRD schemas or install components without verifying the installed controller.

Run the read-only diagnostic with tools/airunway-crown-evolved/scripts/preflight.py; use the optional server dry-run only against explicitly authorized contexts. GPU costs, cluster identity, separate human approval, rollback and evidence are mandatory before mutations.
