import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { api } from "../services/api";
import type { APIMatch } from "../services/api";
import EventArt from "../components/EventArt";
import ScoreBug from "../components/ScoreBug";
import { parseMatchup } from "../utils/matchup";
import "../landing.css";

const SPLASH_SEEN_KEY = "sportstream_splash_seen";

const hasSeenSplash = () => {
  try {
    return sessionStorage.getItem(SPLASH_SEEN_KEY) === "1";
  } catch {
    return false;
  }
};

const isFixtureWithArt = (match: APIMatch) =>
  Boolean(parseMatchup(match.title)) && Boolean(match.poster);

const isNflOrAmericanFootball = (match: APIMatch) => {
  const text = `${match.category ?? ""} ${match.tag ?? ""} ${match.title ?? ""}`.toLowerCase();
  return /\b(nfl|american football|ncaaf|cfl|xfl|ufl|super bowl)\b/.test(text);
};

const isFootball = (match: APIMatch) =>
  match.category?.trim().toLowerCase() === "football" &&
  !isNflOrAmericanFootball(match);

const LandingPage: React.FC = () => {
  const [matches, setMatches] = useState<APIMatch[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [splashMounted, setSplashMounted] = useState(() => !hasSeenSplash());
  const splashExiting = splashMounted && status !== "loading";
  const [heroIndex, setHeroIndex] = useState(0);

  const fetchMatches = useCallback((forceRefresh = false) => {
    api
      .getAllMatches(forceRefresh)
      .then((data) => {
        const ranked = [...data].sort((a, b) => {
          const weight = (m: APIMatch) =>
            m.status === "live" ? 0 : m.status === "upcoming" ? 1 : 2;
          return weight(a) - weight(b) || a.date - b.date;
        });
        setMatches(ranked);
        setStatus("ready");
      })
      .catch(() => setStatus("error"));
  }, []);

  const load = useCallback(
    (forceRefresh = false) => {
      setStatus("loading");
      fetchMatches(forceRefresh);
    },
    [fetchMatches],
  );

  useEffect(() => {
    fetchMatches(false);
  }, [fetchMatches]);

  useEffect(() => {
    if (!splashMounted || status === "loading") return;
    try {
      sessionStorage.setItem(SPLASH_SEEN_KEY, "1");
    } catch {
      // Ignore storage errors in restricted browsing contexts.
    }
    const timer = window.setTimeout(() => setSplashMounted(false), 320);
    return () => window.clearTimeout(timer);
  }, [splashMounted, status]);

  const liveCount = matches.filter((match) => match.status === "live").length;

  const heroEvents = useMemo(() => {
    const nonNflMatches = matches.filter((m) => !isNflOrAmericanFootball(m));
    const footballMatches = nonNflMatches.filter(isFootball);
    const pool = footballMatches.length > 0 ? footballMatches : nonNflMatches;

    const withArt = pool.filter((m) => isFixtureWithArt(m) || Boolean(m.poster));
    const ordered = withArt.length > 0 ? withArt : pool;
    return ordered.slice(0, 5);
  }, [matches]);

  useEffect(() => {
    if (status !== "ready" || heroEvents.length <= 1) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const interval = window.setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % heroEvents.length);
    }, 5000);
    return () => window.clearInterval(interval);
  }, [status, heroEvents.length]);

  const activeHeroIndex = heroEvents.length > 0 ? heroIndex % heroEvents.length : 0;
  const featured = heroEvents[activeHeroIndex] ?? null;

  const posterWall = useMemo(() => {
    const nonNflMatches = matches.filter((m) => !isNflOrAmericanFootball(m));
    const footballPosters = nonNflMatches.filter(
      (m) => Boolean(m.poster) && isFootball(m),
    );
    const otherSportPosters: APIMatch[] = [];
    const seenSports = new Set<string>();
    for (const match of nonNflMatches) {
      if (!match.poster || isFootball(match)) continue;
      const sport = (match.category || "other").trim().toLowerCase();
      if (seenSports.has(sport)) continue;
      seenSports.add(sport);
      otherSportPosters.push(match);
    }

    const bonusSlots = Math.min(otherSportPosters.length, 4);
    const footballLimit = Math.max(6, 12 - bonusSlots);
    const selectedFootball = footballPosters.slice(0, footballLimit);
    const remainingSlots = Math.max(0, 12 - selectedFootball.length);
    return [...selectedFootball, ...otherSportPosters.slice(0, remainingSlots)];
  }, [matches]);

  return (
    <div className="landing page-enter min-h-screen bg-pitch text-ink">
      <Helmet>
        <title>SportStream: live fixtures, on air</title>
        <meta
          name="description"
          content="An educational project for finding live and upcoming sports fixtures from third-party sources, grouped by sport and nearest kickoff."
        />
        <meta property="og:type" content="website" />
      </Helmet>

      {splashMounted && (
        <div
          aria-live="polite"
          aria-label="Loading SportStream fixtures"
          className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-pitch px-6 transition-opacity duration-300 ${
            splashExiting ? "pointer-events-none opacity-0" : "opacity-100"
          }`}
        >
          <div className="landing-splash__wordmark flex flex-col items-center">
            <div className="flex items-center gap-3">
              <span aria-hidden="true" className="h-4 w-4 bg-signal" />
              <span className="font-display text-5xl font-extrabold lowercase tracking-tight text-ink sm:text-7xl">
                sportstream
              </span>
            </div>
            <div className="mt-6 h-0.5 w-48 overflow-hidden bg-border">
              <div className="landing-splash__bar h-full w-20 bg-accent" />
            </div>
            <p className="mt-3 font-display text-xs font-semibold uppercase tracking-[0.22em] text-muted">
              Loading live fixtures
            </p>
          </div>
        </div>
      )}

      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-accent focus:px-4 focus:py-2 focus:text-ink-inverse"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-40 border-b border-border bg-pitch/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1600px] items-center gap-3 px-4 sm:gap-6 sm:px-6 lg:px-10">
          <Link to="/app" className="flex shrink-0 items-center gap-2.5" aria-label="View events">
            <span aria-hidden="true" className="h-3 w-3 bg-signal" />
            <span className="font-display text-2xl font-extrabold lowercase tracking-tight sm:text-3xl">
              sportstream
            </span>
          </Link>
          <nav aria-label="Sections" className="hidden items-center gap-6 md:flex">
            <a href="#sports" className="font-display text-sm font-semibold uppercase tracking-wider text-muted hover:text-accent">Sports</a>
            <a href="#how" className="font-display text-sm font-semibold uppercase tracking-wider text-muted hover:text-accent">How it works</a>
            <a href="#questions" className="font-display text-sm font-semibold uppercase tracking-wider text-muted hover:text-accent">Questions</a>
          </nav>
          <Link
            to="/app"
            className="sig-stamp ml-auto bg-accent px-3 py-2.5 text-xs text-ink-inverse hover:bg-accent-hover sm:px-5"
          >
            View events
          </Link>
        </div>
      </header>

      <main id="main">
        <section className="relative overflow-hidden border-b border-border">
          {status === "ready" && heroEvents.length > 0 && (
            <div className="landing-hero-art absolute inset-0">
              {heroEvents.map((match, index) => (
                <div
                  key={match.id}
                  aria-hidden="true"
                  className={`absolute inset-0 transition-opacity duration-700 ${
                    index === activeHeroIndex
                      ? "landing-hero-art--active opacity-100"
                      : "pointer-events-none opacity-0"
                  }`}
                >
                  <EventArt match={match} eager={index === 0} className="h-full w-full">
                    <div className="absolute inset-0 bg-gradient-to-r from-pitch/90 via-pitch/50 to-transparent" />
                    <div className="absolute inset-0 bg-gradient-to-t from-pitch via-pitch/45 to-transparent" />
                  </EventArt>
                </div>
              ))}
            </div>
          )}

          <div className="relative mx-auto flex min-h-[clamp(600px,calc(100svh-4rem),860px)] max-w-[1600px] flex-col justify-end px-4 pb-10 pt-12 sm:px-6 lg:px-10">
            {status === "error" ? (
              <div className="my-auto max-w-xl border-l border-border-bright pl-6">
                <span className="sig-stamp bg-live-badge px-3 py-1 text-xs text-white">
                  Feed unavailable
                </span>
                <h1 className="mt-5 font-display text-[clamp(3rem,8vw,6rem)] font-extrabold uppercase leading-[0.85] text-ink">
                  Could not load fixtures
                </h1>
                <p className="mt-4 max-w-md text-sm text-muted [text-wrap:pretty]">
                  The fixture sources didn’t respond. Try again, or open the
                  board to check saved matches.
                </p>
                <div className="mt-7 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => load(true)}
                    className="sig-stamp bg-live-badge px-7 py-3 text-sm text-white hover:bg-signal"
                  >
                    Try again
                  </button>
                  <Link
                    to="/app"
                    className="sig-stamp border border-border-bright px-7 py-3 text-sm text-ink hover:border-accent"
                  >
                    View events
                  </Link>
                </div>
              </div>
            ) : (
              <>
                <div className="max-w-4xl">
                  <h1 className="sr-only">
                    SportStream — Live football and sports fixtures
                  </h1>

                  {status === "ready" && featured && (
                    <div className="max-w-3xl border border-border-bright bg-pitch/75 p-4 sm:p-5">
                      <ScoreBug key={featured.id} match={featured} compact />
                    </div>
                  )}

                  {status === "ready" && heroEvents.length > 1 && (
                    <div
                      className="mt-6 flex flex-wrap gap-2"
                      role="group"
                      aria-label="Featured football matches"
                    >
                      {heroEvents.map((match, index) => {
                        const isActive = index === activeHeroIndex;
                        return (
                          <button
                            key={match.id}
                            type="button"
                            onClick={() => setHeroIndex(index)}
                            aria-pressed={isActive}
                            aria-label={match.title}
                            className={`group relative h-14 w-20 cursor-pointer overflow-hidden border transition-transform active:scale-95 sm:h-16 sm:w-24 ${
                              isActive
                                ? "border-accent"
                                : "border-border-bright opacity-75 hover:border-ink hover:opacity-100"
                            }`}
                          >
                            <EventArt
                              match={match}
                              className="h-full w-full"
                              imgClassName="transition-transform duration-300 group-hover:scale-[1.04]"
                            >
                              <span className="absolute inset-x-0 bottom-0 truncate bg-pitch/85 px-1.5 py-0.5 text-left font-display text-[10px] font-bold uppercase tracking-wider text-ink">
                                {match.tag || match.title}
                              </span>
                            </EventArt>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {status === "loading" && (
                    <p className="sig-stamp mt-7 text-sm text-accent">Loading fixtures…</p>
                  )}

                  <div className="mt-7 flex flex-wrap items-center gap-4">
                    {status === "ready" && featured ? (
                      <>
                        <Link
                          to={`/watch/${encodeURIComponent(featured.uriName)}`}
                          className="sig-stamp bg-live-badge px-8 py-4 text-sm text-white hover:bg-signal"
                        >
                          Watch now
                        </Link>
                        <Link
                          to="/app"
                          className="sig-stamp border border-border-bright px-8 py-4 text-sm text-ink hover:border-accent"
                        >
                          View events
                        </Link>
                      </>
                    ) : (
                      <Link
                        to="/app"
                        className="sig-stamp bg-live-badge px-8 py-4 text-sm text-white hover:bg-signal"
                      >
                        View events
                      </Link>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </section>

        <section id="sports" className="mx-auto max-w-[1600px] px-4 py-16 sm:px-6 lg:px-10">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b-2 border-ink pb-4">
            <h2 className="font-display text-4xl font-extrabold uppercase leading-none sm:text-6xl">
              Live & upcoming
            </h2>
            <Link
              to="/app"
              className="font-display text-sm font-semibold uppercase tracking-wider text-accent hover:text-accent-hover"
            >
              View all fixtures →
            </Link>
          </div>

          {posterWall.length > 0 ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {posterWall.map((match, index) => (
                <Link
                  key={match.id}
                  to="/app"
                  style={{ animationDelay: `${Math.min(index * 30, 180)}ms` }}
                  className="poster-tile-in group relative block border border-border transition-colors hover:border-accent"
                >
                  <EventArt
                    match={match}
                    className="aspect-[3/4] w-full"
                    imgClassName="transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                  >
                    <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-pitch to-transparent px-3 pb-3 pt-10">
                      <span className="block font-display text-sm font-bold uppercase leading-tight text-ink group-hover:text-accent">
                        {match.title}
                      </span>
                      <span className="mt-1 block truncate font-display text-[11px] font-semibold uppercase tracking-wider text-muted">
                        {match.tag || match.category}
                      </span>
                    </span>
                    <span
                      className={`sig-stamp absolute left-2 top-2 px-2 py-0.5 text-[11px] ${
                        match.status === "live"
                          ? "bg-live-badge text-white"
                          : "bg-pitch/80 text-accent"
                      }`}
                    >
                      {match.status === "live" ? "Live" : "Upcoming"}
                    </span>
                  </EventArt>
                </Link>
              ))}
            </div>
          ) : (
            <p className="border border-border px-5 py-10 text-center text-sm text-muted">
              {status === "error"
                ? "Fixtures are unavailable right now. Use Try again above to reload."
                : status === "loading"
                  ? "Loading fixtures…"
                  : "No featured fixtures available right now. Open the board to check all sports."}
            </p>
          )}
        </section>

        <section id="how" className="border-y border-border bg-surface">
          <div className="mx-auto grid max-w-[1600px] gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[1fr_1.2fr] lg:px-10">
            <div>
              <h2 className="font-display text-4xl font-extrabold uppercase leading-none sm:text-6xl">
                How it works
              </h2>
              <p className="mt-4 max-w-md text-sm text-muted [text-wrap:pretty]">
                Find a match in seconds—no account or setup required.
              </p>
            </div>
            <ol className="divide-y divide-border border-y border-border">
              {[
                ["01", "Pick your sport", "Filter the board to a single sport, or search for a team or league."],
                ["02", "See what’s live first", "Live matches appear at the top, followed by upcoming kickoffs in order."],
                ["03", "Check status", "Every match is labeled LIVE, WAITING, or ENDED before you open it."],
              ].map(([number, title, copy]) => (
                <li key={number} className="grid grid-cols-[56px_1fr] gap-4 py-5 sm:grid-cols-[72px_1fr]">
                  <span className="font-display text-3xl font-extrabold text-accent">{number}</span>
                  <div>
                    <h3 className="font-display text-xl font-bold uppercase text-ink">{title}</h3>
                    <p className="mt-1 text-sm text-muted">{copy}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="questions" className="mx-auto max-w-[1600px] px-4 py-16 sm:px-6 lg:px-10">
          <div className="mb-8 border-b-2 border-ink pb-4">
            <h2 className="font-display text-4xl font-extrabold uppercase leading-none sm:text-6xl">
              Questions
            </h2>
          </div>
          <div className="grid gap-8 lg:grid-cols-3">
            {[
              ["Does SportStream host streams?", "No. Fixtures and streams come from public third-party sources. Copyright belongs to the original sources."],
              ["Why is a fixture listed without a stream?", "Some sources list a match before its stream is ready. Those rows are labeled WAITING so you know before you open it."],
              ["Can I search for a team?", "Yes. Use search on the board to filter by team, competition, or league across all sports."],
            ].map(([question, answer]) => (
              <div key={question}>
                <h3 className="font-display text-xl font-bold uppercase text-ink">{question}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{answer}</p>
              </div>
            ))}
          </div>
          <p className="mt-12 border-l border-border-bright pl-5 text-sm text-muted">
            This is an educational project. SportStream does not create, host or
            provide streams; playback uses sources returned by third-party APIs.
          </p>
        </section>
      </main>

      <footer className="border-t border-border bg-surface">
        <div className="mx-auto flex max-w-[1600px] flex-col gap-6 px-4 py-10 sm:px-6 lg:flex-row lg:items-end lg:justify-between lg:px-10">
          <p className="font-display text-4xl font-extrabold uppercase leading-none sm:text-6xl">
            {status === "ready"
              ? `${liveCount} ${liveCount === 1 ? "match" : "matches"} live now`
              : "Browse live & upcoming fixtures"}
          </p>
          <Link
            to="/app"
            className="sig-stamp w-fit bg-accent px-7 py-3.5 text-sm text-ink-inverse hover:bg-accent-hover"
          >
            View events
          </Link>
        </div>
        <div className="mx-auto flex max-w-[1600px] flex-col gap-2 border-t border-border px-4 py-5 text-xs text-muted sm:flex-row sm:justify-between sm:px-6 lg:px-10">
          <span>© {new Date().getFullYear()} SportStream. Educational project.</span>
          <span>Events and streams come from third-party sources.</span>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
