import { NextResponse } from "next/server";

interface IdempotentRecord {
  fingerprint: string;
  status: number;
  body: Record<string, unknown>;
  createdAt: number;
}

// Server-side idempotency store (TTL: 15 minutes) and in-memory account password ledger
const IDEMPOTENCY_TTL_MS = 15 * 60 * 1000;
const idempotencyStore = new Map<string, IdempotentRecord>();
const passwordStore = new Map<string, string>();

function pruneExpiredKeys(now: number) {
  for (const [key, record] of idempotencyStore.entries()) {
    if (now - record.createdAt > IDEMPOTENCY_TTL_MS) {
      idempotencyStore.delete(key);
    }
  }
}

export async function POST(request: Request) {
  const now = Date.now();
  pruneExpiredKeys(now);

  const idempotencyKey = request.headers.get("Idempotency-Key")?.trim();
  if (!idempotencyKey) {
    return NextResponse.json(
      {
        ok: false,
        error: "Missing required Idempotency-Key header.",
      },
      { status: 400 }
    );
  }

  let payload: {
    action?: "login" | "forgot-password" | "reset-password" | "change-password";
    email?: string;
    password?: string;
    currentPassword?: string;
    newPassword?: string;
  };

  try {
    payload = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const action = payload.action ?? "login";
  const normalizedEmail = (payload.email ?? "").trim().toLowerCase();
  const fingerprint = `${action}:${normalizedEmail}`;

  // Check if this Idempotency-Key was already processed
  const existing = idempotencyStore.get(idempotencyKey);
  if (existing) {
    if (existing.fingerprint !== fingerprint) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Idempotency-Key was already used with different request parameters.",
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

  // Validate email format
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!normalizedEmail || !emailRegex.test(normalizedEmail)) {
    const errorBody = {
      ok: false,
      error: "Please enter a valid registered email address.",
    };
    return NextResponse.json(errorBody, { status: 422 });
  }

  if (action === "forgot-password") {
    const responseBody = {
      ok: true,
      action: "forgot-password",
      message: `Password recovery link verified for ${normalizedEmail}. You may set your new password below.`,
      idempotencyKey,
      replayed: false,
      timestamp: new Date(now).toISOString(),
    };

    idempotencyStore.set(idempotencyKey, {
      fingerprint,
      status: 200,
      body: responseBody,
      createdAt: now,
    });

    return NextResponse.json(responseBody, {
      status: 200,
      headers: {
        "X-Idempotent-Replayed": "false",
        "Idempotency-Key": idempotencyKey,
      },
    });
  }

  if (action === "reset-password") {
    const newPassword = payload.newPassword ?? "";
    if (newPassword.length < 6) {
      return NextResponse.json(
        {
          ok: false,
          error: "New password must be at least 6 characters long.",
        },
        { status: 422 }
      );
    }

    passwordStore.set(normalizedEmail, newPassword);

    const responseBody = {
      ok: true,
      action: "reset-password",
      message:
        "Your password has been reset successfully. Please log in with your new password.",
      idempotencyKey,
      replayed: false,
      timestamp: new Date(now).toISOString(),
    };

    idempotencyStore.set(idempotencyKey, {
      fingerprint,
      status: 200,
      body: responseBody,
      createdAt: now,
    });

    return NextResponse.json(responseBody, {
      status: 200,
      headers: {
        "X-Idempotent-Replayed": "false",
        "Idempotency-Key": idempotencyKey,
      },
    });
  }

  if (action === "change-password") {
    const currentPassword = payload.currentPassword ?? "";
    const newPassword = payload.newPassword ?? "";

    if (!currentPassword) {
      return NextResponse.json(
        { ok: false, error: "Please enter your current password." },
        { status: 422 }
      );
    }

    const storedCurrent = passwordStore.get(normalizedEmail);
    if (storedCurrent && storedCurrent !== currentPassword) {
      return NextResponse.json(
        { ok: false, error: "Current password does not match our records." },
        { status: 401 }
      );
    }

    if (newPassword.length < 6) {
      return NextResponse.json(
        {
          ok: false,
          error: "New password must be at least 6 characters long.",
        },
        { status: 422 }
      );
    }

    passwordStore.set(normalizedEmail, newPassword);

    const responseBody = {
      ok: true,
      action: "change-password",
      message: "Password updated successfully.",
      idempotencyKey,
      replayed: false,
      timestamp: new Date(now).toISOString(),
    };

    idempotencyStore.set(idempotencyKey, {
      fingerprint,
      status: 200,
      body: responseBody,
      createdAt: now,
    });

    return NextResponse.json(responseBody, {
      status: 200,
      headers: {
        "X-Idempotent-Replayed": "false",
        "Idempotency-Key": idempotencyKey,
      },
    });
  }

  // Action: login
  const password = payload.password ?? "";
  if (password.length < 6) {
    return NextResponse.json(
      {
        ok: false,
        error: "Password must be at least 6 characters long.",
      },
      { status: 422 }
    );
  }

  const storedPassword = passwordStore.get(normalizedEmail);
  if (storedPassword && storedPassword !== password) {
    return NextResponse.json(
      {
        ok: false,
        error: "Incorrect password. Use 'Forgot password?' if you need to reset it.",
      },
      { status: 401 }
    );
  }

  const sessionToken = `jdjs-srs-${idempotencyKey.slice(0, 12)}`;
  const responseBody = {
    ok: true,
    action: "login",
    message:
      "Successfully authenticated with JDJS University School Repair System.",
    user: {
      email: normalizedEmail,
      role: normalizedEmail.includes("admin")
        ? "Facilities Administrator"
        : "Campus Member",
      department: "JDJS University Campus Operations",
    },
    sessionToken,
    idempotencyKey,
    replayed: false,
    timestamp: new Date(now).toISOString(),
  };

  idempotencyStore.set(idempotencyKey, {
    fingerprint,
    status: 200,
    body: responseBody,
    createdAt: now,
  });

  return NextResponse.json(responseBody, {
    status: 200,
    headers: {
      "X-Idempotent-Replayed": "false",
      "Idempotency-Key": idempotencyKey,
    },
  });
}
