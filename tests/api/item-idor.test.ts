import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({
  revalidateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));

const mockGetSessionFromRequest = vi.fn();
vi.mock("@/src/lib/auth/session", () => ({
  getSessionFromRequest: (...args: unknown[]) => mockGetSessionFromRequest(...args),
}));

const mockFindUnique = vi.fn();
const mockUpdate = vi.fn();
vi.mock("@/src/lib/db", () => ({
  default: {
    document: {
      findUnique: (...args: unknown[]) => mockFindUnique(...args),
      update: (...args: unknown[]) => mockUpdate(...args),
    },
  },
}));

const mockRecordSecurityEvent = vi.fn();
vi.mock("@/src/lib/security/detector", () => ({
  recordSecurityEvent: (...args: unknown[]) => mockRecordSecurityEvent(...args),
}));

import { PATCH } from "@/app/api/v1/documents/[id]/route";

function makeRequest(body: Record<string, unknown>) {
  return new NextRequest("http://localhost:3000/api/v1/documents/doc-ani-1", {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

const routeContext = { params: Promise.resolve({ id: "doc-ani-1" }) };

describe("PATCH /api/v1/documents/[id] - IDOR & RBAC regression", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when unauthenticated", async () => {
    mockGetSessionFromRequest.mockReturnValue(null);

    const res = await PATCH(makeRequest({ title: "Updated" }), routeContext);
    expect(res.status).toBe(401);
  });

  it("returns 403 when regular user (Budi) tries to update Ani's document", async () => {
    mockGetSessionFromRequest.mockReturnValue({
      id: "u-budi",
      email: "budi@contoh.test",
      role: "EXPORTER",
    });
    mockFindUnique.mockResolvedValue({
      id: "doc-ani-1",
      ownerId: "u-ani",
      title: "Kopi Gayo Asli Ani",
      type: "Certificate",
      status: "Pending",
      origin: "Aceh",
      grade: "Grade 1",
      uploader: "Ani",
      notes: null,
    });

    const res = await PATCH(makeRequest({ title: "Diubah Budi" }), routeContext);
    expect(res.status).toBe(403);
    expect(mockUpdate).not.toHaveBeenCalled();
    expect(mockRecordSecurityEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        eventType: "ACCESS_DENIED_IDOR",
        actor: "u-budi",
      })
    );
  });

  it("returns 200 when ADMIN updates Ani's document", async () => {
    mockGetSessionFromRequest.mockReturnValue({
      id: "u-admin",
      email: "admin@contoh.test",
      role: "ADMIN",
    });
    mockFindUnique.mockResolvedValue({
      id: "doc-ani-1",
      ownerId: "u-ani",
      title: "Kopi Gayo Asli Ani",
      type: "Certificate",
      status: "Pending",
      origin: "Aceh",
      grade: "Grade 1",
      uploader: "Ani",
      notes: null,
    });
    mockUpdate.mockResolvedValue({
      id: "doc-ani-1",
      ownerId: "u-ani",
      title: "Diubah Admin",
      type: "Certificate",
      status: "Pending",
      origin: "Aceh",
      grade: "Grade 1",
      uploader: "Ani",
      notes: null,
      sizeKB: 120,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const res = await PATCH(makeRequest({ title: "Diubah Admin" }), routeContext);
    expect(res.status).toBe(200);
    expect(mockUpdate).toHaveBeenCalledTimes(1);
  });
});
