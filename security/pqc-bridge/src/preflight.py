"""Deterministic preflight. Production cryptographic operations remain disabled."""
from __future__ import annotations
import argparse, importlib.metadata, json, re, shutil, subprocess, sys
from typing import Any

def openssl_capabilities() -> dict[str, Any]:
    executable = shutil.which("openssl")
    if not executable:
        return {"available": False, "version": None, "versionAtLeast3_5": False, "mlKem768": False, "mlDsa65": False, "errorCode": "OPENSSL_NOT_AVAILABLE"}
    results = {}
    try:
        for key, args in {
            "version": ["version"],
            "kem": ["list", "-kem-algorithms"],
            "signature": ["list", "-signature-algorithms"],
        }.items():
            results[key] = subprocess.run([executable, *args], capture_output=True, text=True, timeout=5, stdin=subprocess.DEVNULL, check=False)
    except (OSError, subprocess.TimeoutExpired):
        return {"available": False, "version": None, "versionAtLeast3_5": False, "mlKem768": False, "mlDsa65": False, "errorCode": "OPENSSL_PROBE_FAILED"}
    version = results["version"].stdout.strip()
    match = re.search(r"OpenSSL\s+(\d+)\.(\d+)\.(\d+)", version)
    version_ok = bool(match and tuple(map(int, match.groups())) >= (3, 5, 0))
    kem_text = results["kem"].stdout + results["kem"].stderr
    dsa_text = results["signature"].stdout + results["signature"].stderr
    kem_ok = results["kem"].returncode == 0 and re.search(r"ML[-_ ]?KEM[-_ ]?768|MLKEM768", kem_text, re.I) is not None
    dsa_ok = results["signature"].returncode == 0 and re.search(r"ML[-_ ]?DSA[-_ ]?65|MLDSA65", dsa_text, re.I) is not None
    return {
        "available": results["version"].returncode == 0,
        "version": version,
        "versionAtLeast3_5": version_ok,
        "mlKem768": bool(kem_ok),
        "mlDsa65": bool(dsa_ok),
        "errorCode": None if version_ok and kem_ok and dsa_ok else "REQUIRED_OPENSSL_PQC_ALGORITHMS_UNAVAILABLE",
    }

def check(mode: str) -> dict[str, Any]:
    blockers: list[str] = []
    if mode not in {"lab", "production"}:
        blockers.append("MODE_INVALID")
    openssl = openssl_capabilities()
    if not openssl.get("versionAtLeast3_5") or not openssl.get("mlKem768") or not openssl.get("mlDsa65"):
        blockers.append("OPENSSL_PQC_CAPABILITIES_UNAVAILABLE")
    packages = {}
    for name in ("cryptography", "fastapi", "uvicorn"):
        try:
            packages[name] = importlib.metadata.version(name)
        except importlib.metadata.PackageNotFoundError:
            packages[name] = None
            blockers.append("PYTHON_DEPENDENCY_MISSING:" + name)
    production_blockers = [
        "NO_NATIVE_OR_HSM_CRYPTO_BACKEND",
        "TEMPORARY_FILESYSTEM_KEY_MATERIAL",
        "NO_AUTHENTICATED_FEDERATION_KEY_REGISTRY_OR_REVOCATION",
        "NO_MULTI_HOST_REPLAY_STORE",
        "NO_INDEPENDENT_CRYPTOGRAPHIC_REVIEW",
        "NO_ACVP_INTEROPERABILITY_OR_FUZZ_EVIDENCE",
    ]
    if mode == "production":
        blockers.extend(["PRODUCTION_BACKEND_NOT_IMPLEMENTED", *production_blockers])
    return {
        "schema": "tamv.pqc.preflight.v1",
        "mode": mode,
        "status": "DENY" if blockers else "LAB_READY",
        "blockers": sorted(set(blockers)),
        "openssl": openssl,
        "pythonPackages": packages,
        "productionReady": False,
        "productionOperationsEnabled": False,
        "networkAccessRequiredForIngestion": True,
        "candidateCodeExecuted": False,
    }

def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--mode", choices=("lab", "production"), default="lab")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args(argv)
    report = check(args.mode)
    if args.json:
        print(json.dumps(report, indent=2, ensure_ascii=False))
    else:
        print("TAMV PQC preflight:", report["status"])
        print("Mode:", report["mode"])
        print("OpenSSL:", report["openssl"].get("version") or "unavailable")
        print("ML-KEM-768:", report["openssl"].get("mlKem768"))
        print("ML-DSA-65:", report["openssl"].get("mlDsa65"))
        print("Production ready: NO")
        for blocker in report["blockers"]:
            print("BLOCKER:", blocker)
    return 0 if report["status"] == "LAB_READY" else 1

if __name__ == "__main__":
    raise SystemExit(main())
