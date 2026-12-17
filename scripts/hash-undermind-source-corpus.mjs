#!/usr/bin/env node
import { createHash } from "node:crypto";
import { readdir, readFile, stat, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const args=process.argv.slice(2);
let root="docs/research/undermind/source-documents",out="undermind-source-hashes.json";
for(let i=0;i<args.length;i++){if(args[i]==="--root")root=args[++i];else if(args[i]==="--out")out=args[++i];else if(args[i]==="--help"){console.log("Usage: node scripts/hash-undermind-source-corpus.mjs [--root <directory>] [--out <file>]");process.exit(0);}else throw new Error("Unknown argument: "+args[i]);}
const hash=b=>createHash("sha256").update(b).digest("hex");
async function walk(dir){const result=[];for(const entry of await readdir(dir,{withFileTypes:true})){const full=path.join(dir,entry.name);if(entry.isSymbolicLink())throw new Error("Symlink rejected: "+full);if(entry.isDirectory())result.push(...await walk(full));else if(entry.isFile())result.push(full);}return result;}
async function main(){const rootAbs=path.resolve(root),files=(await walk(rootAbs)).sort();const records=[];for(const file of files){const bytes=await readFile(file),text=bytes.toString("utf8");const statInfo=await stat(file);const front=text.match(/^---\n([\s\S]*?)\n---\n(?:\n)?/);let sourcePath=null,workspaceId=null,sourceSystem=null,bodyHash=null;if(front){const fm=front[1];sourcePath=(fm.match(/^source_path:\s*(.*)$/m)||[])[1]??null;workspaceId=(fm.match(/^source_workspace_id:\s*(.*)$/m)||[])[1]??null;sourceSystem=(fm.match(/^source_system:\s*(.*)$/m)||[])[1]??null;bodyHash=hash(text.slice(front[0].length));}records.push({path:path.relative(process.cwd(),file).replaceAll(path.sep,"/"),sizeBytes:statInfo.size,fileSha256:hash(bytes),sourceBodySha256:bodyHash,sourceSystem,sourceWorkspaceId:workspaceId,sourcePath,verification:"destination_integrity_only"});}
const manifest={schemaVersion:"tamv.undermind.destination-integrity.v1",generatedAt:new Date().toISOString(),root:path.relative(process.cwd(),rootAbs).replaceAll(path.sep,"/"),recordCount:records.length,algorithm:"SHA-256",meaning:"Hashes cover the destination repository snapshot. They do not prove source authenticity, legal rights, source completeness, or that a PDF binary was transferred.",records};await mkdir(path.dirname(path.resolve(out)),{recursive:true});await writeFile(out,JSON.stringify(manifest,null,2)+"\n","utf8");console.log(JSON.stringify({out:path.resolve(out),recordCount:records.length,algorithm:"SHA-256"}));}
main().catch(e=>{console.error("Source corpus hashing failed closed:",e.message);process.exitCode=1;});
