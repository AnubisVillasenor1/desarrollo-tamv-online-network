"""Pinned research-source ingestion. Never executes imported source code."""
from __future__ import annotations
import argparse, hashlib, json, os, re, subprocess, tempfile
from pathlib import Path
from urllib.parse import urlsplit

EXT_OK={".py",".qs",".rs",".jl",".qasm",".c",".h",".md",".txt",".rst",".json",".yaml",".yml",".toml"}
MAX_FILE=2*1024*1024
MAX_TOTAL=50*1024*1024
MAX_FILES=5000
COMMIT_RE=re.compile(r"^[0-9a-f]{40}$")
NAME_RE=re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$")
SECRET_RE=[re.compile(p) for p in (r"-----BEGIN (?:RSA |EC |OPENSSH |PGP )?PRIVATE KEY-----",r"AKIA[0-9A-Z]{16}",r"gh[pousr]_[A-Za-z0-9]{20,}",r"xox[baprs]-[A-Za-z0-9-]{10,}",r"(?i)(?:api[_-]?key|access[_-]?token|secret[_-]?key)\s*[:=]\s*['\"][A-Za-z0-9_\-/.+=]{16,}['\"]")]
INJECT_RE=[re.compile(p,re.I) for p in (r"ignore (all |any )?(previous|prior|above) instructions",r"disregard (the )?(system|previous) prompt",r"you are now (?:in )?(?:dan|developer mode)",r"(?:reveal|print|exfiltrate).{0,40}(?:system prompt|api key|secret)",r"<\s*(?:system|assistant)\s*>",r"curl\s+[^\n|]*\|\s*(?:sh|bash)")]

def validate_url(url:str)->None:
    u=urlsplit(url)
    if u.scheme!="https" or u.hostname not in {"github.com","gitlab.com"} or u.username or u.password or u.port not in (None,443) or u.query or u.fragment:
        raise PermissionError("SOURCE_URL_NOT_ALLOWED")
    parts=[part for part in u.path.strip("/").split("/") if part]
    if len(parts)!=2 or any(part in {".",".."} for part in parts) or any(not re.fullmatch(r"[A-Za-z0-9_.-]+",part) for part in parts):
        raise PermissionError("SOURCE_URL_NOT_ALLOWED")

def git(*args:str)->str:
    env={"PATH":os.environ.get("PATH","/usr/bin:/bin"),"HOME":tempfile.gettempdir(),"GIT_TERMINAL_PROMPT":"0","GIT_CONFIG_NOSYSTEM":"1","GIT_CONFIG_GLOBAL":os.devnull,"GIT_ALLOW_PROTOCOL":"https"}
    r=subprocess.run(["git",*args],capture_output=True,text=True,env=env,timeout=120)
    if r.returncode: raise RuntimeError(f"GIT_FAILED:{args[0]}:{r.returncode}")
    return r.stdout.strip()

def safe_clone(url:str,dest:Path,commit:str)->str:
    validate_url(url)
    if not COMMIT_RE.fullmatch(commit or ""): raise PermissionError("COMMIT_NOT_PINNED")
    dest.mkdir(parents=True,exist_ok=False)
    git("init","-q",str(dest))
    git("-c","core.hooksPath=/dev/null","-c","protocol.file.allow=never","-C",str(dest),"fetch","--depth","1","--no-tags","--no-recurse-submodules",url,commit)
    git("-c","core.hooksPath=/dev/null","-C",str(dest),"checkout","--detach","-q","FETCH_HEAD")
    head=git("-C",str(dest),"rev-parse","HEAD")
    if head!=commit: raise PermissionError("COMMIT_MISMATCH")
    return head

def scan_text(text:str)->list[str]:
    found=[f"SECRET:{r.pattern[:60]}" for r in SECRET_RE if r.search(text)]
    found += [f"PROMPT_INJECTION:{r.pattern[:60]}" for r in INJECT_RE if r.search(text)]
    return found

def ingest(repo:Path,vault:Path,name:str)->tuple[dict[str,str],list]:
    if not NAME_RE.fullmatch(name) or name in {".",".."}: raise ValueError("INVALID_SOURCE_NAME")
    root=repo.resolve(strict=True); vault.mkdir(parents=True,exist_ok=True); out=vault/name
    if out.exists() or out.is_symlink(): raise FileExistsError("VAULT_DESTINATION_EXISTS")
    out.mkdir(mode=0o700); manifest={}; quarantine=[]; total=0; count=0
    for current,dirs,files in os.walk(root,followlinks=False):
        base=Path(current)
        for d in list(dirs):
            p=base/d
            if p.is_symlink(): quarantine.append([str(p.relative_to(root)),"SYMLINK_DIR"]); dirs.remove(d)
            elif d.startswith(".") or d in {".git",".hg",".svn"}: dirs.remove(d)
        for f in files:
            src=base/f; rel=src.relative_to(root)
            if src.is_symlink(): quarantine.append([str(rel),"SYMLINK"]); continue
            if src.suffix.lower() not in EXT_OK: continue
            try:
                st=src.stat(follow_symlinks=False)
                if not src.is_file() or st.st_size>MAX_FILE: quarantine.append([str(rel),"SIZE_OR_TYPE"]); continue
                count+=1; total+=st.st_size
                if count>MAX_FILES or total>MAX_TOTAL: quarantine.append([str(rel),"TOTAL_LIMIT"]); break
                raw=src.read_bytes()
                if b"\0" in raw: quarantine.append([str(rel),"BINARY"]); continue
                try: text=raw.decode("utf-8")
                except UnicodeDecodeError: quarantine.append([str(rel),"INVALID_UTF8"]); continue
                findings=scan_text(text)
                if findings: quarantine.append([str(rel),findings]); continue
                dst=out/rel
                if out.resolve() not in dst.resolve().parents: quarantine.append([str(rel),"PATH_TRAVERSAL"]); continue
                dst.parent.mkdir(parents=True,exist_ok=True)
                with dst.open("xb") as h: h.write(raw)
                dst.chmod(0o444); manifest[str(rel).replace(os.sep,"/")]=hashlib.sha256(raw).hexdigest()
            except OSError as exc: quarantine.append([str(rel),f"IO_ERROR:{type(exc).__name__}"])
    for current,dirs,_ in os.walk(out,topdown=False):
        for d in dirs: (Path(current)/d).chmod(0o555)
        Path(current).chmod(0o555)
    return dict(sorted(manifest.items())),quarantine

def build_manifest(name:str,url:str,commit:str,files:dict[str,str])->dict:
    if not COMMIT_RE.fullmatch(commit or ""): raise ValueError("COMMIT_NOT_PINNED")
    body={"schema":"tamv-ingest-manifest/v1","repo":name,"url":url,"commit":commit,"files":dict(sorted(files.items()))}
    digest=hashlib.sha256(json.dumps(body,sort_keys=True,separators=(",",":"),ensure_ascii=False).encode()).hexdigest()
    return {**body,"manifest_sha256":digest}

def main()->int:
    ap=argparse.ArgumentParser(description=__doc__); ap.add_argument("--url",required=True); ap.add_argument("--commit",required=True); ap.add_argument("--name",required=True); ap.add_argument("--vault",type=Path,required=True); ap.add_argument("--manifest",type=Path,required=True); a=ap.parse_args()
    with tempfile.TemporaryDirectory(prefix="tamv-ingest-") as t:
        head=safe_clone(a.url,Path(t)/"repo",a.commit); files,quarantine=ingest(Path(t)/"repo",a.vault,a.name)
    m=build_manifest(a.name,a.url,head,files); a.manifest.parent.mkdir(parents=True,exist_ok=True); a.manifest.write_text(json.dumps({"manifest":m,"quarantine":quarantine},indent=2)+"\n",encoding="utf-8")
    print(json.dumps({"commit":head,"accepted_files":len(files),"quarantined_items":len(quarantine),"manifest_sha256":m["manifest_sha256"]})); return 0
if __name__=="__main__": raise SystemExit(main())
