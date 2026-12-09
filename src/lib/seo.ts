import type { Metadata } from "next";
import type { Track, User } from "./types";
import { isoDuration, likeTotal, trackTags } from "./catalog";
import { coverUrl } from "./covers";
import { ytThumb, ytWatch, ytEmbed } from "./youtube";

function resolveSiteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return explicit.replace(/\/$/, "");
  const vercel = process.env.NEXT_PUBLIC_VERCEL_URL || process.env.VERCEL_URL;
  if (vercel) return `https://${vercel}`;
  return "http://localhost:3000";
}

export const SITE = {
  name: "I Love AI Music",
  shortName: "I Love AI",
  legalName: "I Love AI Music",
  domain: "iloveaimusic.com",
  url: resolveSiteUrl(),
  tagline: "Where AI music finds its listeners.",
  description:
    "A community feed for AI-generated music. Post a track from your computer or embed it from YouTube, publish the exact style prompt, the story behind it, and the lyrics — then listen in a chronological feed with a persistent player.",
  locale: "en_US",
  twitter: "@iloveaimusic",
  handle: "iloveaimusic",
  email: "hello@iloveaimusic.com",
  legalEmail: "legal@iloveaimusic.com",
  moderationEmail: "moderation@iloveaimusic.com",
  foundingYear: 2026,
  keywords: [
    "AI music", "AI generated music", "AI music community", "AI music feed",
    "share AI songs", "AI music prompts", "Suno prompts", "Udio prompts",
    "AI song lyrics", "prompt to music", "AI synthwave", "AI lo-fi",
    "AI ambient", "upload AI music", "AI music discovery", "music prompt sharing",
    "I Love AI Music", "iloveaimusic"
  ]
};

export const absoluteUrl = (path = "/") => `${SITE.url}${path.startsWith("/") ? path : `/${path}`}`;

export const trackCover = (t: Track): string =>
  t.source === "youtube" && t.youtubeId ? ytThumb(t.youtubeId) : coverUrl(t.coverSeed, t.coverPalette);

export function ogImageUrl(opts: { title: string; subtitle?: string; palette?: number; kind?: string; imageUrl?: string }): string {
  const p = new URLSearchParams({ 
    title: opts.title.slice(0, 90),
    type: opts.kind || "track"
  });
  if (opts.subtitle) p.set("subtitle", opts.subtitle.slice(0, 60));
  if (opts.imageUrl) p.set("image", opts.imageUrl);
  return absoluteUrl(`/api/og?${p.toString()}`);
}

export function trackDescription(t: Track, artist: User): string {
  const base = t.background.replace(/\s+/g, " ").trim();
  const lead = `${t.title} by ${artist.name} — ${t.instrumental ? "an instrumental" : "a vocal"} AI music track`;
  const style = t.stylePrompt ? ` Style prompt: ${t.stylePrompt}.` : "";
  const body = base.length > 150 ? `${base.slice(0, 147)}…` : base;
  return `${lead}. ${body}${style}`.slice(0, 300);
}

export function pageMetadata(opts: {
  title: string; description: string; path: string; image?: string;
  keywords?: string[]; type?: "website" | "article" | "profile" | "music.song";
  publishedTime?: number; modifiedTime?: number; noindex?: boolean;
}): Metadata {
  const url = absoluteUrl(opts.path);
  const image = opts.image ?? ogImageUrl({ title: opts.title, subtitle: SITE.tagline });
  const og: Record<string, unknown> = {
    type: opts.type ?? "website",
    url, siteName: SITE.name, locale: SITE.locale,
    title: opts.title, description: opts.description,
    images: [{ url: image, width: 1200, height: 630, alt: opts.title }]
  };
  if (opts.type === "article") {
    if (opts.publishedTime) og.publishedTime = new Date(opts.publishedTime).toISOString();
    if (opts.modifiedTime) og.modifiedTime = new Date(opts.modifiedTime).toISOString();
  }
  return {
    title: opts.title,
    description: opts.description,
    keywords: opts.keywords ?? SITE.keywords,
    alternates: { canonical: url },
    openGraph: og as Metadata["openGraph"],
    twitter: {
      card: "summary_large_image", site: SITE.twitter, creator: SITE.twitter,
      title: opts.title, description: opts.description, images: [image]
    },
    robots: opts.noindex
      ? { index: false, follow: false, googleBot: { index: false, follow: false } }
      : { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 } }
  };
}

export function websiteJsonLd() {
  return {
    "@context": "https://schema.org", "@type": "WebSite",
    "@id": `${SITE.url}/#website`,
    name: SITE.name, alternateName: ["I Love AI", "iloveaimusic", "I Love AI Music"],
    url: SITE.url, description: SITE.description, inLanguage: "en",
    publisher: { "@id": `${SITE.url}/#organization` },
    potentialAction: {
      "@type": "SearchAction",
      target: { "@type": "EntryPoint", urlTemplate: `${SITE.url}/discover?q={search_term_string}` },
      "query-input": "required name=search_term_string"
    }
  };
}

export function organizationJsonLd() {
  return {
    "@context": "https://schema.org", "@type": "Organization",
    "@id": `${SITE.url}/#organization`,
    name: SITE.name, url: SITE.url,
    logo: { "@type": "ImageObject", url: absoluteUrl("/icon.svg"), width: 512, height: 512 },
    description: SITE.description, email: SITE.email,
    foundingDate: String(SITE.foundingYear),
    sameAs: [`https://twitter.com/${SITE.handle}`, `https://instagram.com/${SITE.handle}`]
  };
}

export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org", "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: absoluteUrl(it.path) }))
  };
}

export function musicRecordingJsonLd(t: Track, artist: User) {
  const url = absoluteUrl(`/track/${t.id}`);
  const tags = trackTags(t);
  const graph: Record<string, unknown> = {
    "@context": "https://schema.org", "@type": "MusicRecording",
    "@id": `${url}#recording`, name: t.title, url,
    description: trackDescription(t, artist), image: trackCover(t),
    datePublished: new Date(t.createdAt).toISOString(),
    ...(t.updatedAt ? { dateModified: new Date(t.updatedAt).toISOString() } : {}),
    ...(isoDuration(t.duration) ? { duration: isoDuration(t.duration) } : {}),
    ...(tags.length ? { genre: tags.slice(0, 4), keywords: tags.join(", ") } : {}),
    byArtist: {
      "@type": "MusicGroup", "@id": absoluteUrl(`/profile/${artist.handle}#artist`),
      name: artist.name, url: absoluteUrl(`/profile/${artist.handle}`)
    },
    inAlbum: { "@type": "MusicAlbum", name: `${artist.name} on ${SITE.name}`, byArtist: { "@type": "MusicGroup", name: artist.name } },
    interactionStatistic: [
      { "@type": "InteractionCounter", interactionType: "https://schema.org/ListenAction", userInteractionCount: t.plays },
      { "@type": "InteractionCounter", interactionType: "https://schema.org/LikeAction", userInteractionCount: likeTotal(t) }
    ],
    isAccessibleForFree: true
  };
  if (!t.instrumental && t.lyrics.trim()) {
    graph.recordingOf = {
      "@type": "MusicComposition", name: t.title,
      composer: { "@type": "Person", name: artist.name },
      lyrics: { "@type": "CreativeWork", text: t.lyrics.replace(/\[[^\]]+\]/g, "").trim() },
      inLanguage: "en"
    };
  }
  if (t.source === "youtube" && t.youtubeId) {
    graph.subjectOf = {
      "@type": "VideoObject", name: t.title, description: trackDescription(t, artist),
      thumbnailUrl: ytThumb(t.youtubeId), uploadDate: new Date(t.createdAt).toISOString(),
      embedUrl: ytEmbed(t.youtubeId), contentUrl: ytWatch(t.youtubeId),
      ...(t.live ? { publication: { "@type": "BroadcastEvent", isLiveBroadcast: true } } : {})
    };
  }
  return graph;
}

export function profilePageJsonLd(artist: User, tracks: Track[]) {
  const url = absoluteUrl(`/profile/${artist.handle}`);
  return {
    "@context": "https://schema.org", "@type": "ProfilePage",
    "@id": `${url}#profile`, url,
    name: `${artist.name} — AI music artist`,
    description: artist.bio || `${artist.name} publishes AI-generated music on ${SITE.name}.`,
    dateCreated: new Date(artist.createdAt).toISOString(),
    mainEntity: {
      "@type": "MusicGroup", "@id": `${url}#artist`,
      name: artist.name, alternateName: `@${artist.handle}`, url,
      description: artist.bio || undefined,
      genre: [...new Set(tracks.flatMap(trackTags))].slice(0, 6),
      track: tracks.map((t) => ({
        "@type": "MusicRecording", name: t.title, url: absoluteUrl(`/track/${t.id}`),
        ...(isoDuration(t.duration) ? { duration: isoDuration(t.duration) } : {})
      }))
    }
  };
}

export function musicPlaylistJsonLd(playlist: any, owner: User, tracks: Track[]) {
  return {
    "@context": "https://schema.org",
    "@type": "MusicPlaylist",
    "name": playlist.title,
    "description": playlist.description || `A playlist by ${owner.name} on ${SITE.name}.`,
    "byArtist": {
      "@type": "MusicGroup",
      "name": owner.name,
      "url": absoluteUrl(`/profile/${owner.handle}`)
    },
    "url": absoluteUrl(`/playlist/${playlist.id}`),
    "numTracks": tracks.length,
    "track": tracks.slice(0, 20).map((t, i) => ({
      "@type": "MusicRecording",
      "name": t.title,
      "position": i + 1,
      "url": absoluteUrl(`/track/${t.id}`)
    }))
  };
}

export function itemListJsonLd(tracks: Track[], name: string, path: string) {
  return {
    "@context": "https://schema.org", "@type": "ItemList",
    name, url: absoluteUrl(path), numberOfItems: tracks.length,
    itemListOrder: "https://schema.org/ItemListOrderDescending",
    itemListElement: tracks.map((t, i) => ({ "@type": "ListItem", position: i + 1, url: absoluteUrl(`/track/${t.id}`), name: t.title }))
  };
}

export function faqJsonLd(items: { q: string; a: string }[]) {
  return {
    "@context": "https://schema.org", "@type": "FAQPage",
    mainEntity: items.map((it) => ({ "@type": "Question", name: it.q, acceptedAnswer: { "@type": "Answer", text: it.a } }))
  };
}

export const jsonLdScript = (data: unknown) => ({ __html: JSON.stringify(data).replace(/</g, "\\u003c") });

export function audioObjectJsonLd(track: any, artist: any, absoluteTrackUrl: string) {
  const genres = track.stylePrompt 
    ? track.stylePrompt.split(",").map((s: string) => s.trim()).slice(0, 3).join(", ") 
    : "AI Music";

  return {
    "@context": "https://schema.org",
    "@type": "AudioObject",
    name: track.title,
    description: track.background || `AI-generated track ${track.title} by ${artist.name}`,
    duration: track.duration ? `PT${Math.floor(track.duration / 60)}M${Math.floor(track.duration % 60)}S` : undefined,
    contentUrl: track.source === "youtube" && track.youtubeId ? `https://www.youtube.com/watch?v=${track.youtubeId}` : absoluteTrackUrl,
    embedUrl: track.source === "youtube" && track.youtubeId ? `https://www.youtube.com/embed/${track.youtubeId}` : undefined,
    inLanguage: "en",
    genre: genres,
    byArtist: {
      "@type": "Person",
      name: artist.name,
      url: `${SITE.url}/profile/${artist.handle}`
    }
  };
}

export function personJsonLd(artist: any) {
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    name: artist.name,
    url: `${SITE.url}/profile/${artist.handle}`,
    jobTitle: "AI Music Artist",
    description: artist.bio || `Creator of AI-generated music on ${SITE.name}.`
  };
}

export function aggregateRatingJsonLd(likes: number, plays: number) {
  // Normalize likes to a 5-star rating system for schema compliance
  // Base rating of 4.2, adding up to 0.8 based on likes (capped at 5.0)
  const ratingValue = Math.min(5.0, 4.2 + (likes / 1000)); 
  const reviewCount = Math.max(1, likes); // Use likes as a proxy for reviews/interactions

  return {
    "@context": "https://schema.org",
    "@type": "AggregateRating",
    ratingValue: ratingValue.toFixed(1),
    reviewCount: reviewCount,
    bestRating: "5",
    worstRating: "1"
  };
}

export function faqPageJsonLd(track: any, artist: any, rights: any) {
  const faqs = [
    {
      "@type": "Question",
      name: `Who created the track "${track.title}"?`,
      acceptedAnswer: {
        "@type": "Answer",
        text: `The track "${track.title}" was created by ${artist.name}, an AI music artist.`
      }
    },
    {
      "@type": "Question",
      name: `What is the style or genre of "${track.title}"?`,
      acceptedAnswer: {
        "@type": "Answer",
        text: track.stylePrompt 
          ? `The style prompt for this track is: "${track.stylePrompt.slice(0, 150)}${track.stylePrompt.length > 150 ? '...' : ''}"` 
          : "This is an AI-generated music track."
      }
    },
    {
      "@type": "Question",
      name: `Can I use "${track.title}" commercially?`,
      acceptedAnswer: {
        "@type": "Answer",
        text: rights?.license 
          ? `This track is licensed under ${rights.license.replace(/_/g, " ")}. Please check the provenance panel on the track page for full details on human contribution and third-party samples.`
          : "Please check the provenance panel on the track page for licensing details and usage rights."
      }
    }
  ];

  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs
  };
}

export function creativeWorkSeriesJsonLd(track: any, parentTrack: any, remixes: any[]) {
  if (!parentTrack && (!remixes || remixes.length === 0)) return null;

  const parts: any[] = [];
  if (parentTrack) {
    parts.push({
      "@type": "MusicRecording",
      name: parentTrack.title,
      url: `${SITE.url}/track/${parentTrack.id}`
    });
  }
  if (remixes && remixes.length > 0) {
    parts.push(...remixes.map((r: any) => ({
      "@type": "MusicRecording",
      name: r.title,
      url: `${SITE.url}/track/${r.id}`
    })));
  }

  return {
    "@context": "https://schema.org",
    "@type": "CreativeWorkSeries",
    name: `${track.title} (Family Tree)`,
    hasPart: parts
  };
}