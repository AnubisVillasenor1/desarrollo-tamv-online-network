// Proyecto impulsado con tecnología latinoamericana TAMV ONLINE NETWORK · Orgullosamente Realmontenses
import { db } from "@/lib/db";
import type { Db } from "./db-util.ts";

export const store: Db = db as unknown as Db;
