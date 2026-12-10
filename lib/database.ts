import postgres from "postgres";

let client: postgres.Sql | undefined;

export function getSql() {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) return null;
  client ??= postgres(url, { max: 1, prepare: false, idle_timeout: 20, connect_timeout: 15 });
  return client;
}
