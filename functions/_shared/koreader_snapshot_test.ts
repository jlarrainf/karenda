type Row = Record<string, string | boolean | null>;

interface SnapshotEvent {
  id: string;
  start_at: string;
  end_at: string | null;
  all_day: boolean;
}

const OWNER_ID = "00000000-0000-4000-8000-000000000001";

function eventRow(id: string, isAllDay: boolean, startAt: string, endAt: string | null): Row {
  return {
    id,
    kind: "personal",
    title: id,
    start_at: startAt,
    end_at: endAt,
    is_all_day: isAllDay,
    status: "pending",
    updated_at: "2026-12-01T00:00:00+00:00",
  };
}

/** Applies a PostgREST `(and(...),and(...))` filter; a null never matches. */
function matchesOrFilter(row: Row, filter: string): boolean {
  return [...filter.matchAll(/and\(([^)]*)\)/g)].some(([, group]) =>
    group.split(",").every((condition) => {
      const [, column, operator, expected] = /^(\w+)\.(\w+)\.(.+)$/.exec(condition) ?? [];
      const actual = row[column];
      if (actual === null || actual === undefined) return false;
      if (operator === "eq") return String(actual) === expected;
      const difference = Date.parse(String(actual)) - Date.parse(expected);
      if (operator === "gte") return difference >= 0;
      if (operator === "gt") return difference > 0;
      if (operator === "lt") return difference < 0;
      throw new Error(`Unexpected operator ${operator}.`);
    })
  );
}

function respond(url: URL, method: string, events: Row[]): Response {
  if (method === "PATCH") return new Response(null, { status: 204 });
  switch (url.pathname) {
    case "/rest/v1/device_tokens":
      return Response.json([
        { id: "device", owner_id: OWNER_ID, scopes: ["read:snapshot"], revoked_at: null, expires_at: null },
      ]);
    case "/rest/v1/events":
      return Response.json(events.filter((row) => matchesOrFilter(row, url.searchParams.get("or") ?? "")));
    case "/rest/v1/subjects":
    case "/rest/v1/personal_groups":
    case "/rest/v1/notes":
      return Response.json([]);
    default:
      throw new Error(`Unexpected request to ${url.pathname}.`);
  }
}

async function requestSnapshotEvents(events: Row[], query: string): Promise<SnapshotEvent[]> {
  Deno.env.set("SUPABASE_URL", "https://project.supabase.co");
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "test-key");
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (input, init) => {
    const request = new Request(input, init);
    return Promise.resolve(respond(new URL(request.url), request.method, events));
  };
  try {
    // The handler reads its environment while it loads.
    const { default: handle } = await import("../karenda-koreader-snapshot.ts");
    const response = await handle(
      new Request(`https://project.supabase.co/functions/v1/karenda-koreader-snapshot?${query}`, {
        headers: { Authorization: "Bearer device-token" },
      }),
    );
    const body = await response.json();
    if (response.status !== 200) throw new Error(`Unexpected status ${response.status}: ${JSON.stringify(body)}`);
    return body.events;
  } finally {
    globalThis.fetch = originalFetch;
  }
}

Deno.test("the snapshot sends every event of the window, with or without an end", async () => {
  const events = await requestSnapshotEvents([
    eventRow("all-day-before", true, "2026-12-31T00:00:00+00:00", null),
    eventRow("all-day-first", true, "2027-01-01T00:00:00+00:00", null),
    eventRow("all-day-last", true, "2027-01-09T00:00:00+00:00", null),
    eventRow("all-day-after", true, "2027-01-10T00:00:00+00:00", null),
    eventRow("range-ending-first", true, "2026-12-28T00:00:00+00:00", "2027-01-01T00:00:00+00:00"),
    eventRow("range-ended", true, "2026-12-28T00:00:00+00:00", "2026-12-31T00:00:00+00:00"),
    eventRow("range-inside", true, "2027-01-04T00:00:00+00:00", "2027-01-05T00:00:00+00:00"),
    eventRow("timed-before", false, "2027-01-01T02:59:00+00:00", null),
    eventRow("timed-first", false, "2027-01-01T03:00:00+00:00", null),
    eventRow("timed-crossing", false, "2027-01-01T01:00:00+00:00", "2027-01-01T05:00:00+00:00"),
  ], "from=2027-01-01&to=2027-01-10&timezone=America%2FSantiago");

  const ids = events.map((event) => event.id).sort().join(" ");
  const expected = "all-day-first all-day-last range-ending-first range-inside timed-crossing timed-first";
  if (ids !== expected) throw new Error(`Expected "${expected}", received "${ids}".`);

  const allDay = events.find((event) => event.id === "all-day-first");
  if (allDay?.start_at !== "2027-01-01" || allDay.end_at !== null || !allDay.all_day) {
    throw new Error(`Unexpected all-day projection: ${JSON.stringify(allDay)}`);
  }
});
