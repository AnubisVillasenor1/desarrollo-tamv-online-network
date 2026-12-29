from fastapi import FastAPI, HTTPException
from .incidents import IncidentRegistry
from .crown import CrownOffice
from .standards import StandardsRegistry
from .data import DataProvenance
from .capacity import CapacitySandbox
from .audit import AuditReport
from .interop import InteropExporter
from .forum import ForumTracker
from .crypto import Ed25519Signer
import sqlite3

app = FastAPI(title="TAMV Isabella Terminus V6 — Governance Evolution API")
conn = sqlite3.connect("tamv_gov.db", check_same_thread=False)
conn.row_factory = sqlite3.Row
signer = Ed25519Signer()
incidents = IncidentRegistry(conn, signer)
crown = CrownOffice(conn, signer)
standards = StandardsRegistry(conn, signer)
data = DataProvenance(conn, signer)
capacity = CapacitySandbox(conn, signer)
audit = AuditReport(conn, signer)
interop = InteropExporter(conn, signer)
forum = ForumTracker(conn, signer)

@app.post("/api/v1/incidents/report")
def report_incident(tenant_id: str, taxonomy: str, severity: int, horizon_months: int, vulnerable_groups: list, status: str, crown_decision: str, actor_did: str):
    return {"incident_id": incidents.report(tenant_id, taxonomy, severity, horizon_months, vulnerable_groups, status, crown_decision, actor_did)}

@app.get("/api/v1/incidents/risk-pulse")
def risk_pulse(horizon_months: int = 18):
    return incidents.risk_pulse(horizon_months)

@app.get("/api/v1/incidents/heat-map")
def heat_map():
    return incidents.heat_map()

@app.post("/api/v1/crown/decide")
def crown_decide(tenant_id: str, action: str, actor_did: str, identity: bool, authority: bool, policy: bool, evidence: bool, safety: bool, override_human: str = None):
    return crown.decide(tenant_id, action, actor_did, identity, authority, policy, evidence, safety, override_human)

@app.post("/api/v1/standards/register")
def register_standard(tenant_id: str, standard_id: str, source: str, title: str, status: str, gap: str, actor_did: str):
    return {"standard_id": standards.register(tenant_id, standard_id, source, title, status, gap, actor_did)}

@app.get("/api/v1/standards/gaps")
def standards_gaps():
    return standards.gaps()

@app.post("/api/v1/data/register")
def register_data(tenant_id: str, asset_id: str, source: str, consent: str, language: str, diversity_score: float, actor_did: str):
    return {"asset_id": data.register(tenant_id, asset_id, source, consent, language, diversity_score, actor_did)}

@app.get("/api/v1/data/diversity")
def data_diversity():
    return data.diversity_report()

@app.post("/api/v1/capacity/register")
def register_capacity(tenant_id: str, module_id: str, title: str, language: str, sdg: str, alc_relevance: int, actor_did: str):
    return {"module_id": capacity.register(tenant_id, module_id, title, language, sdg, alc_relevance, actor_did)}

@app.get("/api/v1/capacity/spanish")
def spanish_modules():
    return capacity.spanish_modules()

@app.get("/api/v1/capacity/alc")
def alc_alignment():
    return capacity.alc_alignment()

@app.get("/api/v1/audit/report")
def audit_report(tenant_id: str):
    return audit.generate(tenant_id)

@app.get("/api/v1/interop/incidents")
def interop_incidents(tenant_id: str):
    return interop.export_incidents(tenant_id)

@app.get("/api/v1/interop/crown")
def interop_crown(tenant_id: str):
    return interop.export_crown_decisions(tenant_id)

@app.get("/api/v1/interop/standards")
def interop_standards():
    return interop.export_standards()

@app.get("/api/v1/interop/data")
def interop_data():
    return interop.export_data_assets()

@app.get("/api/v1/interop/capacity")
def interop_capacity():
    return interop.export_learning_modules()

@app.post("/api/v1/forum/register")
def register_forum(tenant_id: str, participation_id: str, forum: str, status: str, deadline: str, actor_did: str):
    return {"participation_id": forum.register(tenant_id, participation_id, forum, status, deadline, actor_did)}

@app.get("/api/v1/forum/upcoming")
def forum_upcoming():
    return forum.upcoming()
