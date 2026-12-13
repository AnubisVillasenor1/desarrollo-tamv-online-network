import "server-only"

import { pool } from "@/lib/db"
import { withinBudget } from "@/lib/health"

export type RelatedTopic = { id: string; title: string }

/**
 * Conversaciones públicas del foro relacionadas con una pregunta. Son opiniones
 * de la comunidad, no fuentes de la respuesta. Falla en silencio: la base de
 * datos es opcional para consultar a Isabella.
 */
export async function findRelatedTopics(words: string[], limit = 3): Promise<RelatedTopic[]> {
  const patterns = words.filter((word) => word.length >= 4).slice(0, 6).map((word) => `%${word}%`)
  if (patterns.length === 0 || !process.env.DATABASE_URL) return []
  try {
    const result = await withinBudget(
      pool.query(
        `SELECT t.id, t.title FROM public.forum_topics t
          WHERE t.moderation_status = 'visible' AND t.title ILIKE ANY($1::text[])
          ORDER BY t.last_activity_at DESC LIMIT $2`,
        [patterns, limit],
      ),
      1_500,
    )
    return result.rows.map((row) => ({ id: String(row.id), title: String(row.title) }))
  } catch {
    return []
  }
}
