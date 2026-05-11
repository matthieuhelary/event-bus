interface DolibarrClientConfig {
  baseUrl: string;
  username: string;
  password: string;
}

export class DolibarrClient {
  private token: string | null = null;
  private readonly baseUrl: string;
  private readonly username: string;
  private readonly password: string;

  constructor(config: DolibarrClientConfig) {
    this.baseUrl  = config.baseUrl;
    this.username = config.username;
    this.password = config.password;
  }

  private async getToken(): Promise<string> {
    if (this.token) return this.token;

    const url = `${this.baseUrl}/login?login=${encodeURIComponent(this.username)}&password=${encodeURIComponent(this.password)}&entity=1`;
    const res = await fetch(url);

    if (!res.ok) {
      throw new Error(`Dolibarr login failed: ${res.status} ${res.statusText}`);
    }

    const data = await res.json() as { success?: { token?: string } };
    const token = data?.success?.token;
    if (!token) {
      throw new Error("Dolibarr login succeeded but returned no token");
    }
    this.token = token;
    return this.token;
  }

  private async get(path: string, entityId: string): Promise<unknown> {
    const token = await this.getToken();
    const res   = await fetch(`${this.baseUrl}${path}`, {
      headers: {
        "Content-Type": "application/json",
        "dolapikey":    token,
        "dolapientity": entityId,
      },
    });

    if (!res.ok) {
      throw new Error(`Dolibarr API error ${res.status}: ${res.statusText} — ${path}`);
    }

    return res.json();
  }

  async getOrder(id: number, entityId: string): Promise<Record<string, unknown>> {
    return this.get(`/orders/${id}`, entityId) as Promise<Record<string, unknown>>;
  }

  async getExpedition(expeditionId: number, entityId: string): Promise<Record<string, unknown>> {
    return this.get(
      `/trackingcolis/process_expe/${expeditionId}?withLines=0&withOrder=1`,
      entityId,
    ) as Promise<Record<string, unknown>>;
  }

  // Users are global in Dolibarr — not scoped to any entity. Entity 1 is always correct here.
  async getUser(userId: number): Promise<Record<string, unknown>> {
    return this.get(`/users/${userId}`, "1") as Promise<Record<string, unknown>>;
  }
}
