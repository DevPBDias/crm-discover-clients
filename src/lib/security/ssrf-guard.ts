import dns from 'node:dns';
import net from 'node:net';

export class SSRFError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SSRFError';
  }
}

function ipv4ToInt(ip: string): number {
  return ip
    .split('.')
    .reduce((acc, octet) => ((acc << 8) | (Number(octet) & 0xff)) >>> 0, 0);
}

function isBlockedIpv4(ip: string): boolean {
  const num = ipv4ToInt(ip);
  const ranges: [number, number][] = [
    [ipv4ToInt('0.0.0.0'), ipv4ToInt('0.255.255.255')], // "This" network
    [ipv4ToInt('10.0.0.0'), ipv4ToInt('10.255.255.255')], // RFC 1918
    [ipv4ToInt('100.64.0.0'), ipv4ToInt('100.127.255.255')], // CGNAT / Cloud metadata
    [ipv4ToInt('127.0.0.0'), ipv4ToInt('127.255.255.255')], // Loopback
    [ipv4ToInt('169.254.0.0'), ipv4ToInt('169.254.255.255')], // Link-local
    [ipv4ToInt('172.16.0.0'), ipv4ToInt('172.31.255.255')], // RFC 1918
    [ipv4ToInt('192.0.0.0'), ipv4ToInt('192.0.0.255')], // IETF protocol
    [ipv4ToInt('192.168.0.0'), ipv4ToInt('192.168.255.255')], // RFC 1918
    [ipv4ToInt('224.0.0.0'), ipv4ToInt('255.255.255.255')], // Multicast & broadcast
  ];

  return ranges.some(([start, end]) => num >= start && num <= end);
}

function isBlockedIpv6(ip: string): boolean {
  const normalized = ip.toLowerCase();
  if (normalized === '::1' || normalized === '::') return true;
  if (normalized.startsWith('fe80:')) return true; // Link-local
  if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true; // ULA
  if (normalized.startsWith('::ffff:')) {
    const mappedV4 = normalized.slice(7);
    if (net.isIPv4(mappedV4)) return isBlockedIpv4(mappedV4);
  }
  return false;
}

export function isBlockedIp(ip: string): boolean {
  if (net.isIPv4(ip)) return isBlockedIpv4(ip);
  if (net.isIPv6(ip)) return isBlockedIpv6(ip);
  return true;
}

/**
 * Validates that a URL uses http/https and resolves to a public IP address.
 */
export async function validateUrlForFetch(url: string): Promise<URL> {
  const parsed = new URL(url);
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new SSRFError(`Protocolo não permitido: ${parsed.protocol}`);
  }

  const hostname = parsed.hostname.toLowerCase();
  if (hostname === 'localhost' || hostname.endsWith('.local') || hostname.endsWith('.internal')) {
    throw new SSRFError(`Hostname bloqueado: ${hostname}`);
  }

  if (net.isIP(hostname)) {
    if (isBlockedIp(hostname)) {
      throw new SSRFError(`IP privado/restrito bloqueado: ${hostname}`);
    }
    return parsed;
  }

  const records = await dns.promises.lookup(hostname, { all: true });
  if (records.length === 0) {
    throw new SSRFError(`Falha ao resolver DNS para: ${hostname}`);
  }

  for (const record of records) {
    if (isBlockedIp(record.address)) {
      throw new SSRFError(
        `URL resolve para IP privado/restrito (${record.address}). Acesso bloqueado.`
      );
    }
  }

  return parsed;
}

/**
 * Performs an SSRF-safe HTTP fetch following at most `maxRedirects` validated hops.
 */
export async function safeFetch(
  url: string,
  options?: RequestInit,
  maxRedirects = 3,
  timeoutMs = 10_000
): Promise<{ response: Response; finalUrl: string; redirectChain: string[] }> {
  let currentUrl = url;
  const redirectChain: string[] = [];

  for (let hop = 0; hop <= maxRedirects; hop++) {
    await validateUrlForFetch(currentUrl);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(currentUrl, {
        ...options,
        signal: controller.signal,
        redirect: 'manual',
      });

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        if (!location) {
          return { response, finalUrl: currentUrl, redirectChain };
        }
        const nextUrl = new URL(location, currentUrl).toString();
        redirectChain.push(nextUrl);
        currentUrl = nextUrl;
        continue;
      }

      return { response, finalUrl: currentUrl, redirectChain };
    } finally {
      clearTimeout(timeoutId);
    }
  }

  throw new SSRFError('Número máximo de redirecionamentos excedido.');
}
