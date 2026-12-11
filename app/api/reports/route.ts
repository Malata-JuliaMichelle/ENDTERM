import { NextResponse } from "next/server";

interface StoredMutation {
  fingerprint: string;
  status: number;
  body: Record<string, unknown>;
  createdAt: number;
}

const TTL_MS = 15 * 60 * 1000;
const mutationCache = new Map<string, StoredMutation>();

function pruneCache(now: number) {
  for (const [key, entry] of mutationCache.entries()) {
    if (now - entry.createdAt > TTL_MS) {
      mutationCache.delete(key);
    }
  }
}

export async function POST(request: Request) {
  const now = Date.now();
  pruneCache(now);

  const idempotencyKey = request.headers.get("Idempotency-Key")?.trim();
  if (!idempotencyKey) {
    return NextResponse.json(
      { ok: false, error: "Missing required Idempotency-Key header." },
      { status: 400 }
    );
  }

  let body: {
    action?: "create-report" | "update-status" | "update-profile";
    title?: string;
    location?: string;
    description?: string;
    attachment?: string;
    priority?: string;
    category?: string;
    reportId?: string;
    status?: string;
    fullName?: string;
    email?: string;
    universityId?: string;
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const action = body.action ?? "create-report";
  const fingerprint = JSON.stringify({
    action,
    title: body.title?.trim(),
    location: body.location?.trim(),
    reportId: body.reportId,
    status: body.status,
    fullName: body.fullName?.trim(),
    email: body.email?.trim().toLowerCase(),
    universityId: body.universityId?.trim(),
  });

  const existing = mutationCache.get(idempotencyKey);
  if (existing) {
    if (existing.fingerprint !== fingerprint) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Idempotency-Key conflict: key already used for a different payload.",
        },
        {
          status: 409,
          headers: {
            "X-Idempotent-Replayed": "true",
            "Idempotency-Key": idempotencyKey,
          },
        }
      );
    }

    return NextResponse.json(
      {
        ...existing.body,
        replayed: true,
      },
      {
        status: existing.status,
        headers: {
          "X-Idempotent-Replayed": "true",
          "Idempotency-Key": idempotencyKey,
        },
      }
    );
  }

  if (action === "create-report") {
    if (!body.title?.trim() || !body.location?.trim() || !body.description?.trim()) {
      return NextResponse.json(
        {
          ok: false,
          error: "Please fill in the report title, campus location, and description.",
        },
        { status: 422 }
      );
    }

    const responsePayload = {
      ok: true,
      action: "create-report",
      idempotencyKey,
      replayed: false,
      submittedAt: new Date(now).toISOString().slice(0, 10),
    };

    mutationCache.set(idempotencyKey, {
      fingerprint,
      status: 201,
      body: responsePayload,
      createdAt: now,
    });

    return NextResponse.json(responsePayload, {
      status: 201,
      headers: {
        "X-Idempotent-Replayed": "false",
        "Idempotency-Key": idempotencyKey,
      },
    });
  }

  const responsePayload = {
    ok: true,
    action,
    idempotencyKey,
    replayed: false,
    updatedAt: new Date(now).toISOString(),
  };

  mutationCache.set(idempotencyKey, {
    fingerprint,
    status: 200,
    body: responsePayload,
    createdAt: now,
  });

  return NextResponse.json(responsePayload, {
    status: 200,
    headers: {
      "X-Idempotent-Replayed": "false",
      "Idempotency-Key": idempotencyKey,
    },
  });
}
