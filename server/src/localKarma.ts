import type { DbPool } from "./db.js";
import type { Karma } from "./karma.js";
import type { TopKarmaEntry } from "./verificaso.js";

function toKarma(given: number, received: number): Karma {
  return {
    initial: 5,
    given,
    received,
    total: 5 + given - received,
  };
}

/** Karma calculado con los karma_events locales (solo modo LOCAL_KARMA=1). */
export async function localKarmaForSub(
  pool: DbPool,
  sub: string,
): Promise<Karma> {
  const result = await pool.query<{ given: number; received: number }>(
    `select
       (select count(*)::int from karma_events where giver_sub = $1) as given,
       (select count(*)::int from karma_events where receiver_sub = $1) as received`,
    [sub],
  );
  const row = result.rows[0];
  return toKarma(Number(row?.given ?? 0), Number(row?.received ?? 0));
}

export async function localKarmaByUsername(
  pool: DbPool,
  username: string,
): Promise<{ user_id: string; username: string; karma: Karma } | null> {
  const result = await pool.query<{ sub: string; username: string }>(
    "select sub, username from users where lower(username) = lower($1) limit 1",
    [username],
  );
  const row = result.rows[0];
  if (!row || !row.username) return null;
  return {
    user_id: row.sub,
    username: row.username,
    karma: await localKarmaForSub(pool, row.sub),
  };
}

export async function localTopKarma(
  pool: DbPool,
  limit: number,
): Promise<TopKarmaEntry[]> {
  const result = await pool.query<{
    username: string;
    given: number;
    received: number;
  }>(
    `select username, given, received
       from (
         select u.username,
           (select count(*)::int from karma_events k where k.giver_sub = u.sub) as given,
           (select count(*)::int from karma_events k where k.receiver_sub = u.sub) as received
         from users u
         where u.username is not null and btrim(u.username) <> ''
       ) t
      order by (given - received) desc, given desc, username asc
      limit $1`,
    [limit],
  );
  return result.rows.map((row) => ({
    username: row.username,
    ...toKarma(Number(row.given), Number(row.received)),
  }));
}
