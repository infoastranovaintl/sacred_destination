import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, statSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { eq } from "drizzle-orm";
import Decimal from "decimal.js";
import { loadEnvFiles } from "./load-env";
import { getDb } from "../src/db";
import {
  blogCategories,
  blogPostTags,
  blogPosts,
  blogTags,
  bookingNotes,
  currencySettings,
  destinationCategories,
  destinationGalleries,
  destinations,
  enquiries,
  enquiryNotes,
  homepageSections,
  media,
  packageCategories,
  packageDepartures,
  packageExclusions,
  packageImages,
  packageInclusions,
  packageItineraries,
  packageOptions,
  packagePricing,
  packages,
  pages,
  permissions as permissionsTable,
  reviews,
  rolePermissions,
  roles as rolesTable,
  savedDestinations,
  savedPackages,
  siteSettings,
  supportMessages,
  supportTickets,
  testimonials,
  userProfiles,
  userRoles,
  users,
} from "../src/db/schema";
import { hashPassword } from "../src/lib/auth/password";
import type { AuthUser } from "../src/lib/auth/session";
import { convertCurrency, roundMoney, toMoneyString } from "../src/lib/currency";
import { PERMISSION_DEFINITIONS, ROLE_DEFINITIONS, ROLE_PERMISSION_MAP } from "../src/lib/permissions";
import { addDaysISO } from "../src/lib/utils";
import { createBookingRequest, createAndSendQuotation, respondToQuotation, updateBookingStatus, addBookingNote } from "../src/server/services/booking-service";
import { bookings } from "../src/db/schema";
import { DEFAULT_SITE_SETTINGS } from "../src/server/services/settings-service";
import { writeAuditLog } from "../src/server/services/audit-service";
import type { BookingRequestInput } from "../src/lib/validation/schemas";
import type { BookingStatus, CurrencyCode } from "../src/types/booking";
import type { TrustIndicator } from "../src/types/domain";

loadEnvFiles();

const isRemote = Boolean(process.env.DATABASE_URL);
if (isRemote && !(process.env.SEED_DEMO_DATA === "true" && process.env.SEED_PASSWORD)) {
  console.error(
    "Refusing to seed demo data into a remote database. Set SEED_DEMO_DATA=true and SEED_PASSWORD to do this explicitly, or run npm run provision:super-admin for production.",
  );
  process.exit(1);
}

const RATE = 134.5;
const SEED_IMG = (name: string) => `/images/seed/${name}.jpg`;

type MediaSeed = { key: string; file: string; alt: string; title: string; folder: string };
const MEDIA_SEED: MediaSeed[] = [
  { key: "hero", file: "hero", alt: "A hiker with an orange backpack looking across a calm alpine lake toward forested mountains", title: "Alpine lake arrival", folder: "homepage" },
  { key: "nepal", file: "nepal", alt: "A white stupa with prayer flags below the snow-covered Annapurna peaks in Nepal", title: "Annapurna trail", folder: "destinations" },
  { key: "everest", file: "everest", alt: "A sharp snow-covered Himalayan summit rising through cloud", title: "Himalayan summit", folder: "packages" },
  { key: "bali", file: "bali", alt: "A multi-tiered Balinese temple standing beside still water with misty hills behind", title: "Ulun Danu temple, Bali", folder: "destinations" },
  { key: "santorini", file: "santorini", alt: "Whitewashed cliffside houses and windmills in Santorini at dusk", title: "Santorini caldera", folder: "destinations" },
  { key: "amalfi", file: "amalfi", alt: "Pastel houses clustered on the cliffs above the sea on Italy's Amalfi Coast", title: "Amalfi Coast", folder: "destinations" },
  { key: "positano", file: "positano", alt: "A sunlit white Mediterranean courtyard with blue doors and pink bougainvillea", title: "Mediterranean courtyard", folder: "packages" },
  { key: "kyoto", file: "kyoto", alt: "A lantern-lit stone lane in Kyoto leading to a pagoda at dusk", title: "Kyoto old town", folder: "destinations" },
  { key: "iceland", file: "iceland", alt: "A moss-covered canyon with a river winding through Iceland's highlands", title: "Iceland canyon", folder: "destinations" },
  { key: "aurora", file: "aurora", alt: "Green and violet northern lights above a snowy ridge in Iceland", title: "Northern lights", folder: "packages" },
  { key: "machu-picchu", file: "machu-picchu", alt: "The stone terraces of Machu Picchu above clouds and green Andean peaks", title: "Machu Picchu", folder: "destinations" },
  { key: "morocco", file: "morocco", alt: "Earthen kasbah buildings of Ait Benhaddou against a warm desert plain", title: "Ait Benhaddou, Morocco", folder: "destinations" },
  { key: "banff", file: "banff", alt: "Turquoise alpine lake with a small boat below rugged Canadian mountain peaks", title: "Canadian Rockies lake", folder: "destinations" },
  { key: "venice", file: "venice", alt: "The Rialto Bridge over Venice's Grand Canal in soft morning light", title: "Venice canal", folder: "destinations" },
  { key: "resort", file: "resort", alt: "A palm-lined swimming pool at a tropical resort with mountains in the distance", title: "Tropical resort", folder: "packages" },
  { key: "story-1", file: "story-1", alt: "A solo traveller with a backpack walking through a narrow old town lane", title: "Old town wanderer", folder: "homepage" },
  { key: "story-2", file: "story-2", alt: "An open desert road winding between red rock formations", title: "Road through the desert", folder: "homepage" },
  { key: "cta", file: "cta", alt: "A mountain ridge with ancient stone ruins and valleys beyond", title: "Sacred mountain landscape", folder: "homepage" },
  { key: "blog-1", file: "blog-1", alt: "A flat lay of a travel notebook, camera, bag and map on a wooden table", title: "Travel planning flat lay", folder: "blog" },
  { key: "blog-2", file: "blog-2", alt: "Sunlight breaking through clouds above an airplane wing", title: "Window seat sky", folder: "blog" },
  { key: "blog-3", file: "blog-3", alt: "A small seaplane beside a white sand beach lined with palm trees", title: "Island arrival", folder: "blog" },
  { key: "avatar-1", file: "avatar-1", alt: "Portrait of traveller Sofia Bennett", title: "Sofia Bennett", folder: "people" },
  { key: "avatar-2", file: "avatar-2", alt: "Portrait of traveller Daniel Okafor", title: "Daniel Okafor", folder: "people" },
  { key: "avatar-3", file: "avatar-3", alt: "Portrait of traveller Mei Tanaka", title: "Mei Tanaka", folder: "people" },
  { key: "avatar-4", file: "avatar-4", alt: "Portrait of traveller Lucas Pereira", title: "Lucas Pereira", folder: "people" },
];

type AccountSeed = { key: string; email: string; fullName: string; role: string; country: string; phone: string };
const ACCOUNTS: AccountSeed[] = [
  { key: "super", email: "superadmin@sacreddestination.test", fullName: "Maya Gurung", role: "super_admin", country: "Nepal", phone: "+977 980 000 0101" },
  { key: "admin", email: "admin@sacreddestination.test", fullName: "Arjun Shrestha", role: "admin", country: "Nepal", phone: "+977 980 000 0102" },
  { key: "manager", email: "manager@sacreddestination.test", fullName: "Priya Karki", role: "manager", country: "Nepal", phone: "+977 980 000 0103" },
  { key: "staff", email: "staff@sacreddestination.test", fullName: "Nabin Adhikari", role: "booking_staff", country: "Nepal", phone: "+977 980 000 0104" },
  { key: "anika", email: "anika@example.com", fullName: "Anika Sharma", role: "customer", country: "India", phone: "+91 98200 44120" },
  { key: "rohan", email: "rohan@example.com", fullName: "Rohan Mehta", role: "customer", country: "Singapore", phone: "+65 8123 4410" },
];

type DestinationSeed = {
  key: string;
  name: string;
  slug: string;
  country: string;
  region: string;
  cover: string;
  gallery: string[];
  categories: string[];
  featured: boolean;
  bestTime: string;
  short: string;
  full: string;
  travelInfo: string;
  activities: string[];
};

const DESTINATIONS: DestinationSeed[] = [
  {
    key: "nepal",
    name: "Annapurna & Pokhara",
    slug: "annapurna-pokhara-nepal",
    country: "Nepal",
    region: "Gandaki Province",
    cover: "nepal",
    gallery: ["nepal", "everest", "hero"],
    categories: ["Trekking", "Adventure", "Cultural"],
    featured: true,
    bestTime: "March–May and September–November",
    short: "Snow-lit peaks, lakeside mornings and tea houses along the old Annapurna trails.",
    full: "Annapurna is not a single viewpoint; it is a whole rhythm of travel. Mornings begin with prayer flags moving in cold air, trails open onto terraced hills, and evenings end with dal bhat and mountain views in a warm tea house.\n\nWe pair time on the trail with a slow finish in Pokhara, where boats cross Phewa Lake and the Annapurnas turn gold at sunset. Our local guides adjust each day to the weather, the group and the altitude, so the journey feels supported rather than rushed.",
    travelInfo: "Fly into Kathmandu and connect to Pokhara. Most trails sit between 1,300 m and 3,200 m. A reasonable fitness base helps; our team plans rest days for acclimatisation and checks in with you before departure.",
    activities: ["Sunrise at Poon Hill", "Tea-house trekking", "Phewa Lake boating", "Gurung village visit", "Lakeside cooking class"],
  },
  {
    key: "bali",
    name: "Ubud & the Temples of Bali",
    slug: "ubud-bali-indonesia",
    country: "Indonesia",
    region: "Bali",
    cover: "bali",
    gallery: ["bali", "resort", "positano"],
    categories: ["Couples", "Cultural", "Luxury"],
    featured: true,
    bestTime: "April–October, with greenest rice terraces in May",
    short: "Temple mornings, rice-field walks and unhurried evenings in the cultural heart of Bali.",
    full: "Ubud asks you to slow down. The town moves at the pace of offerings placed on doorsteps, incense drifting from family compounds and scooters winding between rice fields.\n\nOur days balance quiet cultural moments — a water temple at dawn, a silversmith's studio, a Balinese cooking morning — with long afternoons by the pool and dinners that are worth lingering over. On the coast, we finish with two nights near the sea for a change of air.",
    travelInfo: "Fly into Denpasar (DPS); Ubud is about 90 minutes by private car. The dry season is best for beach days, while the green season brings lush terraces and fewer crowds. Dress respectfully with a sarong at temples.",
    activities: ["Dawn at Ulun Danu temple", "Tegallalang rice terraces", "Balinese cooking class", "Ubud art market", "Coastal sunset dinner"],
  },
  {
    key: "santorini",
    name: "Santorini",
    slug: "santorini-greece",
    country: "Greece",
    region: "Cyclades",
    cover: "santorini",
    gallery: ["santorini", "positano", "venice"],
    categories: ["Couples", "Luxury"],
    featured: true,
    bestTime: "May–June and September–early October",
    short: "Caldera views, cave terraces and slow Aegean afternoons on the edge of the volcano.",
    full: "Santorini is at its best away from the midday rush. We plan mornings in Oia before the crowds arrive, afternoons in a caldera-facing courtyard, and long dinners in Pyrgos or Akrotiri where the island feels like itself again.\n\nA private catamaran afternoon takes you to the hot springs and red cliffs, while a guided walk through the narrow lanes uncovers the island's wine history and whitewashed chapels. The pace is deliberately unhurried.",
    travelInfo: "Fly to Santorini (JTR) or take a high-speed ferry from Athens. June through August is warm and busy; shoulder months are quieter with warm seas. Comfortable walking shoes are useful for the stepped lanes.",
    activities: ["Oia sunrise walk", "Caldera catamaran afternoon", "Assyrtiko wine tasting", "Akrotiri archaeological site", "Pyrgos village dinner"],
  },
  {
    key: "amalfi",
    name: "Amalfi Coast",
    slug: "amalfi-coast-italy",
    country: "Italy",
    region: "Campania",
    cover: "amalfi",
    gallery: ["amalfi", "positano", "venice"],
    categories: ["Couples", "Luxury", "Cultural"],
    featured: true,
    bestTime: "May–June and September",
    short: "Lemon groves, cliffside villages and sea air along Italy's most storied coastline.",
    full: "The Amalfi Coast is a place of small distances and big views. The road curls between Positano, Praiano and Amalfi, each village fitted into the cliffs with its own rhythm and patron saint.\n\nWe keep the itinerary flexible: a ferry across the water when the sea is calm, a morning walking the Path of the Gods with a local guide, a quiet midday swim and a late lunch above the water. This is a journey for people who like to linger over the details.",
    travelInfo: "Fly into Naples (NAP) and travel by private car. Summer is busy and ferries are the easiest way to cross the coast. Pack soft-soled shoes for steps and be ready for warm, bright days.",
    activities: ["Path of the Gods walk", "Private lemon grove lunch", "Positano artisanal shopping", "Ferry to Capri", "Ravello garden morning"],
  },
  {
    key: "kyoto",
    name: "Kyoto",
    slug: "kyoto-japan",
    country: "Japan",
    region: "Kansai",
    cover: "kyoto",
    gallery: ["kyoto", "blog-1", "blog-2"],
    categories: ["Cultural", "Solo", "Luxury"],
    featured: true,
    bestTime: "March–April for blossom; October–November for autumn leaves",
    short: "Temple gardens, neighbourhood tea houses and lantern-lit lanes in Japan's old capital.",
    full: "Kyoto rewards early starts and curiosity. Before the tour groups arrive, a temple garden can feel entirely private; in the evening, the wooden machiya houses glow with lantern light.\n\nWe build your days around a handful of neighbourhoods rather than a long checklist: Higashiyama at dawn, a tea ceremony in a quiet townhouse, a walk through Nishiki Market with a food guide, and an afternoon in Arashiyama. There is space to wander, and a local host on call throughout.",
    travelInfo: "Fly into Osaka (KIX) or arrive by Shinkansen from Tokyo. Spring and autumn are the most popular seasons; book early. A rail card or rechargeable transit card makes local travel simple.",
    activities: ["Dawn walk through Higashiyama", "Private tea ceremony", "Nishiki Market tasting", "Arashiyama bamboo grove", "Gion evening walk"],
  },
  {
    key: "iceland",
    name: "Iceland's Ring Road",
    slug: "iceland-ring-road",
    country: "Iceland",
    region: "South & West Iceland",
    cover: "iceland",
    gallery: ["iceland", "aurora", "hero"],
    categories: ["Adventure", "Couples", "Luxury"],
    featured: true,
    bestTime: "June–August for midnight sun; September–March for northern lights",
    short: "Waterfalls, black-sand coastlines and big-sky silence along Iceland's southern edge.",
    full: "Iceland is a lesson in scale. A single day can hold a waterfall, a glacier tongue, a black-sand beach and a hot pool under open sky. We keep drives manageable and build in time to stop when the light changes.\n\nFrom Reykjavík we travel the south coast and into the quieter West, staying in small hotels with strong local kitchens. In aurora season, your host checks the forecast each evening and adjusts dinner plans if the sky clears.",
    travelInfo: "Fly into Keflavík (KEF). Weather changes quickly, so layers, a waterproof shell and sturdy shoes matter more than a heavy coat. Summer offers long daylight; winter brings northern lights and shorter driving days.",
    activities: ["Golden Circle highlights", "Glacier lagoon boat ride", "South coast waterfalls", "Northern lights hunt", "Geothermal spa evening"],
  },
  {
    key: "peru",
    name: "Machu Picchu & the Sacred Valley",
    slug: "machu-picchu-peru",
    country: "Peru",
    region: "Cusco Region",
    cover: "machu-picchu",
    gallery: ["machu-picchu", "cta", "story-2"],
    categories: ["Adventure", "Trekking", "Cultural"],
    featured: false,
    bestTime: "May–September, the driest months for trekking",
    short: "Andean markets, Inca trails and the cloud forest citadel of Machu Picchu.",
    full: "The Sacred Valley sits at the centre of the Inca world, a landscape of terraces, weaving villages and markets that still run on older rhythms. We spend time acclimatising gently in Cusco and the valley before walking the final stretch of the Inca Trail.\n\nWalking with a local guide and porter team makes the trail feel both achievable and deeply memorable. The reward is a sunrise arrival at the Sun Gate and a full guided morning among the stones of Machu Picchu before the day visitors arrive.",
    travelInfo: "Fly into Cusco (CUZ) via Lima. Altitude is 3,400 m in Cusco and lower in the Sacred Valley. We recommend two gentle days before trekking. Inca Trail permits are limited and should be booked several months ahead.",
    activities: ["Guided Inca Trail trek", "Sunrise at Machu Picchu", "Ollantaytambo ruins", "Pisac weaving market", "Sacred Valley tasting lunch"],
  },
  {
    key: "morocco",
    name: "Marrakech & the Atlas",
    slug: "marrakech-morocco",
    country: "Morocco",
    region: "Marrakech-Safi",
    cover: "morocco",
    gallery: ["morocco", "story-2", "story-1"],
    categories: ["Cultural", "Adventure", "Solo"],
    featured: false,
    bestTime: "March–May and October–November",
    short: "Souks and courtyards in Marrakech, then dunes and kasbahs beyond the Atlas.",
    full: "Marrakech is a city of hidden rooms. Behind a plain wooden door can be a tiled courtyard with orange trees and the sound of water. We help you find those quiet places while also making sense of the colour and energy of the medina.\n\nBeyond the city, the road climbs into the High Atlas and down toward Ouarzazate and the desert. A night in a well-run desert camp, dinner under a wide sky and a slow morning walk across the dunes make a strong counterpoint to the city.",
    travelInfo: "Fly into Marrakech (RAK). Spring and autumn are ideal for both city walks and desert nights. A local guide is recommended for the medina; modest clothing is useful for village and mountain visits.",
    activities: ["Medina and souk walk", "Jardin Majorelle morning", "High Atlas village visit", "Sahara desert camp", "Moroccan cooking class"],
  },
  {
    key: "banff",
    name: "Banff & the Canadian Rockies",
    slug: "banff-canada",
    country: "Canada",
    region: "Alberta",
    cover: "banff",
    gallery: ["banff", "hero"],
    categories: ["Family", "Adventure", "Luxury"],
    featured: false,
    bestTime: "June–September for lakes and hiking; December–March for snow",
    short: "Turquoise lakes, pine-scented trails and wide-open mountain days for every age.",
    full: "The Canadian Rockies are easy to love as a family. Distances are comfortable, lakes are startlingly clear and cable cars, canoes and easy trails make the mountains accessible without a long expedition.\n\nWe base you in Banff and Lake Louise with a private driver-guide for the bigger days. Mornings are for canoeing or a gentle lakeshore walk; afternoons leave room for a hot pool, a bakery stop or simply watching the light move across the peaks.",
    travelInfo: "Fly into Calgary (YYC), then drive roughly 90 minutes to Banff. Summer evenings are long and bright; mountain weather can change quickly, so bring layers and rain jackets. Lake Louise parking is easiest early in the day.",
    activities: ["Canoeing on Lake Louise", "Moraine Lake sunrise", "Icefields Parkway drive", "Banff Gondola", "Family lakeshore hike"],
  },
];

type PackageSeed = {
  title: string;
  slug: string;
  dest: string;
  cover: string;
  gallery: string[];
  categories: string[];
  days: number;
  nights: number;
  priceUsd: number;
  featured: boolean;
  short: string;
  full: string;
  middleDays: Array<[string, string]>;
  activityNames: [string, string, string];
  departureMonths: [number, number, number];
};

const PACKAGES: PackageSeed[] = [
  {
    title: "Annapurna Sunrise Trek",
    slug: "annapurna-sunrise-trek",
    dest: "nepal",
    cover: "nepal",
    gallery: ["nepal", "everest", "hero"],
    categories: ["Trekking", "Adventure"],
    days: 10,
    nights: 9,
    priceUsd: 1480,
    featured: true,
    short: "A gentle-paced guided trek to Poon Hill, then lakeside recovery in Pokhara.",
    full: "This ten-day journey is made for travellers who want a real Himalayan trek without the pressure of a month on the trail. Starting in Pokhara, you walk through rhododendron forest and traditional Gurung villages to Ghorepani, climbing before dawn for the wide Annapurna panorama from Poon Hill.\n\nA private local guide sets the pace, tea-house stays keep you close to the trail and two slow days by Phewa Lake give your legs time to recover. Every detail, from porter support to trail permits, is arranged before you arrive.",
    middleDays: [
      ["Drive to Nayapul and walk to Tikhedhunga", "A short drive from Pokhara brings you to the trailhead. The first afternoon's walk follows the Modi Khola through bamboo and terraced fields to a family-run tea house."],
      ["Climb to Ghorepani through rhododendron forest", "Today's trail climbs stone staircases into cool forest. Your guide sets an unhurried rhythm with rest stops and a picnic lunch before arriving at Ghorepani."],
      ["Sunrise on Poon Hill, then walk to Tadapani", "A pre-dawn walk reaches Poon Hill for first light on Dhaulagiri and Annapurna South. After breakfast, the trail crosses ridgelines and forest to Tadapani."],
      ["Descend to Ghandruk village", "A shorter walking day brings you to the stone roofs of Ghandruk. Visit the Gurung museum and share a meal with a local family."],
      ["Walk out and return to Pokhara", "The final trail section passes waterfalls and terraced hills before a private transfer to your lakeside hotel in Pokhara."],
      ["Slow day on Phewa Lake", "Take a private boat to the lakeside temple, explore the old bazaar or simply rest by the water. Your guide is on hand for optional short walks."],
      ["Pokhara to Kathmandu", "A scenic drive or short flight returns you to Kathmandu for a farewell dinner with your guide."],
    ],
    activityNames: ["Sunrise photography walk", "Gurung home cooking class", "Lakeside spa afternoon"],
    departureMonths: [3, 4, 10],
  },
  {
    title: "Bali Slow Living Escape",
    slug: "bali-slow-living-escape",
    dest: "bali",
    cover: "bali",
    gallery: ["bali", "resort", "positano"],
    categories: ["Couples", "Luxury", "Cultural"],
    days: 7,
    nights: 6,
    priceUsd: 1290,
    featured: true,
    short: "Rice-field mornings, temple rituals and a boutique stay built around doing less, better.",
    full: "Bali rewards a slower pace. This week begins in Ubud, where your days are shaped around rice-field walks, a private silversmith visit and a cooking morning with a local family. Evenings are free for long dinners or a traditional dance performance.\n\nFor the final two nights we move to the quieter coast, with time for the pool, a sunset seafood dinner and a final morning swim before your flight. It is an easy first trip to Bali and a restorative one for repeat visitors.",
    middleDays: [
      ["Ubud markets and the rice terraces", "Meet your local host for a walk through the morning market, then follow the ridge path above Tegallalang's terraces."],
      ["Water temples and a purification ritual", "Travel north with your guide for a respectful morning at a spring temple, followed by a quiet lunch overlooking the rice fields."],
      ["Hands-on Balinese cooking morning", "Shop for spices and herbs, then learn to cook a family recipe in an open-air kitchen. The afternoon is yours."],
      ["Art, silver and a slow afternoon", "Visit a family-run silversmith studio, walk through the Campuhan ridge and enjoy a free evening in Ubud."],
      ["Built environment: transfer to the coast", "Leave the highlands behind for a boutique coastal stay. Settle in, swim and watch the light change over the water."],
    ],
    activityNames: ["Sunrise photography walk", "Balinese cooking class", "Balinese spa afternoon"],
    departureMonths: [4, 6, 9],
  },
  {
    title: "Santorini Caldera Days",
    slug: "santorini-caldera-days",
    dest: "santorini",
    cover: "santorini",
    gallery: ["santorini", "positano", "venice"],
    categories: ["Couples", "Luxury"],
    days: 6,
    nights: 5,
    priceUsd: 1950,
    featured: true,
    short: "Quiet Oia mornings, a private caldera sail and long dinners above the Aegean.",
    full: "Santorini is one of those places that lives in the imagination long before you arrive. We make it feel personal by keeping the days spacious: a sunrise walk in Oia, a private catamaran afternoon on the caldera, a wine tasting on the volcanic soil and unhurried dinners above the sea.\n\nYou stay in a caldera-view property with a terrace and a host who knows the island beyond the postcard. The result is a romantic escape that feels curated but never crowded.",
    middleDays: [
      ["Oia at first light", "Walk with your host before the village wakes, then enjoy breakfast on a quiet terrace while the caldera turns gold."],
      ["Caldera sail and hot springs", "Spend the afternoon on a private catamaran, swimming at the hot springs and along the red cliffs with a freshly prepared lunch on board."],
      ["Wine, village lanes and a long lunch", "Visit two family wineries in Pyrgos and Savvatiano country, with time to wander the old capital's lanes."],
      ["Akrotiri and the quiet south", "Explore the Minoan site of Akrotiri with a guide, then choose a beach afternoon at Vlychada or a cooking class in a village home."],
    ],
    activityNames: ["Sunrise photography walk", "Greek cooking class", "Caldera spa afternoon"],
    departureMonths: [5, 6, 9],
  },
  {
    title: "Amalfi Coast by Sail & Shore",
    slug: "amalfi-coast-by-sail-shore",
    dest: "amalfi",
    cover: "amalfi",
    gallery: ["amalfi", "positano", "venice"],
    categories: ["Couples", "Luxury", "Cultural"],
    days: 7,
    nights: 6,
    priceUsd: 2250,
    featured: true,
    short: "Clifftop villages, a private lemon-grove lunch and one perfect day on the water.",
    full: "This is the Amalfi Coast at its most enjoyable: a private driver for the arrival and departures, ferries when the sea is calm, and a local guide who knows which village lane to take when the midday sun is high.\n\nThe route moves between Positano, Praiano, Amalfi and Ravello, with space for a swim, a long lunch and an afternoon that belongs entirely to you. A day on the water rounds out the week.",
    middleDays: [
      ["Positano at leisure", "Settle into your sea-view room, explore the boutiques and ceramics shops, and take an evening aperitivo above the beach."],
      ["Path of the Gods with a local guide", "Walk the high coastal trail from Bomerano to Nocelle, ending with a slow lunch in a family trattoria."],
      ["Lemon groves and Ravello", "Visit a terraced lemon farm, then explore the gardens and quiet lanes of Ravello with your guide."],
      ["A day by boat along the coast", "Board a private gozzo for a day of swimming stops, Li Galli islets and a stop in Amalfi old town."],
      ["Amalfi and free afternoon", "Climb to the Duomo, wander the paper museum and keep the afternoon open for the beach or a cooking class."],
    ],
    activityNames: ["Sunrise photography walk", "Italian cooking class", "Harbour spa afternoon"],
    departureMonths: [5, 6, 9],
  },
  {
    title: "Kyoto Temples & Tea Houses",
    slug: "kyoto-temples-tea-houses",
    dest: "kyoto",
    cover: "kyoto",
    gallery: ["kyoto", "blog-1", "blog-2"],
    categories: ["Cultural", "Solo", "Luxury"],
    days: 7,
    nights: 6,
    priceUsd: 1780,
    featured: true,
    short: "Dawn temple gardens, a private tea ceremony and neighbourhood food walks in old Kyoto.",
    full: "Kyoto holds its history in layers. With a local host guiding the way, you learn to read the city: the difference between a temple and a shrine, why a garden opens a certain way, and where to find a quiet lunch away from the main streets.\n\nThe itinerary is built around five neighbourhoods with slow mornings, one hands-on craft session and plenty of free time. It works beautifully for solo travellers and for anyone who prefers culture over checklists.",
    middleDays: [
      ["Southern Higashiyama at dawn", "Walk from Kiyomizu-dera through the preserved lanes of Sannenzaka before the shops open. After lunch, visit the quiet bamboo path at Kodai-ji."],
      ["Tea ceremony and Nishiki Market", "A private tea ceremony in a townhouse teaches the rhythm of matcha and hospitality. Later, taste your way through the market with a food guide."],
      ["Arashiyama and the western temples", "Take the early train to Arashiyama for the bamboo grove, then visit Tenryu-ji's garden and pause beside the river."],
      ["Craft and design in central Kyoto", "Visit a small indigo atelier for a hands-on session, then explore the design shops and coffee rooms of Nakagyo."],
      ["Fushimi Inari and southern sake lanes", "Walk the lower paths of Fushimi Inari before the crowds, then taste and learn in the quiet sake district of Fushimi."],
    ],
    activityNames: ["Sunrise photography walk", "Washoku cooking class", "Kyoto onsen afternoon"],
    departureMonths: [3, 4, 10],
  },
  {
    title: "Iceland Ring Road Expedition",
    slug: "iceland-ring-road-expedition",
    dest: "iceland",
    cover: "iceland",
    gallery: ["iceland", "aurora", "hero"],
    categories: ["Adventure", "Couples"],
    days: 8,
    nights: 7,
    priceUsd: 2390,
    featured: true,
    short: "Waterfalls, glaciers and black-sand coast with an aurora-ready local host.",
    full: "This south-and-west Iceland loop is designed for travellers who want dramatic landscapes without a punishing driving schedule. Each day has a clear focus and your driver-guide keeps the pace flexible for weather and light.\n\nYou'll see the classic highlights — Geysir, Gullfoss, Reynisfjara — and also spend time in quieter corners of the West. In aurora season, evenings are left open for the forecast to guide us.",
    middleDays: [
      ["Golden Circle and the rift valley", "Walk between the continents at Þingvellir, watch Strokkur erupt and feel the spray at Gullfoss before an evening at a geothermal pool."],
      ["Waterfalls of the south coast", "Explore Seljalandsfoss and Skógafoss with time for the lesser-known Gljúfrabúi, followed by a farm-to-table lunch."],
      ["Glacier country and the black beach", "Join a guided glacier walk, then visit the ice lagoon and Reynisfjara's basalt columns before dinner looking toward the sea stacks."],
      ["Vík to the quiet east", "Drive through mossy lava fields to Fjaðrárgljúfur canyon and continue to a small harbour village with a good local kitchen."],
      ["East fjords and the journey west", "Take the scenic route through reindeer country, with stops at waterfalls and a hot pool before settling into your hotel."],
      ["Northern lights chase or midnight sun", "Your host reads the aurora forecast and weather, then chooses the best route for the evening's sky."],
    ],
    activityNames: ["Sunrise photography walk", "Icelandic cooking class", "Geothermal spa afternoon"],
    departureMonths: [2, 6, 9],
  },
  {
    title: "Sacred Inca Trail to Machu Picchu",
    slug: "sacred-inca-trail-machu-picchu",
    dest: "peru",
    cover: "machu-picchu",
    gallery: ["machu-picchu", "cta", "story-2"],
    categories: ["Adventure", "Trekking", "Cultural"],
    days: 9,
    nights: 8,
    priceUsd: 2150,
    featured: true,
    short: "Acclimatise in the Sacred Valley, then walk the classic Inca Trail with expert guides.",
    full: "The Inca Trail is more than a hike to a famous ruin. It is four days of stone paths, cloud forest, orchids and mountain vistas, ending at the Sun Gate as the light rises over Machu Picchu. Our team handles permits, porters, chefs and camp logistics so you can carry only what you need.\n\nWe begin slowly in Cusco and the Sacred Valley to acclimatise, with market visits and weaving demonstrations that give the trail context. A final afternoon in Aguas Calientes and a guided citadel visit complete the journey.",
    middleDays: [
      ["Arrival in Cusco and gentle acclimatisation", "Meet your guide for a short briefing and a slow afternoon around San Blas. Keep the day easy and hydrate well."],
      ["Sacred Valley and weaving villages", "Drive to Pisac market and visit a women's weaving cooperative. Continue to Ollantaytambo, a living Inca town beneath its fortress."],
      ["Inca Trail day one: trailhead to Wayllabamba", "Begin at Piskacucho and walk beside the Urubamba River. Camp at Wayllabamba among the mountains."],
      ["Inca Trail day two: over Dead Woman's Pass", "Climb through cloud forest to Warmiwañusqa pass, then descend to Pacaymayo for a hot dinner and an early night."],
      ["Inca Trail day three: Runkurakay and Sayacmarca", "A beautiful day of stone stairways, cloud forest and archaeological sites, ending at Wiñay Wayna's terraces."],
      ["Machu Picchu at sunrise", "Leave before dawn for the Sun Gate. After first light over the citadel, enjoy a guided tour, then take the train to Ollantaytambo."],
      ["Return to Cusco and farewell dinner", "A slow morning in the valley before returning to Cusco for a farewell pisco sour and dinner with your guide."],
    ],
    activityNames: ["Sunrise photography walk", "Peruvian cooking class", "Sacred Valley spa afternoon"],
    departureMonths: [5, 7, 9],
  },
  {
    title: "Marrakech & Sahara Nomad Trail",
    slug: "marrakech-sahara-nomad-trail",
    dest: "morocco",
    cover: "morocco",
    gallery: ["morocco", "story-2", "story-1"],
    categories: ["Cultural", "Adventure", "Solo"],
    days: 6,
    nights: 5,
    priceUsd: 1190,
    featured: false,
    short: "Medina courtyards, Atlas passes and a night under the stars in the Sahara.",
    full: "Morocco is a country of strong contrasts, and this route fits many of them into a manageable six days. You start in Marrakech, learning how to read the medina with a local guide, before climbing through the High Atlas toward kasbah country and the dunes.\n\nWith a private driver and a thoughtfully chosen desert camp, the long drives are part of the pleasure. Bring an open mind and a camera; the light changes every hour.",
    middleDays: [
      ["Guided Marrakech medina walk", "Explore the souks with a local guide, visit a historic fondouk and learn the stories behind the city's walls and gardens."],
      ["Jardin Majorelle and a cooking class", "A calm morning in the gardens, followed by a hands-on tagine class in a Marrakech riad."],
      ["Crossing the High Atlas to Ait Benhaddou", "Drive over the Tizi n'Tichka pass with stops at Berber villages and a guided walk through the earthen kasbah."],
      ["Kasbahs to the dunes", "Travel through the Draa Valley's palm groves and arrive at a private desert camp in time for a camel walk at sunset."],
    ],
    activityNames: ["Sunrise photography walk", "Moroccan cooking class", "Hammam spa afternoon"],
    departureMonths: [3, 4, 10],
  },
  {
    title: "Canadian Rockies Family Lodge",
    slug: "canadian-rockies-family-lodge",
    dest: "banff",
    cover: "banff",
    gallery: ["banff", "hero"],
    categories: ["Family", "Adventure"],
    days: 6,
    nights: 5,
    priceUsd: 1640,
    featured: false,
    short: "Canoe mornings, easy mountain trails and a private guide for the whole family.",
    full: "The Rockies are a wonderfully straightforward place to travel with children. This six-day holiday stays in two comfortable lodges and uses a private driver-guide, so there is no pressure to pack the car or rush between sights.\n\nEach day pairs one memorable activity with plenty of downtime: a canoe on Lake Louise, the Banff gondola, a gentle lakeshore trail and a day on the Icefields Parkway. Our local host can adapt walks and timings for younger children or grandparents.",
    middleDays: [
      ["Lake Louise at first light", "Canoe on the lake before the day visitors arrive, then take a short walk along the lakeshore trail with your guide."],
      ["Moraine Lake and Valley of the Ten Peaks", "An early transfer to Moraine Lake, followed by a relaxed picnic and an afternoon at the lodge pool."],
      ["Banff and the gondola", "Ride the Banff Gondola for ridge-top views, then explore the town's bakeries and the Bow Falls trail."],
      ["Icefields Parkway day", "Drive the famous parkway with stops at Peyto Lake and Columbia Icefield, with a private guide keeping the day flexible."],
    ],
    activityNames: ["Sunrise photography walk", "Family campfire cooking", "Mountain spa afternoon"],
    departureMonths: [6, 7, 9],
  },
  {
    title: "Everest Base Camp Classic",
    slug: "everest-base-camp-classic",
    dest: "nepal",
    cover: "everest",
    gallery: ["everest", "nepal", "hero"],
    categories: ["Trekking", "Adventure", "Solo"],
    days: 14,
    nights: 13,
    priceUsd: 2450,
    featured: false,
    short: "The classic walk to the foot of the world's highest mountain, with careful acclimatisation.",
    full: "The trek to Everest Base Camp is a journey through Sherpa villages, Buddhist monasteries and high alpine valleys. Our fourteen-day itinerary follows a careful acclimatisation schedule, with rest days built in and an experienced guide monitoring how each trekker is adapting to altitude.\n\nTea-house accommodation keeps the experience grounded and comfortable, while a porter team carries the heavy loads. Reaching Base Camp is a genuine achievement, and the mountain views from Kala Patthar are the reward.",
    middleDays: [
      ["Fly to Lukla and walk to Phakding", "A short mountain flight lands at Lukla. Meet the porter team and walk gently down to Phakding beside the Dudh Koshi river."],
      ["Trek to Namche Bazaar", "Cross suspension bridges and enter Sagarmatha National Park. Climb to the thriving Sherpa town of Namche Bazaar."],
      ["Acclimatisation day in Namche", "A short hike above town helps your body adjust. Visit the Sherpa museum and rest in the afternoon."],
      ["Trek to Tengboche", "Walk through pine forest with Ama Dablam ahead, arriving at Tengboche monastery in time for afternoon prayers."],
      ["Trek to Dingboche", "Leave the tree line behind for the wide Imja Valley. Take a slow pace and settle into your tea house."],
      ["Acclimatisation day in Dingboche", "A gentle climb to Nangkartshang viewpoint rewards with views of Makalu and Island Peak. Return to Dingboche for the night."],
      ["Trek to Lobuche", "Follow the moraine of the Khumbu Glacier past Thukla's memorials to Lobuche."],
      ["Trek to Gorak Shep and Everest Base Camp", "Walk beside the glacier to Base Camp, sharing the moment with your guide and porter team. Return to Gorak Shep for the night."],
      ["Kala Patthar sunrise and return to Pheriche", "Climb in the pre-dawn for the classic Everest view, then descend to the warmer air of Pheriche."],
      ["Descend to Namche Bazaar", "A long, satisfying downhill day through familiar villages, with time to celebrate with your team."],
      ["Namche to Lukla", "Complete the final trail section through Monjo and Phakding to Lukla for a farewell evening."],
      ["Fly to Kathmandu", "A morning mountain flight returns you to Kathmandu, where a day room and farewell dinner await."],
    ],
    activityNames: ["Sunrise photography walk", "Sherpa kitchen cooking class", "Kathmandu spa afternoon"],
    departureMonths: [3, 4, 10],
  },
];

function itineraryFor(pkg: PackageSeed, destinationName: string): Array<{ dayNumber: number; title: string; description: string }> {
  const entries: Array<{ dayNumber: number; title: string; description: string }> = [
    {
      dayNumber: 1,
      title: `Arrive in ${destinationName}`,
      description: `Your local host meets you on arrival and travels with you to your first hotel. Settle in, then join a relaxed welcome briefing and dinner with time to ask questions about the days ahead.`,
    },
  ];
  const middleSlots = pkg.days - 2;
  for (let i = 0; i < middleSlots; i += 1) {
    const custom = pkg.middleDays[i];
    if (custom) {
      entries.push({ dayNumber: i + 2, title: custom[0], description: custom[1] });
    } else {
      entries.push({
        dayNumber: i + 2,
        title: `A day at your own pace in ${destinationName}`,
        description: `Keep the day flexible with a slow morning, an optional short walk with your host, and time for a favourite café or market. Your guide will share a short list of ideas the evening before.`,
      });
    }
  }
  entries.push({
    dayNumber: pkg.days,
    title: "Farewell and departure",
    description: `Enjoy a final unhurried breakfast. Your host arranges your transfer for departure, with plenty of time to check in and say goodbye.`,
  });
  return entries;
}

function generatePassword(): string {
  return `${randomBytes(9).toString("base64url")}7a`;
}

async function main() {
  const db = await getDb();
  const existingRoles = await db.select().from(rolesTable).limit(1);
  if (existingRoles.length > 0) {
    console.error("Database already contains roles/data. Run `npm run db:reset` to rebuild the local database.");
    process.exit(1);
  }

  console.log("Seeding Sacred Destination development data...");

  /* 1. Roles and permissions */
  const insertedPermissions = await db
    .insert(permissionsTable)
    .values(PERMISSION_DEFINITIONS.map((p) => ({ key: p.key, description: p.description })))
    .returning();
  const insertedRoles = await db
    .insert(rolesTable)
    .values(
      ROLE_DEFINITIONS.map((role) => ({
        name: role.name,
        label: role.label,
        description: role.description,
      })),
    )
    .returning();
  const permissionIdByKey = new Map(insertedPermissions.map((p) => [p.key, p.id]));
  const roleIdByName = new Map(insertedRoles.map((r) => [r.name, r.id]));
  const rolePermissionRows: Array<{ roleId: string; permissionId: string }> = [];
  for (const role of ROLE_DEFINITIONS) {
    for (const key of ROLE_PERMISSION_MAP[role.name]) {
      const permissionId = permissionIdByKey.get(key);
      const roleId = roleIdByName.get(role.name);
      if (permissionId && roleId) rolePermissionRows.push({ roleId, permissionId });
    }
  }
  await db.insert(rolePermissions).values(rolePermissionRows);

  /* 2. Accounts */
  const sharedSeedPassword = process.env.SEED_PASSWORD;
  const credentials: Array<{ email: string; password: string; role: string; name: string }> = [];
  const userIdByKey = new Map<string, string>();
  let superAdminId = "";

  for (const account of ACCOUNTS) {
    const password = sharedSeedPassword ?? generatePassword();
    const passwordHash = await hashPassword(password);
    const now = new Date();
    const inserted = await db
      .insert(users)
      .values({
        email: account.email,
        passwordHash,
        fullName: account.fullName,
        phone: account.phone,
        country: account.country,
        avatarUrl: account.role === "customer" ? (account.key === "anika" ? SEED_IMG("avatar-1") : SEED_IMG("avatar-2")) : null,
        status: "active",
        emailVerifiedAt: now,
        lastLoginAt: null,
      })
      .returning();
    const user = inserted[0];
    userIdByKey.set(account.key, user.id);
    if (account.key === "super") superAdminId = user.id;
    await db.insert(userProfiles).values({
      userId: user.id,
      bio: account.role === "customer" ? "Loves slow mornings, mountain trails and meeting local cooks." : null,
      travelPreferences: account.role === "customer" ? { interests: ["culture", "food", "walking"], pace: "slow" } : {},
    });
    await db.insert(userRoles).values({
      userId: user.id,
      roleId: roleIdByName.get(account.role)!,
      assignedBy: account.key === "super" ? null : superAdminId || null,
    });
    credentials.push({ email: account.email, password, role: account.role, name: account.fullName });
  }

  const superAdmin = {
    id: userIdByKey.get("super")!,
    email: ACCOUNTS[0].email,
    fullName: ACCOUNTS[0].fullName,
  };
  const adminId = userIdByKey.get("admin")!;
  const staffId = userIdByKey.get("staff")!;
  const anikaId = userIdByKey.get("anika")!;
  const rohanId = userIdByKey.get("rohan")!;

  mkdirSync(resolve(process.cwd(), ".data"), { recursive: true });
  const credPath = resolve(process.cwd(), ".data", "seed-credentials.json");
  writeFileSync(credPath, JSON.stringify({ note: "Local development accounts only. Never commit this file.", accounts: credentials }, null, 2), { mode: 0o600 });

  /* 3. Media */
  const insertedMedia = await db
    .insert(media)
    .values(
      MEDIA_SEED.map((item) => {
        const filePath = resolve(process.cwd(), "public", "images", "seed", `${item.file}.jpg`);
        const fileSize = existsSync(filePath) ? statSync(filePath).size : 0;
        return {
          url: SEED_IMG(item.file),
          pathname: `seed/${item.file}.jpg`,
          altText: item.alt,
          title: item.title,
          mimeType: "image/jpeg",
          size: fileSize,
          folder: item.folder,
          uploadedBy: adminId,
        };
      }),
    )
    .returning();
  const mediaByKey = new Map<string, string>();
  MEDIA_SEED.forEach((item, index) => mediaByKey.set(item.key, insertedMedia[index].id));
  const mediaUrlByKey = new Map<string, string>(MEDIA_SEED.map((item) => [item.key, SEED_IMG(item.file)]));

  /* 4. Destinations */
  const destinationIdByKey = new Map<string, string>();
  for (const [index, dest] of DESTINATIONS.entries()) {
    const inserted = await db
      .insert(destinations)
      .values({
        name: dest.name,
        slug: dest.slug,
        country: dest.country,
        region: dest.region,
        shortDescription: dest.short,
        fullDescription: dest.full,
        bestTimeToVisit: dest.bestTime,
        travelInfo: dest.travelInfo,
        popularActivities: dest.activities,
        coverMediaId: mediaByKey.get(dest.cover) ?? null,
        featured: dest.featured,
        status: "published",
        seoTitle: `${dest.name}, ${dest.country} | Sacred Destination`,
        seoDescription: dest.short,
        sortOrder: index,
        publishedAt: new Date(),
      })
      .returning();
    destinationIdByKey.set(dest.key, inserted[0].id);
    await db.insert(destinationCategories).values(dest.categories.map((category) => ({ destinationId: inserted[0].id, category })));
    await db.insert(destinationGalleries).values(
      dest.gallery.map((mediaKey, galleryIndex) => ({
        destinationId: inserted[0].id,
        mediaId: mediaByKey.get(mediaKey)!,
        caption: dest.name,
        sortOrder: galleryIndex,
      })),
    );
  }

  /* 5. Packages */
  const packageIdBySlug = new Map<string, string>();
  const packageIdByKey = new Map<string, string>();

  for (const [index, pkg] of PACKAGES.entries()) {
    const destinationId = destinationIdByKey.get(pkg.dest)!;
    const destination = DESTINATIONS.find((d) => d.key === pkg.dest)!;
    const inserted = await db
      .insert(packages)
      .values({
        destinationId,
        name: pkg.title,
        slug: pkg.slug,
        shortDescription: pkg.short,
        fullDescription: pkg.full,
        coverMediaId: mediaByKey.get(pkg.cover) ?? null,
        durationDays: pkg.days,
        durationNights: pkg.nights,
        minTravellers: 1,
        maxTravellers: 12,
        departureInfo: "Scheduled small-group departures and custom dates are available. Dates are confirmed by our team with your quotation.",
        accommodationDetails: "Hand-picked boutique hotels, lodges or tea houses on a twin-share basis unless a private room is selected.",
        transportationDetails: "Private airport transfers and comfortable local transport throughout. Internal flights or trains are listed in your final itinerary.",
        guideInfo: "A local English-speaking host supports every journey, with private guiding available as an option.",
        activities: pkg.activityNames.join(" · "),
        additionalInfo: "Prices are per person and depend on season, room selection and traveller ages. Your quotation confirms the final inclusions.",
        importantNotes: "This is a booking request, not a confirmed booking. Please do not book flights until our team confirms your trip in writing.",
        preparationRequirements: "A reasonable level of fitness is helpful. We send a detailed packing and preparation guide after confirmation.",
        allowCustomDates: true,
        featured: pkg.featured,
        status: "published",
        seoTitle: `${pkg.title} — ${pkg.days} Days | Sacred Destination`,
        seoDescription: pkg.short,
        sortOrder: index,
        publishedAt: new Date(),
      })
      .returning();
    const packageId = inserted[0].id;
    packageIdBySlug.set(pkg.slug, packageId);
    packageIdByKey.set(pkg.dest + ":" + pkg.slug, packageId);

    await db.insert(packageCategories).values(pkg.categories.map((category) => ({ packageId, category })));
    if (pkg.gallery.length) {
      await db.insert(packageImages).values(
        pkg.gallery.map((mediaKey, galleryIndex) => ({
          packageId,
          mediaId: mediaByKey.get(mediaKey)!,
          caption: `${pkg.title} — ${destination.name}`,
          sortOrder: galleryIndex,
        })),
      );
    }
    await db.insert(packageItineraries).values(
      itineraryFor(pkg, destination.name).map((day) => ({ packageId, ...day })),
    );

    const inclusions = [
      `${pkg.nights} nights of accommodation as described in your final itinerary`,
      "Daily breakfast and meals listed in the itinerary",
      "All listed transfers, entrance fees and guided experiences",
      "Local English-speaking host support throughout",
      "24/7 emergency contact line while travelling",
    ];
    const exclusions = [
      "International flights and airport taxes",
      "Travel insurance (required for all travellers)",
      "Visa fees and personal expenses",
      "Meals not listed in the itinerary",
      "Optional activities and gratuities",
    ];
    await db.insert(packageInclusions).values(inclusions.map((text, sortOrder) => ({ packageId, text, sortOrder })));
    await db.insert(packageExclusions).values(exclusions.map((text, sortOrder) => ({ packageId, text, sortOrder })));

    const priceUsd = new Decimal(pkg.priceUsd);
    const childUsd = roundMoney(priceUsd.mul(0.75));
    const nprPrice = convertCurrency(priceUsd, "USD", "NPR", RATE);
    const nprChild = convertCurrency(childUsd, "USD", "NPR", RATE);
    await db.insert(packagePricing).values([
      {
        packageId,
        currency: "USD",
        pricePerPerson: toMoneyString(priceUsd),
        childPricePerPerson: toMoneyString(childUsd),
        infantPricePerPerson: "0.00",
        isActive: true,
      },
      {
        packageId,
        currency: "NPR",
        pricePerPerson: toMoneyString(nprPrice),
        childPricePerPerson: toMoneyString(nprChild),
        infantPricePerPerson: "0.00",
        isActive: true,
      },
    ]);

    const optionRows = [
      { category: "accommodation", name: "Boutique stay (included)", description: "Our hand-picked smaller properties, breakfast included.", price: "0.00", pricingUnit: "per_person" },
      { category: "accommodation", name: "Premium stay upgrade", description: "Larger rooms and a higher hotel category where available.", price: "240.00", pricingUnit: "per_person" },
      { category: "room", name: "Twin / double share (included)", description: "Share with your travel companion in a twin or double room.", price: "0.00", pricingUnit: "per_person" },
      { category: "room", name: "Private room", description: "Your own room throughout the journey.", price: "320.00", pricingUnit: "per_person" },
      { category: "room", name: "Private suite", description: "Suite or best available room at each property.", price: "620.00", pricingUnit: "per_person" },
      { category: "transport", name: "Shared transfers (included)", description: "Scheduled private-group transfers for arrival, departure and listed days.", price: "0.00", pricingUnit: "per_booking" },
      { category: "transport", name: "Private car & driver", description: "Dedicated vehicle and driver for all listed road journeys.", price: "180.00", pricingUnit: "per_booking" },
      { category: "guide", name: "Local host support (included)", description: "English-speaking local host reachable throughout your trip.", price: "0.00", pricingUnit: "per_booking" },
      { category: "guide", name: "Private English-speaking guide", description: "A dedicated guide for all included touring days.", price: "260.00", pricingUnit: "per_booking" },
      { category: "activity", name: pkg.activityNames[0], description: "A small-group session with a local expert. Book early.", price: "45.00", pricingUnit: "per_person" },
      { category: "activity", name: pkg.activityNames[1], description: "Hands-on experience with a local host, including ingredients.", price: "55.00", pricingUnit: "per_person" },
      { category: "activity", name: pkg.activityNames[2], description: "A restorative pause built into your itinerary.", price: "85.00", pricingUnit: "per_person" },
      { category: "service", name: "Airport lounge access", description: "Pre-departure lounge pass at your departure airport.", price: "60.00", pricingUnit: "per_person" },
      { category: "service", name: "Trip protection concierge", description: "Priority rebooking support and extra document checks before travel.", price: "35.00", pricingUnit: "per_booking" },
    ];
    await db.insert(packageOptions).values(
      optionRows.map((option, sortOrder) => ({
        packageId,
        category: option.category,
        name: option.name,
        description: option.description,
        price: option.price,
        currency: "USD" as CurrencyCode,
        pricingUnit: option.pricingUnit,
        isActive: true,
        sortOrder,
      })),
    );

    const departureRows = pkg.departureMonths.map((month, depIndex) => {
      const day = 8 + ((index * 3 + depIndex * 7) % 15);
      const departureDate = `2027-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      return {
        packageId,
        departureDate,
        returnDate: addDaysISO(departureDate, pkg.days - 1),
        capacity: 12,
        status: index === 8 && depIndex === 2 ? ("unavailable" as const) : ("available" as const),
        notes: depIndex === 0 ? "Early-season departure" : depIndex === 1 ? "Recommended departure" : null,
      };
    });
    await db.insert(packageDepartures).values(departureRows);
  }

  /* 6. Currency, settings, homepage */
  await db.insert(currencySettings).values({
    id: 1,
    defaultCurrency: "USD",
    nprPerUsd: "134.500000",
    nprSymbol: "NPR",
    usdSymbol: "$",
    decimalPlaces: 2,
    roundingMode: "half_up",
    updatedBy: adminId,
  });

  for (const [key, value] of Object.entries(DEFAULT_SITE_SETTINGS)) {
    await db.insert(siteSettings).values({ key, value, updatedBy: adminId });
  }

  const trustIndicators: TrustIndicator[] = [
    { number: "01", title: "Trusted experience", description: "Twelve years of planning small, thoughtful journeys — with local teams we know by name." },
    { number: "02", title: "Best trip guidance", description: "Honest advice on pace, season and budget before you commit. No pressure, ever." },
    { number: "03", title: "Customer satisfaction", description: "Most of our travellers come back, or send the people they love. We take that seriously." },
    { number: "04", title: "Local expertise", description: "Guides and hosts who live where you travel, and know the quiet hours worth keeping." },
  ];

  await db.insert(homepageSections).values([
    {
      sectionKey: "hero",
      eyebrow: "Travel, considered.",
      title: "Your Next Journey Begins Here",
      subtitle: "Thoughtful journeys to the places that stay with you — from Himalayan trails to quiet island mornings.",
      body: "Sacred Destination is a boutique travel agency planning every route, stay and small detail around how you like to travel.",
      ctaLabel: "Plan your trip",
      ctaUrl: "/plan",
      mediaId: mediaByKey.get("hero") ?? null,
      content: {
        secondaryCtaLabel: "Explore destinations",
        secondaryCtaUrl: "/destinations",
        plannerTitle: "Find your next journey",
        plannerHint: "Search real destinations and travel dates",
      },
      isPublished: true,
      sortOrder: 1,
    },
    {
      sectionKey: "featured_destinations",
      eyebrow: "Destinations",
      title: "Places worth the journey",
      subtitle: "A considered collection of landscapes, cultures and coastlines we know intimately.",
      ctaLabel: "View all destinations",
      ctaUrl: "/destinations",
      content: {},
      isPublished: true,
      sortOrder: 2,
    },
    {
      sectionKey: "featured_packages",
      eyebrow: "Trips & packages",
      title: "Journeys shaped around you",
      subtitle: "Start with one of our signature trips. Every itinerary can be adjusted to your dates, pace and travel style.",
      ctaLabel: "View all trips",
      ctaUrl: "/packages",
      content: {},
      isPublished: true,
      sortOrder: 3,
    },
    {
      sectionKey: "story",
      eyebrow: "Our story",
      title: "We travel slowly, and we plan carefully.",
      subtitle: "Sacred Destination began with a simple belief: a good journey should feel personal, never packaged.",
      body: "We are a small team of travel planners, mountain guides and hosts who live across the places we sell. That means when we recommend a tea house in Ghorepani or a quiet courtyard in Ubud, it is because we have sat there ourselves.\n\nWe keep groups small, work directly with local families and stay reachable from the first conversation to the flight home. It is a quieter way to run a travel agency — and it makes for far better trips.",
      ctaLabel: "Read our story",
      ctaUrl: "/about",
      mediaId: mediaByKey.get("story-1") ?? null,
      content: {
        features: [
          { title: "Local first", description: "We work with guides, hosts and family-run stays who call these places home." },
          { title: "Small by design", description: "Fewer travellers, more attention, and space for the unexpected." },
        ],
        stat: { value: "12+", label: "Years planning meaningful journeys" },
        secondaryMediaId: mediaByKey.get("story-2") ?? null,
      },
      isPublished: true,
      sortOrder: 4,
    },
    {
      sectionKey: "trust",
      eyebrow: "Why travellers trust us",
      title: "Why Travellers Trust Us",
      subtitle: "Clear advice, careful planning and real people who answer when you call.",
      content: { indicators: trustIndicators },
      isPublished: true,
      sortOrder: 5,
    },
    {
      sectionKey: "testimonials",
      eyebrow: "Traveller stories",
      title: "Traveller Stories & Reviews",
      subtitle: "Unedited words from travellers who let us plan a small part of their lives.",
      content: {},
      isPublished: true,
      sortOrder: 6,
    },
    {
      sectionKey: "next_trip_cta",
      eyebrow: "Where to next?",
      title: "Plan Your Next Trip With Confidence And Ease",
      subtitle: "Tell us how you like to travel. We will shape the route, the stays and the small details around you — then send a clear, considered quotation.",
      ctaLabel: "Start planning",
      ctaUrl: "/plan",
      mediaId: mediaByKey.get("cta") ?? null,
      content: {},
      isPublished: true,
      sortOrder: 7,
    },
    {
      sectionKey: "blog",
      eyebrow: "Travel journal",
      title: "Notes from the road",
      subtitle: "Practical guides, field notes and small observations from our team and our travellers.",
      ctaLabel: "Read all stories",
      ctaUrl: "/blog",
      content: {},
      isPublished: true,
      sortOrder: 8,
    },
  ]);

  /* 7. Testimonials */
  await db.insert(testimonials).values([
    {
      customerName: "Sofia Bennett",
      location: "Melbourne, Australia",
      quote: "Every morning felt considered. Our host knew exactly when to take us somewhere and when to leave us alone with the view.",
      rating: 5,
      imageUrl: mediaUrlByKey.get("avatar-1"),
      destinationLabel: "Santorini, Greece",
      packageId: packageIdBySlug.get("santorini-caldera-days") ?? null,
      featured: true,
      published: true,
      sortOrder: 1,
    },
    {
      customerName: "Daniel Okafor",
      location: "London, United Kingdom",
      quote: "I had never trekked before. The team answered every anxious email before I left, and the guide was calm, generous and brilliant company.",
      rating: 5,
      imageUrl: mediaUrlByKey.get("avatar-2"),
      destinationLabel: "Annapurna, Nepal",
      packageId: packageIdBySlug.get("annapurna-sunrise-trek") ?? null,
      featured: true,
      published: true,
      sortOrder: 2,
    },
    {
      customerName: "Mei Tanaka",
      location: "Singapore",
      quote: "Kyoto at dawn, before the crowds, was worth everything. The tea ceremony was the quietest hour of my year.",
      rating: 5,
      imageUrl: mediaUrlByKey.get("avatar-3"),
      destinationLabel: "Kyoto, Japan",
      packageId: packageIdBySlug.get("kyoto-temples-tea-houses") ?? null,
      featured: true,
      published: true,
      sortOrder: 3,
    },
    {
      customerName: "Lucas Pereira",
      location: "Lisbon, Portugal",
      quote: "Clear pricing, quick replies and a trip that felt like ours rather than a template. We are already planning the next one.",
      rating: 5,
      imageUrl: mediaUrlByKey.get("avatar-4"),
      destinationLabel: "Machu Picchu, Peru",
      packageId: packageIdBySlug.get("sacred-inca-trail-machu-picchu") ?? null,
      featured: true,
      published: true,
      sortOrder: 4,
    },
  ]);

  /* 8. Blog */
  const blogCategoryRows = await db
    .insert(blogCategories)
    .values([
      { name: "Field notes", slug: "field-notes", description: "Small observations from our travels." },
      { name: "Practical guides", slug: "guides", description: "Season, packing and planning advice." },
      { name: "Traveller stories", slug: "traveller-stories", description: "Journeys told by the people who took them." },
    ])
    .returning();
  const blogCategoryBySlug = new Map(blogCategoryRows.map((c) => [c.slug, c.id]));

  const tagRows = await db
    .insert(blogTags)
    .values([
      { name: "Nepal", slug: "nepal" },
      { name: "Trekking", slug: "trekking" },
      { name: "Bali", slug: "bali" },
      { name: "Slow travel", slug: "slow-travel" },
      { name: "Iceland", slug: "iceland" },
      { name: "Packing", slug: "packing" },
    ])
    .returning();
  const tagByName = new Map(tagRows.map((tag) => [tag.name, tag.id]));

  const posts = [
    {
      title: "How to choose your first Himalayan trek",
      slug: "choose-your-first-himalayan-trek",
      excerpt: "Height, days and daily walking hours matter more than the name of the peak. A practical way to pick a first trek that you will actually enjoy.",
      cover: "blog-1",
      category: "guides",
      featured: true,
      publishedAt: new Date("2026-11-18T09:00:00Z"),
      tags: ["Nepal", "Trekking"],
      content: `## Start with days on your feet, not the summit

A first Himalayan trek should leave you wanting another one. The most common mistake is choosing a route because of a famous name, then discovering that the daily walking hours are longer than you expected.

For a first trip, look for an itinerary with **five to eight walking days**, at least one built-in rest day and a maximum sleeping altitude below 3,500 m. Tea-house trails in the Annapurna region suit many first-time trekkers because the villages are comfortable, the views arrive early and there are easy ways to shorten a day if needed.

## Three questions to ask before you book

1. **How long is the longest walking day?** Ask for hours, not kilometres. A four-hour day on stone steps feels very different from four hours on a flat valley trail.
2. **Where do you sleep on the highest night?** Sleeping altitude matters more than the highest point you touch during the day.
3. **What happens if you need to turn back?** A good operator has a clear plan, local support and no pressure to push on.

## What to pack (and what to leave)

You need less than you think. Two hiking tops, one warm mid-layer, a waterproof shell, broken-in boots and a refillable bottle cover most of it. Porters or mules carry the heavy bag on our Annapurna Sunrise Trek, so a small day pack is all you carry each day.

> The best first trek is the one where you still have energy to look up.

If you are unsure, tell us your usual walking routine and how you feel about stairs. We would rather suggest a gentler route than have you endure the wrong one.`,
    },
    {
      title: "A slower morning in Ubud",
      slug: "a-slower-morning-in-ubud",
      excerpt: "Before the day visitors arrive, Ubud belongs to offerings, incense and the sound of brooms on stone. Here is how to find that hour.",
      cover: "blog-2",
      category: "field-notes",
      featured: false,
      publishedAt: new Date("2026-10-26T09:00:00Z"),
      tags: ["Bali", "Slow travel"],
      content: `## Go left when the map says right

The first light in Ubud is soft and slightly damp. By six, women are placing small woven offerings of flowers and rice on doorsteps and shop counters. By seven, the market is busy with breakfast stalls and the first tour buses are still twenty minutes away.

Walk north from the palace, away from the main market, and the lanes narrow quickly. You will pass family compounds with carved wooden doors, a school courtyard filling with children, and a warung opening its shutters one panel at a time. There is no ticketed sight here. That is the point.

## Breakfast worth sitting down for

Find a small warung with a few plastic stools and a handwritten menu. Order *nasi campur* or black rice pudding and a strong coffee. Sit for twenty minutes longer than you planned. In Bali, the morning is not a queue to be cleared before the "real" day begins; it is the best part of the day.

## A note on temples

If you visit a temple in the morning, wear a sarong and a top that covers your shoulders. Step quietly around anyone who is praying. Offerings on the pavement are not litter; step around them. A respectful visit is always more memorable than a photograph taken in a hurry.

Our Bali Slow Living Escape keeps the first three mornings completely unscheduled for exactly this reason. Your local host will show you the way, then leave you to wander.`,
    },
    {
      title: "Packing for Iceland in shoulder season",
      slug: "packing-for-iceland-shoulder-season",
      excerpt: "In Iceland, the forecast is a conversation starter, not a promise. A simple layered kit keeps you comfortable from waterfall spray to aurora hours.",
      cover: "blog-3",
      category: "guides",
      featured: false,
      publishedAt: new Date("2026-09-14T09:00:00Z"),
      tags: ["Iceland", "Packing"],
      content: `## Layers beat bulk

The secret to packing for Iceland is not a heavier coat. It is a system of layers you can add and remove as the weather changes, often more than once in a day.

Start with a **merino or synthetic base layer** that stays warm when damp. Add a light fleece or wool mid-layer, then a waterproof shell with a hood. Avoid cotton next to your skin; it holds water and takes hours to dry.

## Footwear and the small things

Waterproof walking shoes with good grip are essential, even if you are not planning long hikes. Add a warm hat, thin gloves, and a buff or scarf that can cover your neck. Sunglasses help in snow glare, and a swimsuit earns its place for geothermal pools.

For aurora evenings, bring a thin thermal layer you can wear under your regular clothes. Standing still in a dark field at minus five feels much colder than walking.

## What we carry for guests

On our Iceland Ring Road Expedition, your driver-guide carries extra blankets, a thermos and a charging cable. We also build a flexible hour into each evening during aurora season, so the forecast decides when to eat and where to drive.

You do not need specialist gear to have a brilliant time. You need to be dry, warm and willing to change plans when the sky clears.`,
    },
  ];

  for (const post of posts) {
    const inserted = await db
      .insert(blogPosts)
      .values({
        title: post.title,
        slug: post.slug,
        excerpt: post.excerpt,
        content: post.content,
        coverMediaId: mediaByKey.get(post.cover) ?? null,
        categoryId: blogCategoryBySlug.get(post.category) ?? null,
        authorId: adminId,
        status: "published",
        featured: post.featured,
        publishedAt: post.publishedAt,
        seoTitle: `${post.title} | Sacred Destination Journal`,
        seoDescription: post.excerpt,
      })
      .returning();
    await db.insert(blogPostTags).values(
      post.tags.map((tag) => ({ postId: inserted[0].id, tagId: tagByName.get(tag)! })),
    );
  }

  /* 9. Legal pages */
  await db.insert(pages).values([
    {
      slug: "privacy-policy",
      title: "Privacy Policy",
      status: "published",
      content: `## What we collect

When you create an account, submit an enquiry or send a booking request, we collect the details you give us: your name, email address, phone number, country, travel dates, traveller counts and any preferences you share. If you contact support, we keep the messages so we can help you.

## How we use it

We use your information to respond to enquiries, prepare quotations, manage booking requests, issue documents and send service updates. Account emails are used for security and booking notifications, not marketing, unless you separately subscribe to our newsletter.

## Storage and security

Passwords are stored as salted hashes. Sessions use secure, HTTP-only cookies. Access to booking and customer data is limited by staff roles, and administrative actions are recorded in an audit log.

## Service providers

We use Neon for database hosting, Vercel for application hosting and media storage, and Resend for transactional email when configured. These providers process data on our behalf.

## Your choices

You can ask to access, correct or delete your personal information by writing to hello@sacreddestination.com. Booking records may be retained where needed to meet legal or accounting obligations.

## Contact

Sacred Destination, Jhamsikhel, Lalitpur, Kathmandu Valley, Nepal. Email: hello@sacreddestination.com.`,
    },
    {
      slug: "terms-of-service",
      title: "Terms of Service",
      status: "published",
      content: `## Booking requests, not instant bookings

Submitting a trip online creates a booking request. It does not confirm your trip and no payment is collected through this website. Our travel team reviews every request, prepares a quotation and confirms your booking manually in writing.

## Estimates and quotations

Prices shown on the website and in the trip planner are estimates. They depend on dates, traveller ages, room selection, availability and the applicable exchange rate. A quotation states the currency, total and validity period. Your booking is confirmed only after our team accepts your response and issues a written confirmation.

## Traveller responsibilities

You are responsible for providing accurate traveller details, holding valid passports and visas, obtaining travel insurance and meeting any health or fitness requirements for your journey. Please tell us about medical needs or accessibility requirements before we confirm arrangements.

## Changes and cancellations

Any change or cancellation is handled according to the terms in your confirmed quotation and the policies of our local suppliers. We will always explain applicable charges before you commit.

## Passports, visas and insurance

We share general guidance in good faith, but entry requirements can change. Always confirm them with the relevant embassy or official authority. Comprehensive travel insurance is required for all Sacred Destination journeys.

## Contact

Questions about these terms can be sent to hello@sacreddestination.com.`,
    },
  ]);

  /* 10. Saved items, support and enquiries */
  const anika = credentials.find((c) => c.role === "customer")!;
  const rohan = credentials[credentials.length - 1];
  void anika;
  void rohan;
  await db.insert(savedDestinations).values([
    { userId: anikaId, destinationId: destinationIdByKey.get("iceland")! },
    { userId: anikaId, destinationId: destinationIdByKey.get("kyoto")! },
  ]);
  await db.insert(savedPackages).values([
    { userId: anikaId, packageId: packageIdBySlug.get("iceland-ring-road-expedition")! },
  ]);

  const ticketRows = await db
    .insert(supportTickets)
    .values({
      ticketNumber: "SUP-2601-A1B2",
      userId: anikaId,
      subject: "Can we add an extra night in Oia?",
      category: "booking",
      priority: "normal",
      status: "in_progress",
      assignedTo: staffId,
    })
    .returning();
  await db.insert(supportMessages).values([
    { ticketId: ticketRows[0].id, senderId: anikaId, body: "Hello! We are thinking about extending our Santorini stay by one night at the end. Is that possible before we confirm?", isInternal: false },
    { ticketId: ticketRows[0].id, senderId: staffId, body: "Hello Anika — yes, we can hold the same room for an extra night. I will include the revised total in your quotation so you can see it clearly.", isInternal: false },
    { ticketId: ticketRows[0].id, senderId: staffId, body: "Check hotel availability for 20 May before sending revised quote.", isInternal: true },
  ]);

  const enquiryRows = await db
    .insert(enquiries)
    .values({
      name: "Helena Fischer",
      email: "helena.fischer@example.com",
      phone: "+49 151 555 0192",
      subject: "Family trip to Iceland next summer",
      message: "We are two adults and two children (9 and 12) hoping to see Iceland in July 2027. Is the Ring Road trip suitable for our family, and could we add a glacier walk?",
      destinationId: destinationIdByKey.get("iceland")!,
      status: "new",
    })
    .returning();
  await db.insert(enquiryNotes).values({
    enquiryId: enquiryRows[0].id,
    authorId: staffId,
    body: "Family of four. Check whether the July departure can be arranged privately and confirm minimum age for the glacier walk.",
  });

  /* 11. Bookings through the real service layer */
  const departureRows = await db.select().from(packageDepartures);
  const departuresFor = (slug: string) =>
    departureRows.filter((d) => d.packageId === packageIdBySlug.get(slug)).sort((a, b) => a.departureDate.localeCompare(b.departureDate));

  const book = async (
    input: Partial<BookingRequestInput> & Pick<BookingRequestInput, "packageId" | "destinationId" | "currency" | "departureDate" | "returnDate" | "leadName" | "leadEmail" | "leadPhone" | "country">,
    opts: { customerUserId?: string | null; source?: "online" | "manual"; actor?: AuthUser } = {},
  ) => {
    const full: BookingRequestInput = {
      adults: 1,
      children: 0,
      infants: 0,
      dateFlexible: false,
      selectedOptionIds: [],
      specialRequests: "",
      emergencyContactName: "",
      emergencyContactPhone: "",
      departureId: null,
      ...input,
    };
    return createBookingRequest(full, {
      source: opts.source ?? "online",
      actor: opts.source === "manual" ? (opts.actor ?? actor) : null,
      customerUserId: opts.customerUserId ?? null,
      initialStatus: "pending_review",
    });
  };

  const actor: AuthUser = {
    id: superAdmin.id,
    email: superAdmin.email,
    fullName: superAdmin.fullName,
    phone: null,
    country: "Nepal",
    avatarUrl: null,
    status: "active",
    emailVerifiedAt: new Date(),
    roles: ["super_admin"],
    permissions: PERMISSION_DEFINITIONS.map((p) => p.key),
    primaryRole: "super_admin",
  };
  const customerActor = (customerId: string, email: string): AuthUser => ({
    ...actor,
    id: customerId,
    email,
    fullName: "Customer",
    roles: ["customer"],
    permissions: [],
    primaryRole: "customer",
  });
  void staffId;

  // 1) Anika — pending review, Santorini, two travellers.
  const b1 = await book(
    {
      packageId: packageIdBySlug.get("santorini-caldera-days")!,
      destinationId: destinationIdByKey.get("santorini")!,
      currency: "USD",
      departureDate: "2027-06-12",
      returnDate: "2027-06-17",
      adults: 2,
      leadName: "Anika Sharma",
      leadEmail: "anika@example.com",
      leadPhone: "+91 98200 44120",
      country: "India",
      specialRequests: "Celebrating our fifth anniversary. A quiet terrace table for one dinner would be lovely.",
    },
    { customerUserId: anikaId },
  );
  await addBookingNote({ bookingId: b1.id, body: "Anniversary trip. Check whether the hotel can arrange a private terrace dinner on the second night.", actor });

  // 2) Rohan — under review, Annapurna, with paid options.
  const annapurnaOptions = await db.select().from(packageOptions).where(eq(packageOptions.packageId, packageIdBySlug.get("annapurna-sunrise-trek")!));
  const optionId = (name: string) => annapurnaOptions.find((o) => o.name === name)!.id;
  const b2 = await book(
    {
      packageId: packageIdBySlug.get("annapurna-sunrise-trek")!,
      destinationId: destinationIdByKey.get("nepal")!,
      currency: "USD",
      departureDate: "2027-04-08",
      returnDate: "2027-04-17",
      dateFlexible: false,
      adults: 1,
      leadName: "Rohan Mehta",
      leadEmail: "rohan@example.com",
      leadPhone: "+65 8123 4410",
      country: "Singapore",
      specialRequests: "First time trekking at altitude. Interested in a slower pace if the group allows.",
      selectedOptionIds: [optionId("Private room"), optionId("Private English-speaking guide"), optionId("Sunrise photography walk")],
    },
    { customerUserId: rohanId },
  );
  await updateBookingStatus({ bookingId: b2.id, toStatus: "under_review", note: "Checking tea-house availability for the April departure.", actor });

  // 3) Anika — quotation sent, awaiting her response, Bali couple trip.
  const bali = await book(
    {
      packageId: packageIdBySlug.get("bali-slow-living-escape")!,
      destinationId: destinationIdByKey.get("bali")!,
      currency: "USD",
      departureDate: "2027-06-18",
      returnDate: "2027-06-24",
      adults: 2,
      leadName: "Anika Sharma",
      leadEmail: "anika@example.com",
      leadPhone: "+91 98200 44120",
      country: "India",
      specialRequests: "Vegetarian meals for both travellers. Please avoid early starts on the first two days.",
    },
    { customerUserId: anikaId },
  );
  await updateBookingStatus({ bookingId: bali.id, toStatus: "under_review", actor });
  const clientQuote = await createAndSendQuotation({
    bookingId: bali.id,
    notes: "Includes a private coastal transfer and a vegetarian-friendly cooking morning. Valid for 14 days.",
    validUntil: "2027-01-15",
    actor,
  });
  await respondToQuotation({ quotationId: clientQuote.quotation.id, response: "changes", message: "Could we upgrade to the premium stay and keep the same dates?", actor: customerActor(anikaId, "anika@example.com") });

  // 4) Anika — completed Kyoto trip (eligible for a review) + approved featured review.
  const kyoto = await book(
    {
      packageId: packageIdBySlug.get("kyoto-temples-tea-houses")!,
      destinationId: destinationIdByKey.get("kyoto")!,
      currency: "USD",
      departureDate: "2027-07-02",
      returnDate: "2027-07-08",
      adults: 1,
      leadName: "Anika Sharma",
      leadEmail: "anika@example.com",
      leadPhone: "+91 98200 44120",
      country: "India",
      specialRequests: "Quiet mornings and a tea ceremony were the priorities for this trip.",
    },
    { customerUserId: anikaId },
  );
  await updateBookingStatus({ bookingId: kyoto.id, toStatus: "under_review", actor });
  const kyotoQuote = await createAndSendQuotation({ bookingId: kyoto.id, notes: "Final quotation including tea ceremony and rail transfers.", validUntil: "2027-06-20", actor });
  await respondToQuotation({ quotationId: kyotoQuote.quotation.id, response: "accept", actor: customerActor(anikaId, "anika@example.com") });
  await updateBookingStatus({ bookingId: kyoto.id, toStatus: "confirmed", note: "Deposit arrangements completed offline. Trip confirmed.", actor });
  await updateBookingStatus({ bookingId: kyoto.id, toStatus: "in_preparation", note: "Rail tickets and tea ceremony reservation issued.", actor });
  await updateBookingStatus({ bookingId: kyoto.id, toStatus: "completed", note: "Welcome home, Anika. Thank you for travelling with us.", actor });
  await db
    .update(bookings)
    .set({
      departureDate: "2026-11-02",
      returnDate: "2026-11-08",
      snapshot: { ...kyoto.snapshot, departureDate: "2026-11-02", returnDate: "2026-11-08" },
    })
    .where(eq(bookings.id, kyoto.id));

  // 5) Rohan — completed Iceland trip (review pending moderation).
  const iceland = await book(
    {
      packageId: packageIdBySlug.get("iceland-ring-road-expedition")!,
      destinationId: destinationIdByKey.get("iceland")!,
      currency: "USD",
      departureDate: "2027-08-06",
      returnDate: "2027-08-13",
      adults: 2,
      leadName: "Rohan Mehta",
      leadEmail: "rohan@example.com",
      leadPhone: "+65 8123 4410",
      country: "Singapore",
      specialRequests: "Hoping to see the northern lights. Happy to adjust dinner timings.",
    },
    { customerUserId: rohanId },
  );
  await updateBookingStatus({ bookingId: iceland.id, toStatus: "under_review", actor });
  await updateBookingStatus({ bookingId: iceland.id, toStatus: "confirmed", note: "Booking confirmed after phone consultation.", actor });
  await updateBookingStatus({ bookingId: iceland.id, toStatus: "in_preparation", note: "Aurora forecast briefing scheduled before departure.", actor });
  await updateBookingStatus({ bookingId: iceland.id, toStatus: "completed", note: "Trip completed. Feedback request sent.", actor });
  await db
    .update(bookings)
    .set({
      departureDate: "2026-09-06",
      returnDate: "2026-09-13",
      snapshot: { ...iceland.snapshot, departureDate: "2026-09-06", returnDate: "2026-09-13" },
    })
    .where(eq(bookings.id, iceland.id));

  // 6) Manual walk-in booking, no customer account.
  const nepalCustomId = destinationIdByKey.get("nepal")!;
  const manual = await book(
    {
      packageId: packageIdBySlug.get("everest-base-camp-classic")!,
      destinationId: nepalCustomId,
      currency: "NPR",
      departureDate: "2027-03-10",
      returnDate: "2027-03-23",
      adults: 1,
      leadName: "Dawa Sherpa",
      leadEmail: "dawa.sherpa@example.com",
      leadPhone: "+977 984 100 2211",
      country: "Nepal",
      specialRequests: "Office walk-in booking. Wants to discuss porter arrangements and travel insurance.",
    },
    { source: "manual", actor, customerUserId: null },
  );
  await addBookingNote({ bookingId: manual.id, body: "Walk-in customer. Payment and final documents to be handled in the office.", actor });

  // 7) A custom-trip enquiry for Rohan (no package selected).
  const custom = await book(
    {
      packageId: null,
      destinationId: destinationIdByKey.get("morocco")!,
      currency: "USD",
      dateFlexible: true,
      departureDate: "",
      returnDate: "",
      adults: 2,
      leadName: "Rohan Mehta",
      leadEmail: "rohan@example.com",
      leadPhone: "+65 8123 4410",
      country: "Singapore",
      specialRequests: "We would like ten days in Morocco in October, mixing cities, Atlas villages and two nights in the desert.",
    },
    { customerUserId: rohanId },
  );
  await updateBookingStatus({ bookingId: custom.id, toStatus: "under_review", actor });

  // 12. Reviews for completed bookings
  await db.insert(reviews).values([
    {
      userId: anikaId,
      bookingId: kyoto.id,
      packageId: packageIdBySlug.get("kyoto-temples-tea-houses")!,
      destinationId: destinationIdByKey.get("kyoto")!,
      rating: 5,
      title: "Quiet, thoughtful and beautifully paced",
      body: "The early temple mornings were the heart of the trip. Our host noticed what we were interested in and shaped the free afternoons around it. I came home rested and full of ideas.",
      status: "approved",
      featured: true,
      moderatedBy: adminId,
      moderatedAt: new Date(),
    },
    {
      userId: rohanId,
      bookingId: iceland.id,
      packageId: packageIdBySlug.get("iceland-ring-road-expedition")!,
      destinationId: destinationIdByKey.get("iceland")!,
      rating: 5,
      title: "The sky cleared on our last night",
      body: "Our guide watched the forecast all day and drove us inland after dinner. We stood by a quiet lake for an hour watching the aurora. The whole trip felt unhurried and very well looked after.",
      status: "pending",
      featured: false,
    },
  ]);

  // Keep direct relations tidy.
  void mediaUrlByKey;
  void anika;
  void rohan;

  await writeAuditLog({
    actor: actor,
    action: "system.seeded",
    entityType: "system",
    description: "Development seed data created (destinations, packages, users, bookings, content).",
    metadata: { accounts: ACCOUNTS.length, destinations: DESTINATIONS.length, packages: PACKAGES.length },
  });

  console.log("Seed complete.");
  console.log(`- ${DESTINATIONS.length} destinations, ${PACKAGES.length} packages, ${posts.length} blog posts`);
  console.log(`- ${ACCOUNTS.length} accounts created. Local credentials saved to .data/seed-credentials.json`);
  console.log("- Seeded bookings are listed under admin Bookings, with demo timelines built through real workflow steps.");
}

main().catch((error) => {
  console.error("Seed failed:", error);
  process.exit(1);
});
