import type { PoolClient } from "pg";
import type { DbPool } from "./db.js";
import type { ItemRow, PhotoRow } from "./models.js";
import { isUuid } from "./pagination.js";

type Queryable = DbPool | PoolClient;

export interface ApiPhoto {
  id: string;
  w: number;
  h: number;
}

export interface ApiAuthor {
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
}

export interface ApiItem {
  id: string;
  title: string;
  description: string;
  status: string;
  created_at: string;
  photos: ApiPhoto[];
  author: ApiAuthor | null;
  reports_count?: number;
}

export const ITEM_SELECT = `
  select
    i.id, i.author_sub, i.title, i.description, i.status,
    i.receiver_sub, i.gifted_at, i.deleted_at, i.created_at,
    p.username, p.display_name, p.avatar_url
  from items i
  join users p on p.sub = i.author_sub
`;

/**
 * Carga las fotos de varios items en una sola consulta y las agrupa por item,
 * ordenadas por `position`.
 */
export async function loadPhotosByItem(
  pool: Queryable,
  itemIds: string[],
): Promise<Map<string, PhotoRow[]>> {
  const grouped = new Map<string, PhotoRow[]>();
  if (itemIds.length === 0) return grouped;

  const result = await pool.query<PhotoRow>(
    `select id, item_id, position, file, bytes, width, height
     from item_photos
     where item_id = any($1::uuid[])
     order by item_id, position`,
    [itemIds],
  );

  for (const photo of result.rows) {
    const list = grouped.get(photo.item_id);
    if (list) list.push(photo);
    else grouped.set(photo.item_id, [photo]);
  }

  return grouped;
}

/**
 * Serializa un item. `author` es null sin sesión: la decisión se toma en el
 * servidor y nunca se envía el sub del autor en el feed anónimo.
 */
export function serializeItem(
  row: ItemRow,
  photos: PhotoRow[],
  includeAuthor: boolean,
  reportsCount?: number,
): ApiItem {
  const item: ApiItem = {
    id: row.id,
    title: row.title,
    description: row.description,
    status: row.status,
    created_at: row.created_at.toISOString(),
    photos: photos.map((photo) => ({
      id: photo.id,
      w: photo.width,
      h: photo.height,
    })),
    author: includeAuthor
      ? {
          username: row.username,
          display_name: row.display_name,
          avatar_url: row.avatar_url,
        }
      : null,
  };
  if (reportsCount !== undefined) item.reports_count = reportsCount;
  return item;
}

/** Número de reportes de un material. */
export async function countReports(
  pool: DbPool,
  itemId: string,
): Promise<number> {
  const result = await pool.query<{ count: number }>(
    "select count(*)::int as count from item_reports where item_id = $1",
    [itemId],
  );
  return Number(result.rows[0]?.count ?? 0);
}

/** Lista de materiales reportados (solo para admins), de más a menos reportes. */
export async function listReportedItems(pool: DbPool): Promise<ApiItem[]> {
  const result = await pool.query<ItemRow & { reports_count: number }>(
    `select
       i.id, i.author_sub, i.title, i.description, i.status,
       i.receiver_sub, i.gifted_at, i.deleted_at, i.created_at,
       p.username, p.display_name, p.avatar_url,
       r.reports_count
     from items i
     join users p on p.sub = i.author_sub
     join (
       select item_id, count(*)::int as reports_count
         from item_reports
        group by item_id
     ) r on r.item_id = i.id
     where i.status <> 'borrado'
     order by r.reports_count desc, i.created_at desc
     limit 200`,
  );
  const photos = await loadPhotosByItem(
    pool,
    result.rows.map((row) => row.id),
  );
  return result.rows.map((row) =>
    serializeItem(row, photos.get(row.id) ?? [], true, row.reports_count),
  );
}

/** Items publicados por una persona (sin borrados, incluidos los regalados). */
export async function listItemsByAuthor(
  pool: DbPool,
  authorSub: string,
  includeAuthor: boolean,
): Promise<ApiItem[]> {
  const result = await pool.query<ItemRow>(
    `${ITEM_SELECT}
     where i.author_sub = $1 and i.status <> 'borrado'
     order by i.created_at desc, i.id desc
     limit 100`,
    [authorSub],
  );

  const photos = await loadPhotosByItem(
    pool,
    result.rows.map((row) => row.id),
  );

  return result.rows.map((row) =>
    serializeItem(row, photos.get(row.id) ?? [], includeAuthor),
  );
}

/** Ficha individual. Los items borrados no se exponen. */
export async function getItemDetail(
  pool: DbPool,
  id: string,
  includeAuthor: boolean,
): Promise<ApiItem | null> {
  if (!isUuid(id)) return null;

  const result = await pool.query<ItemRow>(
    `${ITEM_SELECT} where i.id = $1 and i.status <> 'borrado'`,
    [id],
  );
  const row = result.rows[0];
  if (!row) return null;

  const photos = await loadPhotosByItem(pool, [row.id]);
  return serializeItem(row, photos.get(row.id) ?? [], includeAuthor);
}
