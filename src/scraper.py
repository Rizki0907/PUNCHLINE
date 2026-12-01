"""
OCTAGRAPH — src/scraper.py
Scraper massal untuk ufcstats.com menggunakan Playwright (async) + BeautifulSoup.

Endpoints yang di-scrape:
  1. Completed Events  → events[]
  2. Upcoming Events   → events[] (flagged upcoming=True)
  3. Fighters A–Z      → fighters[]
  4. Event Detail      → fights[] per event
  5. Fight Detail      → fight stats (totals + per-round)
  6. Fighter Detail    → fight history per fighter (optional enrichment)

Output: data/raw/
  - events.csv
  - fighters.csv
  - fights.csv
  - fight_stats_total.csv
  - fight_stats_round.csv
"""

import asyncio
import csv
import json
import logging
import re
from dataclasses import dataclass, field, fields, asdict
from pathlib import Path
from typing import List, Optional, Dict, Any, Set
from urllib.parse import urljoin

from playwright.async_api import async_playwright, Page
from bs4 import BeautifulSoup, Tag

# ─────────────────────────────────────────────────────────────────────────────
# Config
# ─────────────────────────────────────────────────────────────────────────────

BASE_URL = "http://ufcstats.com"

URLS = {
    "completed_events": f"{BASE_URL}/statistics/events/completed?page=all",
    "upcoming_events":  f"{BASE_URL}/statistics/events/upcoming",
    "fighters_template": f"{BASE_URL}/statistics/fighters?char={{char}}&page=all",
}

USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "AppleWebKit/537.36 (KHTML, like Gecko) "
    "Chrome/125.0.0.0 Safari/537.36"
)

POLITE_DELAY   = 1.5   # seconds between requests
PAGE_TIMEOUT   = 30_000  # ms
POST_LOAD_WAIT = 2_000   # ms — wait after networkidle for JS to settle

OUTPUT_DIR = Path("data/raw")
LOG_LEVEL  = logging.INFO

# ─────────────────────────────────────────────────────────────────────────────
# Logging
# ─────────────────────────────────────────────────────────────────────────────

logging.basicConfig(
    level=LOG_LEVEL,
    format="%(asctime)s [%(levelname)s] %(message)s",
    datefmt="%H:%M:%S",
)
log = logging.getLogger("octagraph")


# ─────────────────────────────────────────────────────────────────────────────
# Dataclasses (schema)
# ─────────────────────────────────────────────────────────────────────────────

@dataclass
class Event:
    event_id: str        # slug from URL e.g. "a1bf037613180253"
    event_url: str
    name: str
    date: str
    location: str
    upcoming: bool = False


@dataclass
class Fighter:
    fighter_id: str
    fighter_url: str
    first_name: str
    last_name: str
    nickname: str
    height: str
    weight: str
    reach: str
    stance: str
    wins: str
    losses: str
    draws: str
    belt: str


@dataclass
class Fight:
    fight_id: str
    fight_url: str
    event_id: str
    fighter1_name: str
    fighter1_id: str
    fighter1_url: str
    fighter2_name: str
    fighter2_id: str
    fighter2_url: str
    weight_class: str
    method: str
    round_: str
    time_: str
    winner: str          # "fighter1" | "fighter2" | "draw" | ""


@dataclass
class FightStatTotal:
    fight_id: str
    fighter_id: str
    fighter_name: str
    kd: str
    sig_str: str
    sig_str_att: str
    total_str: str
    total_str_att: str
    td: str
    td_att: str
    sub_att: str
    rev: str
    ctrl: str


@dataclass
class FightStatRound:
    fight_id: str
    round_num: int
    fighter_id: str
    fighter_name: str
    kd: str
    sig_str: str
    sig_str_att: str
    total_str: str
    total_str_att: str
    td: str
    td_att: str
    sub_att: str
    rev: str
    ctrl: str


# ─────────────────────────────────────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────────────────────────────────────

def _slug(url: str) -> str:
    """Extract trailing ID slug from a ufcstats URL."""
    return url.rstrip("/").split("/")[-1]


def _abs(href: str) -> str:
    """Make relative href absolute."""
    if href.startswith("http"):
        return href
    return urljoin(BASE_URL, href)


def _clean(text: str) -> str:
    return " ".join(text.split())


def _split_stat(value: str):
    """Split 'made of attempted' e.g. '42 of 85' → ('42', '85')."""
    m = re.match(r"(\d+)\s+of\s+(\d+)", value)
    if m:
        return m.group(1), m.group(2)
    return value, ""


CHALLENGE_TOKENS = [
    "checking your browser",
    "just a moment",
    "cf-challenge",
    "captcha",
    "this site requires javascript",
]


def _is_challenge(html: str) -> bool:
    lower = html.lower()
    if any(t in lower for t in CHALLENGE_TOKENS):
        return True
    if len(html.strip()) < 5_000:
        return True
    return False


# ─────────────────────────────────────────────────────────────────────────────
# Browser fetch
# ─────────────────────────────────────────────────────────────────────────────

async def fetch(page: Page, url: str) -> Optional[str]:
    """Navigate to URL, return rendered HTML or None if challenge/error."""
    await asyncio.sleep(POLITE_DELAY)
    try:
        await page.goto(url, wait_until="networkidle", timeout=PAGE_TIMEOUT)
        await page.wait_for_timeout(POST_LOAD_WAIT)
        html = await page.content()
    except Exception as exc:
        log.warning("ERROR %s — %s", url, exc)
        return None

    if _is_challenge(html):
        log.warning("BLOCKED (challenge) on %s", url)
        return None

    log.info("OK %s (%d chars)", url, len(html))
    return html


# ─────────────────────────────────────────────────────────────────────────────
# Parsers
# ─────────────────────────────────────────────────────────────────────────────

def parse_events(html: str, upcoming: bool = False) -> List[Event]:
    """
    Parse completed or upcoming events page.
    Table: b-statistics__table-events
    Columns: Name/date | Location
    """
    soup = BeautifulSoup(html, "html.parser")
    table = soup.find("table", class_="b-statistics__table-events")
    if not table:
        log.warning("parse_events: table not found")
        return []

    events: List[Event] = []
    for row in table.find_all("tr")[1:]:  # skip header
        tds = row.find_all("td")
        if len(tds) < 2:
            continue

        # TD[0]: event name in <a>, date in <span class="b-statistics__date">
        td0 = tds[0]
        anchor = td0.find("a", href=True)
        if not anchor:
            continue
        event_url = _abs(anchor["href"].strip())
        event_id  = _slug(event_url)

        name = _clean(anchor.get_text())
        date_span = td0.find("span", class_="b-statistics__date") or td0.find("span")
        date = _clean(date_span.get_text()) if date_span else ""
        is_next = bool(td0.find("img", alt=lambda a: a and "next" in a.lower()))

        location = _clean(tds[1].get_text())

        events.append(Event(
            event_id=event_id,
            event_url=event_url,
            name=name,
            date=date,
            location=location,
            upcoming=upcoming or is_next,
        ))

    log.info("parse_events: %d events (upcoming=%s)", len(events), upcoming)
    return events


def parse_fighters_page(html: str) -> List[Fighter]:
    """
    Parse a single fighter directory page (one letter).
    Table: b-statistics__table
    Columns: First | Last | Nickname | Ht. | Wt. | Reach | Stance | W | L | D | Belt
    """
    soup = BeautifulSoup(html, "html.parser")
    table = soup.find("table", class_="b-statistics__table")
    if not table:
        log.warning("parse_fighters_page: table not found")
        return []

    fighters: List[Fighter] = []
    for row in table.find_all("tr")[1:]:
        tds = row.find_all("td")
        if len(tds) < 11:
            continue

        # Fighter URL is in anchor inside td[0] or td[1]
        anchor = tds[0].find("a", href=True) or tds[1].find("a", href=True)
        fighter_url = _abs(anchor["href"].strip()) if anchor else ""
        fighter_id  = _slug(fighter_url) if fighter_url else ""

        fighters.append(Fighter(
            fighter_id   = fighter_id,
            fighter_url  = fighter_url,
            first_name   = _clean(tds[0].get_text()),
            last_name    = _clean(tds[1].get_text()),
            nickname     = _clean(tds[2].get_text()),
            height       = _clean(tds[3].get_text()),
            weight       = _clean(tds[4].get_text()),
            reach        = _clean(tds[5].get_text()),
            stance       = _clean(tds[6].get_text()),
            wins         = _clean(tds[7].get_text()),
            losses       = _clean(tds[8].get_text()),
            draws        = _clean(tds[9].get_text()),
            belt         = _clean(tds[10].get_text()),
        ))

    return fighters


def parse_event_detail(html: str, event_id: str) -> List[Fight]:
    """
    Parse event detail page → list of Fight.
    Table: b-fight-details__table_type_event-details
    Columns: W/L | Fighter | KD | STR | TD | SUB | Weight Class | Method | Round | Time
    """
    soup = BeautifulSoup(html, "html.parser")
    table = soup.find("table", class_="b-fight-details__table_type_event-details")
    if not table:
        # Fallback: find any table with the event-details class pattern
        table = soup.find("table", attrs={"class": lambda c: c and "type_event-details" in " ".join(c)})
    if not table:
        log.warning("parse_event_detail: table not found for event %s", event_id)
        return []

    fights: List[Fight] = []
    for row in table.find_all("tr")[1:]:
        tds = row.find_all("td")
        if len(tds) < 10:
            continue

        # TD[0]: W/L flag (<a class="b-flag b-flag_style_green">win</a>, draw, nc, next)
        wl_text = _clean(tds[0].get_text()).lower()
        wl_flag = tds[0].find("a", class_=lambda c: c and "b-flag" in " ".join(c))
        wl_classes = " ".join(wl_flag.get("class", [])) if wl_flag else ""
        if "win" in wl_text or "green" in wl_classes:
            winner = "fighter1"
        elif "draw" in wl_text:
            winner = "draw"
        elif "nc" in wl_text:
            winner = "nc"
        else:
            winner = ""

        # TD[1]: Fighter names + links
        fighter_anchors = tds[1].find_all("a", href=True)
        f1_url  = _abs(fighter_anchors[0]["href"]) if len(fighter_anchors) > 0 else ""
        f2_url  = _abs(fighter_anchors[1]["href"]) if len(fighter_anchors) > 1 else ""
        f1_name = _clean(fighter_anchors[0].get_text()) if len(fighter_anchors) > 0 else ""
        f2_name = _clean(fighter_anchors[1].get_text()) if len(fighter_anchors) > 1 else ""
        f1_id   = _slug(f1_url)
        f2_id   = _slug(f2_url)

        # Fight URL: on completed events it's on <tr data-link/data-href> or <a href="/fight-details/..."> in td[0]
        # On upcoming/next fights it's in td[4] ("View Matchup")
        raw_fight_url = row.get("data-link") or row.get("data-href") or ""
        if not raw_fight_url:
            a_fight = row.find("a", href=lambda h: h and "/fight-details/" in h)
            if a_fight:
                raw_fight_url = a_fight["href"].strip()
        fight_url = _abs(raw_fight_url) if raw_fight_url else ""
        fight_id  = _slug(fight_url) if fight_url else ""

        fights.append(Fight(
            fight_id      = fight_id,
            fight_url     = fight_url,
            event_id      = event_id,
            fighter1_name = f1_name,
            fighter1_id   = f1_id,
            fighter1_url  = f1_url,
            fighter2_name = f2_name,
            fighter2_id   = f2_id,
            fighter2_url  = f2_url,
            weight_class  = _clean(tds[6].get_text()),
            method        = _clean(tds[7].get_text()),
            round_        = _clean(tds[8].get_text()),
            time_         = _clean(tds[9].get_text()),
            winner        = winner,
        ))

    log.info("parse_event_detail: %d fights for event %s", len(fights), event_id)
    return fights


def _get_para(td: Tag, idx: int) -> str:
    ps = td.find_all("p")
    return _clean(ps[idx].get_text()) if len(ps) > idx else ""


def parse_fight_detail(html: str, fight_id: str, fighter1_id: str, fighter2_id: str):
    """
    Parse fight detail page → (totals: List[FightStatTotal], rounds: List[FightStatRound])

    UFCStats fight detail pages have 2 tables containing a 'KD' header:
      1st KD table: Overall Totals (1 data row)
      2nd KD table: Per-Round Totals (interleaved with 'Round 1', 'Round 2', ... <th> rows)
    Columns (10):
      0: Fighter | 1: KD | 2: Sig. str. | 3: Sig. str. % | 4: Total str.
      5: Td | 6: Td % | 7: Sub. att | 8: Rev. | 9: Ctrl
    """
    soup = BeautifulSoup(html, "html.parser")
    # Search all <table> elements because the Totals table may not carry 'b-fight-details__table'
    tables = soup.find_all("table")

    totals: List[FightStatTotal] = []
    rounds: List[FightStatRound] = []

    kd_table_count = 0
    for table in tables:
        rows = table.find_all("tr")
        if not rows:
            continue

        headers = [th.get_text(strip=True) for th in rows[0].find_all("th")]
        if "KD" not in headers:
            continue

        kd_table_count += 1
        # 1st KD table is Totals; 2nd KD table (or any table with 'Round N' subheaders) is Per-Round
        has_round_subheaders = any(
            re.search(r"round\s+\d+", r.get_text(" ", strip=True), re.I)
            for r in rows[1:] if r.find("th")
        )
        is_round_table = has_round_subheaders or kd_table_count > 1

        current_round = 0
        for row in rows[1:]:
            if row.find("th"):
                m = re.search(r"round\s+(\d+)", row.get_text(" ", strip=True), re.I)
                if m:
                    current_round = int(m.group(1))
                continue

            tds = row.find_all("td")
            if len(tds) < 10:
                continue

            if is_round_table and current_round == 0:
                current_round = 1

            # Extract each fighter's name and ID directly from td[0] links so order never mismatches
            name_paras = tds[0].find_all("p")
            fallback_ids = [fighter1_id, fighter2_id]
            fighter_entries = []
            for fi in range(min(2, len(name_paras))):
                p_tag = name_paras[fi]
                fname = _clean(p_tag.get_text())
                if not fname:
                    continue
                a_tag = p_tag.find("a", href=True)
                fid = _slug(a_tag["href"]) if a_tag else fallback_ids[fi]
                fighter_entries.append((fi, fname, fid))

            for fi, fname, fid in fighter_entries:
                sig_m, sig_a = _split_stat(_get_para(tds[2], fi))
                tot_m, tot_a = _split_stat(_get_para(tds[4], fi))
                tdm, tda     = _split_stat(_get_para(tds[5], fi))

                common = dict(
                    fight_id      = fight_id,
                    fighter_id    = fid,
                    fighter_name  = fname,
                    kd            = _get_para(tds[1], fi),
                    sig_str       = sig_m,
                    sig_str_att   = sig_a,
                    total_str     = tot_m,
                    total_str_att = tot_a,
                    td            = tdm,
                    td_att        = tda,
                    sub_att       = _get_para(tds[7], fi),
                    rev           = _get_para(tds[8], fi),
                    ctrl          = _get_para(tds[9], fi),
                )
                if is_round_table:
                    rounds.append(FightStatRound(round_num=current_round, **common))
                else:
                    totals.append(FightStatTotal(**common))

            if is_round_table:
                current_round += 1  # fallback increment if next row has no <th> header

    log.info("parse_fight_detail: fight %s → %d totals, %d round rows", fight_id, len(totals), len(rounds))
    return totals, rounds


# ─────────────────────────────────────────────────────────────────────────────
# CSV writers
# ─────────────────────────────────────────────────────────────────────────────

def _write_csv(path: Path, records: list, dataclass_type):
    """Append records to CSV, write header only if file is new."""
    path.parent.mkdir(parents=True, exist_ok=True)
    write_header = not path.exists() or path.stat().st_size == 0
    col_names = [f.name for f in fields(dataclass_type)]
    with open(path, "a", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=col_names)
        if write_header:
            writer.writeheader()
        for rec in records:
            writer.writerow(asdict(rec))


# ─────────────────────────────────────────────────────────────────────────────
# Main orchestration
# ─────────────────────────────────────────────────────────────────────────────

def _load_existing_ids(csv_path: Path, id_col: str) -> Set[str]:
    """Read an existing CSV and return the set of values in `id_col`."""
    if not csv_path.exists() or csv_path.stat().st_size == 0:
        return set()
    with open(csv_path, "r", newline="", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        return {row[id_col] for row in reader if row.get(id_col)}


def _load_checkpoint(ckpt_path: Path) -> Dict[str, Any]:
    if ckpt_path.exists():
        try:
            return json.loads(ckpt_path.read_text(encoding="utf-8"))
        except Exception:
            pass
    return {"fighters_chars": [], "completed_event_ids": []}


def _save_checkpoint(ckpt_path: Path, state: Dict[str, Any]):
    ckpt_path.write_text(json.dumps(state, indent=2), encoding="utf-8")


async def scrape_all(
    scrape_fighters: bool = True,
    max_events: Optional[int] = None,
    max_fights_per_event: Optional[int] = None,
    resume: bool = True,
):
    """
    Full scrape pipeline with checkpoint/resume support.

    Args:
        scrape_fighters: If True, also scrape fighter directory (A–Z).
        max_events: Limit number of events (useful for testing). None = all.
        max_fights_per_event: Limit fights per event. None = all.
        resume: If True, resume from last checkpoint and skip already-scraped items.
                If False, clear existing CSVs and checkpoint for a fresh run.
    """
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    events_csv      = OUTPUT_DIR / "events.csv"
    fighters_csv    = OUTPUT_DIR / "fighters.csv"
    fights_csv      = OUTPUT_DIR / "fights.csv"
    stats_total_csv = OUTPUT_DIR / "fight_stats_total.csv"
    stats_round_csv = OUTPUT_DIR / "fight_stats_round.csv"
    ckpt_path       = OUTPUT_DIR / ".checkpoint.json"

    if not resume:
        for p in [events_csv, fighters_csv, fights_csv, stats_total_csv, stats_round_csv, ckpt_path]:
            if p.exists():
                p.unlink()

    ckpt = _load_checkpoint(ckpt_path) if resume else {"fighters_chars": [], "completed_event_ids": []}
    done_chars: Set[str]     = set(ckpt.get("fighters_chars", []))
    done_event_ids: Set[str] = set(ckpt.get("completed_event_ids", []))
    existing_fight_ids       = _load_existing_ids(fights_csv, "fight_id") if resume else set()
    existing_stat_fight_ids  = _load_existing_ids(stats_total_csv, "fight_id") if resume else set()

    if resume and (done_chars or done_event_ids or existing_fight_ids):
        log.info(
            "RESUMING: %d fighter chars, %d completed events, %d fights, %d fight stats already saved",
            len(done_chars), len(done_event_ids), len(existing_fight_ids), len(existing_stat_fight_ids),
        )

    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context(
            user_agent=USER_AGENT,
            viewport={"width": 1280, "height": 800},
            locale="en-US",
        )
        page = await context.new_page()

        # ── Step 1: Events (always refresh cleanly so new events are included) ──
        log.info("=== STEP 1: Fetching events ===")
        all_events: List[Event] = []

        completed_html = await fetch(page, URLS["completed_events"])
        if completed_html:
            all_events += parse_events(completed_html, upcoming=False)

        upcoming_html = await fetch(page, URLS["upcoming_events"])
        if upcoming_html:
            all_events += parse_events(upcoming_html, upcoming=True)

        if all_events:
            if events_csv.exists():
                events_csv.unlink()
            _write_csv(events_csv, all_events, Event)
            log.info("Events written: %d total", len(all_events))
        elif events_csv.exists():
            # Fallback: read from existing events.csv if fetch failed
            with open(events_csv, "r", newline="", encoding="utf-8") as f:
                for row in csv.DictReader(f):
                    all_events.append(Event(
                        event_id=row["event_id"],
                        event_url=row["event_url"],
                        name=row["name"],
                        date=row["date"],
                        location=row["location"],
                        upcoming=row["upcoming"].lower() == "true",
                    ))
            log.warning("Event fetch failed; loaded %d events from existing events.csv", len(all_events))

        # ── Step 2: Fighters A–Z ─────────────────────────────────────────────
        if scrape_fighters:
            log.info("=== STEP 2: Fetching fighters A–Z ===")
            for char in "abcdefghijklmnopqrstuvwxyz":
                if char in done_chars:
                    log.info("  char=%s → skipped (checkpoint)", char)
                    continue
                url = URLS["fighters_template"].format(char=char)
                html = await fetch(page, url)
                if html:
                    fighters = parse_fighters_page(html)
                    _write_csv(fighters_csv, fighters, Fighter)
                    done_chars.add(char)
                    ckpt["fighters_chars"] = sorted(done_chars)
                    _save_checkpoint(ckpt_path, ckpt)
                    log.info("  char=%s → %d fighters", char, len(fighters))

        # ── Step 3: Event details → fights ───────────────────────────────────
        log.info("=== STEP 3: Fetching event details & fight stats ===")

        completed_events = [e for e in all_events if not e.upcoming]
        if max_events is not None:
            completed_events = completed_events[:max_events]

        for event_idx, event in enumerate(completed_events, 1):
            if event.event_id in done_event_ids:
                log.info("[%d/%d] Event skipped (checkpoint): %s", event_idx, len(completed_events), event.name)
                continue

            log.info("[%d/%d] Event: %s (%s)", event_idx, len(completed_events), event.name, event.event_id)

            event_html = await fetch(page, event.event_url)
            if not event_html:
                continue

            fights = parse_event_detail(event_html, event.event_id)
            if max_fights_per_event is not None:
                fights = fights[:max_fights_per_event]

            new_fights = [f for f in fights if f.fight_id not in existing_fight_ids]
            if new_fights:
                _write_csv(fights_csv, new_fights, Fight)
                existing_fight_ids.update(f.fight_id for f in new_fights)

            # ── Step 4: Fight details → stats ────────────────────────────────
            all_fights_ok = True
            for fight in fights:
                if not fight.fight_url:
                    continue
                if fight.fight_id in existing_stat_fight_ids:
                    continue

                fight_html = await fetch(page, fight.fight_url)
                if not fight_html:
                    all_fights_ok = False
                    continue

                totals, round_stats = parse_fight_detail(
                    fight_html,
                    fight.fight_id,
                    fight.fighter1_id,
                    fight.fighter2_id,
                )
                if totals:
                    _write_csv(stats_total_csv, totals, FightStatTotal)
                    existing_stat_fight_ids.add(fight.fight_id)
                if round_stats:
                    _write_csv(stats_round_csv, round_stats, FightStatRound)

            if all_fights_ok:
                done_event_ids.add(event.event_id)
                ckpt["completed_event_ids"] = sorted(done_event_ids)
                _save_checkpoint(ckpt_path, ckpt)

        await browser.close()

    log.info("=== SCRAPE COMPLETE ===")
    log.info("Output files in: %s", OUTPUT_DIR.resolve())
    for csv_file in OUTPUT_DIR.glob("*.csv"):
        lines = sum(1 for _ in open(csv_file, encoding="utf-8")) - 1
        log.info("  %s: %d rows", csv_file.name, lines)


# ─────────────────────────────────────────────────────────────────────────────
# Entry point (run as script or import into notebook)
# ─────────────────────────────────────────────────────────────────────────────

if __name__ == "__main__":
    asyncio.run(scrape_all(
        scrape_fighters=True,
        max_events=None,       # None = all events
        max_fights_per_event=None,
    ))

