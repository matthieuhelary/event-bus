import { describe, it, expect, vi, beforeEach } from "vitest";
import { DolibarrClient } from "../src/client";

const mockFetch = vi.fn();
vi.stubGlobal("fetch", mockFetch);

const makeLoginResponse = (token: string) => ({
  ok: true,
  json: async () => ({ success: { token } }),
});

const makeOrderResponse = (data: object) => ({
  ok: true,
  json: async () => data,
});

describe("DolibarrClient", () => {
  beforeEach(() => {
    mockFetch.mockReset();
  });

  it("logs in and uses token for subsequent calls", async () => {
    mockFetch
      .mockResolvedValueOnce(makeLoginResponse("test-token-123"))
      .mockResolvedValueOnce(makeOrderResponse({ id: 1, ref: "CMD-001" }));

    const client = new DolibarrClient({
      baseUrl: "https://dolibarr.example.com/api/index.php",
      username: "user",
      password: "pass",
    });

    const order = await client.getOrder(1, "1");

    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(mockFetch.mock.calls[0][0]).toContain("/login");
    expect(mockFetch.mock.calls[1][1]?.headers).toMatchObject({
      dolapikey: "test-token-123",
    });
    expect(order.ref).toBe("CMD-001");
  });

  it("reuses cached token across multiple calls", async () => {
    mockFetch
      .mockResolvedValueOnce(makeLoginResponse("cached-token"))
      .mockResolvedValue(makeOrderResponse({ id: 1, ref: "CMD-001" }));

    const client = new DolibarrClient({
      baseUrl: "https://dolibarr.example.com/api/index.php",
      username: "user",
      password: "pass",
    });

    await client.getOrder(1, "1");
    await client.getOrder(2, "1");

    expect(mockFetch).toHaveBeenCalledTimes(3);
  });

  it("throws on non-ok order response", async () => {
    mockFetch
      .mockResolvedValueOnce(makeLoginResponse("token"))
      .mockResolvedValueOnce({ ok: false, status: 404, statusText: "Not Found" });

    const client = new DolibarrClient({
      baseUrl: "https://dolibarr.example.com/api/index.php",
      username: "user",
      password: "pass",
    });

    await expect(client.getOrder(999, "1")).rejects.toThrow("404");
  });

  it("calls /users/{id} with dolapientity hardcoded to 1", async () => {
    mockFetch
      .mockResolvedValueOnce(makeLoginResponse("test-token"))
      .mockResolvedValueOnce(makeOrderResponse({ id: "52", firstname: "Isabelle", lastname: "Motte", email: "contact@gosto.com" }));
    const client = new DolibarrClient({
      baseUrl: "https://dolibarr.example.com/api/index.php",
      username: "user",
      password: "pass",
    });
    const user = await client.getUser(52);
    expect(mockFetch.mock.calls[1][0]).toContain("/users/52");
    expect(mockFetch.mock.calls[1][1]?.headers).toMatchObject({ dolapientity: "1" });
    expect(user.firstname).toBe("Isabelle");
  });
});
