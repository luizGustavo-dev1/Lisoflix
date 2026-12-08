// A tiny stand-in for the TMDB API, so end-to-end tests are fast, offline and
// deterministic. It answers only the endpoints Lisoflix calls, with payloads
// shaped like the real ones. Usage: node e2e/mock-tmdb.mjs [port]
import { createServer } from "node:http";

const port = Number(process.argv[2] ?? process.env.MOCK_TMDB_PORT ?? 4010);
const PAGES = 3;
const PER_PAGE = 20;

const providers = [
  { provider_id: 8, provider_name: "Netflix", logo_path: "/netflix.jpg", display_priority: 1 },
  { provider_id: 119, provider_name: "Amazon Prime Video", logo_path: "/prime.jpg", display_priority: 2 },
  { provider_id: 337, provider_name: "Disney Plus", logo_path: "/disney.jpg", display_priority: 3 },
  { provider_id: 1899, provider_name: "HBO Max", logo_path: "/max.jpg", display_priority: 4 },
  { provider_id: 307, provider_name: "Globoplay", logo_path: "/globo.jpg", display_priority: 5 },
];

const genres = {
  movie: [
    { id: 28, name: "Ação" },
    { id: 12, name: "Aventura" },
    { id: 18, name: "Drama" },
    { id: 35, name: "Comédia" },
    { id: 878, name: "Ficção científica" },
  ],
  tv: [
    { id: 18, name: "Drama" },
    { id: 35, name: "Comédia" },
    { id: 80, name: "Crime" },
  ],
};

const dune = {
  id: 438631,
  title: "Duna",
  original_title: "Dune",
  original_language: "en",
  overview: "Paul Atreides lidera tribos nômades na batalha pelo planeta deserto Arrakis.",
  poster_path: "/dune-poster.jpg",
  backdrop_path: "/dune-backdrop.jpg",
  release_date: "2021-09-15",
  genre_ids: [878, 12],
  popularity: 210.5,
  vote_average: 7.8,
  vote_count: 16_170,
};

const breakingBad = {
  id: 1396,
  name: "Breaking Bad",
  original_name: "Breaking Bad",
  original_language: "en",
  origin_country: ["US"],
  overview: "Um professor de química vira produtor de metanfetamina.",
  poster_path: "/bb-poster.jpg",
  backdrop_path: "/bb-backdrop.jpg",
  first_air_date: "2008-01-20",
  genre_ids: [18, 80],
  popularity: 400.1,
  vote_average: 8.9,
  vote_count: 15_000,
};

function movie(index) {
  if (index === 0) return dune;
  return {
    id: 900_000 + index,
    title: `Filme de teste ${index}`,
    original_title: `Test movie ${index}`,
    original_language: "en",
    overview: `Sinopse do filme de teste ${index}.`,
    poster_path: `/movie-${index}.jpg`,
    backdrop_path: null,
    release_date: `${1980 + (index % 45)}-06-01`,
    genre_ids: [18],
    popularity: 100 - index / 10,
    vote_average: 5 + (index % 40) / 10,
    vote_count: 100 + index,
  };
}

function show(index) {
  if (index === 0) return breakingBad;
  return {
    id: 800_000 + index,
    name: `Série de teste ${index}`,
    original_name: `Test show ${index}`,
    original_language: "en",
    origin_country: ["US"],
    overview: `Sinopse da série de teste ${index}.`,
    poster_path: `/show-${index}.jpg`,
    backdrop_path: null,
    first_air_date: `${1995 + (index % 30)}-03-01`,
    genre_ids: [18],
    popularity: 100 - index / 10,
    vote_average: 6 + (index % 30) / 10,
    vote_count: 100 + index,
  };
}

function listPage(make, page) {
  const start = (page - 1) * PER_PAGE;
  return {
    page,
    total_pages: PAGES,
    total_results: PAGES * PER_PAGE,
    results: page > PAGES ? [] : Array.from({ length: PER_PAGE }, (_, offset) => make(start + offset)),
  };
}

const watchProviders = {
  BR: {
    link: "https://www.themoviedb.org/movie/438631-dune/watch?locale=BR",
    flatrate: [providers[3], providers[0]],
    rent: [{ provider_id: 2, provider_name: "Apple TV", logo_path: "/apple.jpg", display_priority: 6 }],
  },
};

const credits = {
  cast: [
    { id: 1, name: "Timothée Chalamet", character: "Paul Atreides", profile_path: null, order: 0 },
    { id: 2, name: "Zendaya", character: "Chani", profile_path: null, order: 1 },
  ],
  crew: [{ id: 3, name: "Denis Villeneuve", job: "Director" }],
};

function details(mediaType, id) {
  const base =
    mediaType === "movie"
      ? id === dune.id
        ? dune
        : movie(id - 900_000)
      : id === 1396
        ? breakingBad
        : show(id - 800_000);
  const common = {
    ...base,
    tagline: "Além do medo, o destino aguarda.",
    genres: genres[mediaType].slice(0, 2),
    credits,
    videos: {
      results: [
        { key: "n9xhJrPXop4", name: "Trailer", site: "YouTube", type: "Trailer", official: true, iso_639_1: "pt" },
      ],
    },
    "watch/providers": { results: watchProviders },
    recommendations: listPage(mediaType === "movie" ? movie : show, 1),
  };
  if (mediaType === "movie") {
    return {
      ...common,
      runtime: 155,
      release_dates: { results: [{ iso_3166_1: "BR", release_dates: [{ certification: "14", type: 3 }] }] },
    };
  }
  return {
    ...common,
    episode_run_time: [47],
    number_of_seasons: 5,
    created_by: [{ id: 4, name: "Vince Gilligan" }],
    content_ratings: { results: [{ iso_3166_1: "BR", rating: "16" }] },
  };
}

function route(url) {
  const path = url.pathname.replace(/^\/3/, "");
  const page = Number(url.searchParams.get("page") ?? 1);
  let match;

  if (path === "/discover/movie") return listPage(movie, page);
  if (path === "/discover/tv") return listPage(show, page);
  if (path === "/search/multi") {
    const query = (url.searchParams.get("query") ?? "").toLowerCase();
    if (query.includes("zzz")) return { page: 1, total_pages: 0, total_results: 0, results: [] };
    return {
      page: 1,
      total_pages: 1,
      total_results: 2,
      results: [
        { ...dune, media_type: "movie" },
        { ...breakingBad, media_type: "tv" },
      ],
    };
  }
  if (path === "/watch/providers/regions") {
    return { results: [{ iso_3166_1: "BR", english_name: "Brazil", native_name: "Brasil" }] };
  }
  if ((match = path.match(/^\/watch\/providers\/(movie|tv)$/))) return { results: providers };
  if ((match = path.match(/^\/genre\/(movie|tv)\/list$/))) return { genres: genres[match[1]] };
  if ((match = path.match(/^\/(movie|tv)\/(\d+)\/watch\/providers$/))) {
    return { id: Number(match[2]), results: watchProviders };
  }
  if ((match = path.match(/^\/(movie|tv)\/(\d+)$/))) {
    const id = Number(match[2]);
    if (id === 404) return null;
    return details(match[1], id);
  }
  return undefined;
}

createServer((request, response) => {
  const url = new URL(request.url ?? "/", `http://localhost:${port}`);
  const body = route(url);
  if (body === undefined || body === null) {
    response.writeHead(404, { "content-type": "application/json" });
    response.end(JSON.stringify({ status_code: 34, status_message: "The resource you requested could not be found." }));
    return;
  }
  response.writeHead(200, { "content-type": "application/json" });
  response.end(JSON.stringify(body));
}).listen(port, () => console.log(`mock TMDB on http://localhost:${port}/3`));
