import type { CatalogWork } from "./types";

/**
 * Verified Project Gutenberg public-domain works. Every ID below was checked
 * against the live Gutenberg text header (Title/Author) on 2026-12-13.
 * Full text is fetched server-side from Gutenberg at request time; nothing
 * copyrighted is hosted here.
 *
 * No Indonesian/Malay public-domain text could be verified on Gutenberg, so
 * none is faked: Indonesian titles live in Discovery (metadata + official
 * links) and in personal imports.
 */
export const CATALOG: CatalogWork[] = [
  { slug: "pride-and-prejudice", gutenbergId: 1342, title: "Pride and Prejudice", author: "Jane Austen", year: 1813, language: "English", origin: "England", genres: ["Romance", "Classic", "Comedy"], blurb: "Elizabeth Bennet spars with the proud Mr Darcy in Austen's sharpest comedy of manners, money and misjudgment." },
  { slug: "frankenstein", gutenbergId: 84, title: "Frankenstein", author: "Mary Shelley", year: 1818, language: "English", origin: "England", genres: ["Horror", "Sci-Fi", "Gothic"], blurb: "Victor Frankenstein animates a creature and abandons it. The creature learns to speak — and to hate. The original science-fiction nightmare." },
  { slug: "alice-in-wonderland", gutenbergId: 11, title: "Alice's Adventures in Wonderland", author: "Lewis Carroll", year: 1865, language: "English", origin: "England", genres: ["Fantasy", "Children", "Classic"], blurb: "Alice falls down a rabbit hole into a world of mad tea parties, vanishing cats and logic turned inside out." },
  { slug: "adventures-of-sherlock-holmes", gutenbergId: 1661, title: "The Adventures of Sherlock Holmes", author: "Arthur Conan Doyle", year: 1892, language: "English", origin: "England", genres: ["Mystery", "Detective", "Short Stories"], blurb: "Twelve cases, from A Scandal in Bohemia to The Copper Beeches, that made 221B Baker Street the most famous address in fiction." },
  { slug: "moby-dick", gutenbergId: 2701, title: "Moby Dick", author: "Herman Melville", year: 1851, language: "English", origin: "United States", genres: ["Adventure", "Classic", "Sea"], blurb: "Call me Ishmael. Captain Ahab hunts the white whale that took his leg, and drags his whole crew into obsession." },
  { slug: "a-tale-of-two-cities", gutenbergId: 98, title: "A Tale of Two Cities", author: "Charles Dickens", year: 1859, language: "English", origin: "England", genres: ["Historical", "Classic", "Revolution"], blurb: "London and Paris, sacrifice and revenge, during the French Revolution. It was the best of times, it was the worst of times." },
  { slug: "dracula", gutenbergId: 345, title: "Dracula", author: "Bram Stoker", year: 1897, language: "English", origin: "Ireland", genres: ["Horror", "Gothic", "Vampires"], blurb: "Told through letters and diaries: Count Dracula leaves Transylvania for England, and Van Helsing's crew hunts him back." },
  { slug: "the-picture-of-dorian-gray", gutenbergId: 174, title: "The Picture of Dorian Gray", author: "Oscar Wilde", year: 1890, language: "English", origin: "Ireland", genres: ["Gothic", "Philosophical", "Classic"], blurb: "Dorian stays beautiful while his portrait rots with every sin. Wilde's only novel, and still dangerously quotable." },
  { slug: "wuthering-heights", gutenbergId: 768, title: "Wuthering Heights", author: "Emily Brontë", year: 1847, language: "English", origin: "England", genres: ["Gothic", "Romance", "Classic"], blurb: "Heathcliff and Catherine, love as a natural disaster on the Yorkshire moors. Nobody in this book behaves, ever." },
  { slug: "great-expectations", gutenbergId: 1400, title: "Great Expectations", author: "Charles Dickens", year: 1861, language: "English", origin: "England", genres: ["Classic", "Coming of Age"], blurb: "Pip, a blacksmith's boy, is lifted into London society by a mysterious benefactor. Ambition has a price." },
  { slug: "the-count-of-monte-cristo", gutenbergId: 1184, title: "The Count of Monte Cristo", author: "Alexandre Dumas", year: 1844, language: "English (translated)", origin: "France", genres: ["Adventure", "Revenge", "Classic"], blurb: "Betrayed and imprisoned for fourteen years, Edmond Dantès escapes, finds a fortune, and returns to ruin everyone who wronged him. The revenge novel all others copy." },
  { slug: "the-call-of-the-wild", gutenbergId: 215, title: "The Call of the Wild", author: "Jack London", year: 1903, language: "English", origin: "United States", genres: ["Adventure", "Animals", "Short Novel"], blurb: "Buck, a pampered California dog, is stolen into the Klondike gold rush and hears something ancient calling." },
  { slug: "adventures-of-huckleberry-finn", gutenbergId: 76, title: "Adventures of Huckleberry Finn", author: "Mark Twain", year: 1884, language: "English", origin: "United States", genres: ["Adventure", "Classic", "Satire"], blurb: "Huck and Jim raft down the Mississippi. Funny, savage, and still arguing with America." },
  { slug: "beowulf", gutenbergId: 16328, title: "Beowulf", author: "Unknown (translated)", year: 1000, language: "English (translated)", origin: "Scandinavia / England", genres: ["Epic", "Poetry", "Mythology"], blurb: "Grendel, Grendel's mother, and a dragon. The oldest epic in English, in a readable prose-and-verse translation." },
  { slug: "grimms-fairy-tales", gutenbergId: 2591, title: "Grimms' Fairy Tales", author: "Jacob & Wilhelm Grimm", year: 1812, language: "English (translated)", origin: "Germany", genres: ["Fairy Tales", "Folklore", "Short Stories"], blurb: "The darker originals behind the Disney versions: Hansel and Gretel, Snow White, Rapunzel and dozens more." },
  { slug: "the-wonderful-wizard-of-oz", gutenbergId: 55, title: "The Wonderful Wizard of Oz", author: "L. Frank Baum", year: 1900, language: "English", origin: "United States", genres: ["Fantasy", "Children", "Adventure"], blurb: "Dorothy, Toto, a scarecrow, a tin woodman and a cowardly lion walk the yellow brick road. The book is stranger than the film." },
  { slug: "the-time-machine", gutenbergId: 35, title: "The Time Machine", author: "H. G. Wells", year: 1895, language: "English", origin: "England", genres: ["Sci-Fi", "Dystopia", "Short Novel"], blurb: "A Victorian inventor travels to the year 802,701 and finds humanity split into the Eloi and the Morlocks." },
  { slug: "treasure-island", gutenbergId: 120, title: "Treasure Island", author: "Robert Louis Stevenson", year: 1883, language: "English", origin: "Scotland", genres: ["Adventure", "Pirates", "Classic"], blurb: "Jim Hawkins, Long John Silver, a map with an X on it. Every pirate cliché you know starts here." },
  { slug: "crime-and-punishment", gutenbergId: 2554, title: "Crime and Punishment", author: "Fyodor Dostoevsky", year: 1866, language: "English (translated)", origin: "Russia", genres: ["Psychological", "Classic", "Crime"], blurb: "Raskolnikov murders a pawnbroker to prove a theory about extraordinary men, then unravels. The blueprint for psychological fiction." },
  { slug: "the-yellow-wallpaper", gutenbergId: 1952, title: "The Yellow Wallpaper", author: "Charlotte Perkins Gilman", year: 1892, language: "English", origin: "United States", genres: ["Horror", "Short Story", "Feminist Classic"], blurb: "A woman confined to a room for her 'nerves' becomes obsessed with the wallpaper. Twenty pages that hit like a novel." },
  { slug: "little-women", gutenbergId: 514, title: "Little Women", author: "Louisa May Alcott", year: 1868, language: "English", origin: "United States", genres: ["Classic", "Family", "Coming of Age"], blurb: "Meg, Jo, Beth and Amy March grow up poor, ambitious and stubborn during the American Civil War." },
  { slug: "jane-eyre", gutenbergId: 1260, title: "Jane Eyre", author: "Charlotte Brontë", year: 1847, language: "English", origin: "England", genres: ["Gothic", "Romance", "Classic"], blurb: "An orphan governess, a brooding employer, and something locked in the attic at Thornfield Hall." },
];

export function getCatalogWork(slug: string): CatalogWork | undefined {
  return CATALOG.find((w) => w.slug === slug);
}

export function gutenbergCoverUrl(id: number): string {
  return `https://www.gutenberg.org/cache/epub/${id}/pg${id}.cover.medium.jpg`;
}

export function gutenbergPageUrl(id: number): string {
  return `https://www.gutenberg.org/ebooks/${id}`;
}
