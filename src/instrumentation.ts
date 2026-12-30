export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.NEXT_PHASE !== "phase-production-build") {
    try {
      const { boot } = await import("./services/boot");
      await boot();
    } catch (error) {
      // A database problem must never prevent the server from starting.
      // Previously this import rejected (src/db threw during evaluation when
      // DATABASE_URL was missing) and the failure of the instrumentation hook
      // made Next.js answer HTTP 500 for every route, static pages included.
      console.error("[boot] startup tasks failed; the server will still start.", error);
    }
  }
}
