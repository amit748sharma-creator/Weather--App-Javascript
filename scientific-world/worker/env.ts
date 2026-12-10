export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  SITE_NAME?: string;
  /** Secret used to hash IPs for rate limiting. Set with `wrangler secret put IP_HASH_SALT`. */
  IP_HASH_SALT?: string;
}
