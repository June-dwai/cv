export function requireTestDatabase() {
  const url = new URL(process.env.DATABASE_URL || "file:///");
  if (!["localhost", "127.0.0.1"].includes(url.hostname) || url.pathname !== "/cv_test") {
    throw new Error("Tests require a disposable localhost database named cv_test.");
  }
}
