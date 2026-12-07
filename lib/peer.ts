// The peer comparison: every pre-token protocol on the board, set against the
// live-token protocol it most resembles, so a reader can see whether the
// model's implied launch value is modest or bold next to a market that
// already trades.
//
// A peer is the live-token protocol closest to the board row: the same
// category first, then the nearest TVL on a log scale, because a protocol
// ten times the size is a different animal even in the same category. The
// comparison is the row's implied value against the peer's market cap: when
// the model prices a launch above the whole market cap of the closest thing
// that already trades, that is a claim worth noticing; when it prices it
// below, the model is being cautious. Nothing here changes the board's
// ranks or the implied values themselves — it reads them and holds them up
// against the market.
//
// The module takes only the shapes it needs, so it never imports the model:
// a board row is any object with a slug, a name, a category, a TVL and an
// implied value, and a live candidate is any object with a slug, a name, a
// category, a TVL and a market cap. The program passes the board and the
// live set straight in.

/** A board row, as the peer comparison reads it. */
export interface PeerSubject {
  slug: string;
  name: string;
  category: string | null;
  tvl_usd: number;
  implied_value_usd: number;
}

/** A live-token protocol, as the peer comparison reads it. */
export interface PeerCandidate {
  slug: string;
  name: string;
  category: string | null;
  tvl_usd: number;
  mcap_usd: number | null;
}

/** One row's closest live peer, and how the row's implied value stacks up. */
export interface PeerMatch {
  slug: string;
  name: string;
  category: string | null;
  implied_value_usd: number;
  implied_multiple: number;
  peer_slug: string;
  peer_name: string;
  peer_category: string | null;
  peer_tvl_usd: number;
  peer_mcap_usd: number;
  peer_mcap_tvl_ratio: number;
  same_category: boolean;
  value_vs_peer: number;
  peer_gap_pct: number;
  verdict: string;
}

/** The board's peer comparison in summary: how often the model lands above, about, or below the closest traded peer. */
export interface PeerSummary {
  rows: number;
  same_category_peers: number;
  cross_category_peers: number;
  median_value_vs_peer: number | null;
  above_peer_mcap: number;
  about_peer_mcap: number;
  below_peer_mcap: number;
  most_aggressive_slug: string | null;
  most_aggressive_name: string | null;
  most_aggressive_value_vs_peer: number | null;
}

/** One band of the value-versus-peer distribution, for a small histogram. */
export interface PeerBand {
  label: string;
  count: number;
}

/** How far apart two TVLs sit on a log scale; a large number when either is not a positive finite figure. */
function logGap(a: number, b: number): number {
  if (!(a > 0) || !(b > 0) || !Number.isFinite(a) || !Number.isFinite(b)) return 99;
  return Math.abs(Math.log(a) - Math.log(b));
}

/** A number rounded to `places` decimals, for the figures the page prints. */
function roundTo(value: number, places: number): number {
  const scale = 10 ** places;
  return Math.round(value * scale) / scale;
}

/** The middle of a sorted copy; null when there is nothing to middle. */
function medianOf(values: number[]): number | null {
  if (values.length === 0) return null;
  const ordered = [...values].sort((x, y) => x - y);
  const mid = ordered.length >> 1;
  if (ordered.length % 2 === 1) return ordered[mid]!;
  return (ordered[mid - 1]! + ordered[mid]!) / 2;
}

/** Whether a live protocol can stand as a peer: it must carry a market cap and a TVL. */
function isPriced(candidate: PeerCandidate): boolean {
  return candidate.mcap_usd !== null && candidate.mcap_usd > 0 && candidate.tvl_usd > 0 && Number.isFinite(candidate.mcap_usd);
}

/**
 * How close a live protocol sits to a board row: the log TVL gap, plus a
 * penalty when the category differs. The penalty is two log units, so a
 * same-category peer up to about seven times the TVL away still beats a
 * different-category peer at the same TVL, and a peer in another category
 * only wins when it is far closer in size.
 */
function peerScore(subject: PeerSubject, candidate: PeerCandidate): number {
  const gap = logGap(subject.tvl_usd, candidate.tvl_usd);
  const same = (subject.category ?? 'Other') === (candidate.category ?? 'Other');
  return gap + (same ? 0 : 2);
}

/**
 * The live protocol closest to a board row, or null when none is priced.
 * Deterministic: the lowest score wins, and a tie goes to the earlier slug,
 * so the same snapshot always picks the same peer.
 */
export function closestPeer(subject: PeerSubject, candidates: PeerCandidate[]): PeerCandidate | null {
  let best: PeerCandidate | null = null;
  let bestScore = Infinity;
  for (const candidate of candidates) {
    if (!isPriced(candidate)) continue;
    const score = peerScore(subject, candidate);
    if (best === null || score < bestScore || (score === bestScore && candidate.slug < best.slug)) {
      best = candidate;
      bestScore = score;
    }
  }
  return best;
}

/** One sentence on how the model's implied value compares with the peer's market cap. */
function peerVerdict(valueVsPeer: number, sameCategory: boolean): string {
  const level = valueVsPeer < 0.8 ? 'below' : valueVsPeer > 1.25 ? 'above' : 'at about';
  const peerNote = sameCategory
    ? 'The peer trades in the same category.'
    : 'No live protocol trades in this category, so the peer comes from another one.';
  return `The model prices this launch ${level} the market cap of its closest traded peer. ${peerNote}`;
}

/**
 * A board row's peer match, or null when no live protocol is priced. The
 * implied multiple is the row's implied value over its own TVL; the value
 * versus peer is the implied value over the peer's market cap; the gap is
 * that ratio as a percentage above or below the peer's whole market cap.
 */
export function buildPeerMatch(subject: PeerSubject, candidates: PeerCandidate[]): PeerMatch | null {
  const peer = closestPeer(subject, candidates);
  if (peer === null || peer.mcap_usd === null) return null;
  const peerRatio = peer.mcap_usd / peer.tvl_usd;
  const impliedMultiple = subject.tvl_usd > 0 ? subject.implied_value_usd / subject.tvl_usd : 0;
  const valueVsPeer = subject.implied_value_usd / peer.mcap_usd;
  const sameCategory = (subject.category ?? 'Other') === (peer.category ?? 'Other');
  return {
    slug: subject.slug,
    name: subject.name,
    category: subject.category,
    implied_value_usd: subject.implied_value_usd,
    implied_multiple: roundTo(impliedMultiple, 4),
    peer_slug: peer.slug,
    peer_name: peer.name,
    peer_category: peer.category,
    peer_tvl_usd: peer.tvl_usd,
    peer_mcap_usd: peer.mcap_usd,
    peer_mcap_tvl_ratio: roundTo(peerRatio, 4),
    same_category: sameCategory,
    value_vs_peer: roundTo(valueVsPeer, 4),
    peer_gap_pct: roundTo((valueVsPeer - 1) * 100, 2),
    verdict: peerVerdict(valueVsPeer, sameCategory),
  };
}

/** The peer table for a whole board, in the board's own order. Rows with no priced peer are left out. */
export function buildPeerTable(board: PeerSubject[], live: PeerCandidate[]): PeerMatch[] {
  const table: PeerMatch[] = [];
  for (const row of board) {
    const match = buildPeerMatch(row, live);
    if (match !== null) table.push(match);
  }
  return table;
}

/**
 * The board's peer comparison in summary: how many rows found a peer in
 * their own category, the median of the value-versus-peer ratios, how many
 * rows the model prices above, about, or below their closest traded peer,
 * and the boldest call on the board — the row whose implied value stands
 * furthest above its peer's market cap.
 */
export function summarizePeers(matches: PeerMatch[]): PeerSummary {
  const ratios = matches.map((m) => m.value_vs_peer);
  const median = medianOf(ratios);
  let boldest: PeerMatch | null = null;
  for (const m of matches) {
    if (boldest === null || m.value_vs_peer > boldest.value_vs_peer || (m.value_vs_peer === boldest.value_vs_peer && m.slug < boldest.slug)) {
      boldest = m;
    }
  }
  return {
    rows: matches.length,
    same_category_peers: matches.filter((m) => m.same_category).length,
    cross_category_peers: matches.filter((m) => !m.same_category).length,
    median_value_vs_peer: median === null ? null : roundTo(median, 4),
    above_peer_mcap: matches.filter((m) => m.value_vs_peer > 1.25).length,
    about_peer_mcap: matches.filter((m) => m.value_vs_peer >= 0.8 && m.value_vs_peer <= 1.25).length,
    below_peer_mcap: matches.filter((m) => m.value_vs_peer < 0.8).length,
    most_aggressive_slug: boldest === null ? null : boldest.slug,
    most_aggressive_name: boldest === null ? null : boldest.name,
    most_aggressive_value_vs_peer: boldest === null ? null : boldest.value_vs_peer,
  };
}

/** The boldest calls on the board: the matches whose implied value stands furthest above their peer's market cap. */
export function topAggressive(matches: PeerMatch[], count: number): PeerMatch[] {
  const ordered = [...matches].sort((a, b) => b.value_vs_peer - a.value_vs_peer || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
  return ordered.slice(0, Math.max(0, Math.floor(count)));
}

/**
 * The value-versus-peer distribution in five bands, for a small histogram:
 * under half the peer's market cap, half to four-fifths, about even, a
 * quarter to double, and over double. The bands are fixed so two boards
 * can be compared band for band.
 */
export function peerBands(matches: PeerMatch[]): PeerBand[] {
  const bands: PeerBand[] = [
    { label: 'under half', count: 0 },
    { label: 'half to four-fifths', count: 0 },
    { label: 'about even', count: 0 },
    { label: 'a quarter to double', count: 0 },
    { label: 'over double', count: 0 },
  ];
  for (const m of matches) {
    const v = m.value_vs_peer;
    if (v < 0.5) bands[0]!.count += 1;
    else if (v < 0.8) bands[1]!.count += 1;
    else if (v <= 1.25) bands[2]!.count += 1;
    else if (v <= 2) bands[3]!.count += 1;
    else bands[4]!.count += 1;
  }
  return bands;
}

/** The dashboard's data with the peer table attached, for the data.js the page reads. */
export function withPeers<T extends object>(radar: T, peers: PeerMatch[], summary: PeerSummary): T & { peers: PeerMatch[]; peer_summary: PeerSummary } {
  return { ...radar, peers, peer_summary: summary };
}
