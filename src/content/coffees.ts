// Coffee origins shown on the public site.
// SAMPLE DATA: every score, altitude, variety, process, harvest window, grade and
// availability below is placeholder content. The client must confirm each lot.
// Static for now; Phase 3 moves this into Prisma (Coffee / Lot models).

import type { Locale } from "@/src/i18n/config";

export type Localized = Record<Locale, string>;

export type ColorToken = "leaf" | "roast" | "roast-deep" | "cherry" | "honey" | "ink-soft";

export interface Photo {
  src: string;
  width: number;
  height: number;
  /** What the photo actually shows; never claim a place it was not taken. */
  alt: Localized;
  author: string;
  license: string;
  source: string;
}

export type Species = "Arabica" | "Robusta" | "Liberica";

export interface Coffee {
  slug: string;
  name: string;
  species: Species;
  region: Localized;
  island: string;
  altitude: string;
  process: Localized;
  variety: string;
  scaScore: number;
  grade: "Grade 1" | "Grade 2" | "Grade 3";
  harvest: Localized;
  notes: Localized[];
  summary: Localized;
  story: Localized;
  /** Two colour tokens for the drawn artwork, shown when there is no photo. */
  palette: [ColorToken, ColorToken];
  photo?: Photo;
  available: boolean;
}

export const coffees: Coffee[] = [
  {
    slug: "gayo-arabica",
    name: "Gayo Arabica",
    species: "Arabica",
    region: { en: "Central Aceh, Sumatra", id: "Aceh Tengah, Sumatra" },
    island: "Sumatra",
    altitude: "1,200–1,600 m",
    process: { en: "Wet-hulled (Giling Basah)", id: "Giling basah" },
    variety: "Ateng, Tim Tim, Bourbon",
    scaScore: 85.5,
    grade: "Grade 1",
    harvest: { en: "October – March", id: "Oktober – Maret" },
    notes: [
      { en: "Herbal", id: "Herbal" },
      { en: "Cedar", id: "Kayu cedar" },
      { en: "Dark cocoa", id: "Kakao pekat" },
    ],
    summary: {
      en: "Heavy body and quiet acidity from the highlands around Lake Laut Tawar.",
      id: "Body tebal dan keasaman lembut dari dataran tinggi sekitar Danau Laut Tawar.",
    },
    story: {
      en: "Gayo coffee is grown by smallholder cooperatives on shaded slopes above Lake Laut Tawar. The wet-hulling process, unique to Sumatra, gives the cup its deep body and earthy, herbal character.",
      id: "Kopi Gayo ditanam oleh koperasi petani kecil di lereng teduh di atas Danau Laut Tawar. Proses giling basah yang khas Sumatra memberi body yang dalam serta karakter herbal dan earthy.",
    },
    palette: ["leaf", "roast-deep"],
    photo: {
      src: "/images/origins/gayo-trees.jpg",
      width: 1920,
      height: 1280,
      alt: { en: "Pruned coffee trees on a farm in Takengon, Aceh", id: "Pohon kopi yang dipangkas di kebun Takengon, Aceh" },
      author: "USAID Indonesia",
      license: "Public domain",
      source: "https://commons.wikimedia.org/wiki/File:Pruned_and_well_maintained_coffee_trees_in_Takengon_Aceh_(5281249301).jpg",
    },
    available: true,
  },
  {
    slug: "toraja-kalosi",
    name: "Toraja Kalosi",
    species: "Arabica",
    region: { en: "Tana Toraja, South Sulawesi", id: "Tana Toraja, Sulawesi Selatan" },
    island: "Sulawesi",
    altitude: "1,400–1,800 m",
    process: { en: "Fully washed", id: "Full wash" },
    variety: "Typica, S795",
    scaScore: 84.75,
    grade: "Grade 1",
    harvest: { en: "May – September", id: "Mei – September" },
    notes: [
      { en: "Dark chocolate", id: "Cokelat hitam" },
      { en: "Cinnamon", id: "Kayu manis" },
      { en: "Long sweet finish", id: "Aftertaste manis panjang" },
    ],
    summary: {
      en: "Spiced, chocolate-heavy cup from the misty ridges of Toraja.",
      id: "Cita rasa rempah dan cokelat pekat dari punggung bukit Toraja yang berkabut.",
    },
    story: {
      en: "Grown at some of the highest elevations in Indonesia, Toraja Kalosi has been traded since the Dutch colonial era. Cool nights slow cherry ripening, building sugars that show up as a long, sweet, spiced finish.",
      id: "Ditanam di salah satu dataran tertinggi di Indonesia, Toraja Kalosi sudah diperdagangkan sejak era kolonial Belanda. Malam yang dingin memperlambat pematangan ceri sehingga gula berkembang dan menghasilkan aftertaste manis berempah yang panjang.",
    },
    palette: ["roast", "cherry"],
    photo: {
      src: "/images/origins/toraja-kalosi.jpg",
      width: 1264,
      height: 848,
      alt: {
        en: "Misty terraced coffee ridges in Tana Toraja, South Sulawesi",
        id: "Punggung bukit kopi berkabut di Tana Toraja, Sulawesi Selatan",
      },
      author: "Nusantara Coffee Export",
      license: "Generated editorial visual",
      source: "/images/origins/toraja-kalosi.jpg",
    },
    available: true,
  },
  {
    slug: "java-preanger",
    name: "Java Preanger",
    species: "Arabica",
    region: { en: "Mount Puntang, West Java", id: "Gunung Puntang, Jawa Barat" },
    island: "Java",
    altitude: "1,200–1,500 m",
    process: { en: "Honey", id: "Honey" },
    variety: "Sigarar Utang, Lini S",
    scaScore: 84,
    grade: "Grade 1",
    harvest: { en: "May – August", id: "Mei – Agustus" },
    notes: [
      { en: "Jasmine", id: "Melati" },
      { en: "Citrus", id: "Jeruk" },
      { en: "Brown sugar", id: "Gula aren" },
    ],
    summary: {
      en: "The historic origin of 'a cup of Java', now with a bright, floral profile.",
      id: "Asal-usul historis 'secangkir Java', kini dengan profil floral yang cerah.",
    },
    story: {
      en: "The Preanger highlands were where coffee first took root in Indonesia in the 1690s. Today farmers on Mount Puntang use honey processing to bring out jasmine aromatics and a clean, sweet citrus acidity.",
      id: "Dataran tinggi Priangan adalah tempat kopi pertama kali tumbuh di Indonesia pada 1690-an. Kini petani di Gunung Puntang memakai proses honey untuk menonjolkan aroma melati dan keasaman jeruk yang bersih dan manis.",
    },
    palette: ["honey", "roast"],
    photo: {
      src: "/images/origins/java-puntang.jpg",
      width: 1920,
      height: 1280,
      alt: { en: "Forested slopes of Mount Puntang, West Java", id: "Lereng hutan Gunung Puntang, Jawa Barat" },
      author: "YogiYY",
      license: "CC BY-SA 4.0",
      source: "https://commons.wikimedia.org/wiki/File:Gunung_Puntang,_Banjaran.jpg",
    },
    available: true,
  },
  {
    slug: "bali-kintamani",
    name: "Bali Kintamani",
    species: "Arabica",
    region: { en: "Kintamani, Bali", id: "Kintamani, Bali" },
    island: "Bali",
    altitude: "900–1,200 m",
    process: { en: "Natural", id: "Natural" },
    variety: "Kopyol, S795",
    scaScore: 84.25,
    grade: "Grade 1",
    harvest: { en: "May – October", id: "Mei – Oktober" },
    notes: [
      { en: "Mandarin orange", id: "Jeruk keprok" },
      { en: "Lemon", id: "Lemon" },
      { en: "Bright acidity", id: "Keasaman cerah" },
    ],
    summary: {
      en: "Citrus-bright natural from volcanic soil beside Mount Batur.",
      id: "Proses natural bernuansa jeruk dari tanah vulkanik di kaki Gunung Batur.",
    },
    story: {
      en: "Kintamani coffee is intercropped with mandarin orange trees and farmed under the Subak Abian system, a Balinese cooperative tradition that bans chemical pesticides. It holds Indonesia's first Geographical Indication for coffee.",
      id: "Kopi Kintamani ditanam tumpang sari dengan pohon jeruk dan dikelola melalui sistem Subak Abian, tradisi koperasi Bali yang melarang pestisida kimia. Kopi ini memegang Indikasi Geografis kopi pertama di Indonesia.",
    },
    palette: ["honey", "cherry"],
    photo: {
      src: "/images/origins/bali-batur.jpg",
      width: 1920,
      height: 1115,
      alt: { en: "Mount Batur and Lake Batur seen from Kintamani, Bali", id: "Gunung dan Danau Batur dilihat dari Kintamani, Bali" },
      author: "Denny Octora",
      license: "CC BY-SA 4.0",
      source: "https://commons.wikimedia.org/wiki/File:Gunung_Batur_Kintamani_Bali.jpg",
    },
    available: false,
  },
  {
    slug: "flores-bajawa",
    name: "Flores Bajawa",
    species: "Arabica",
    region: { en: "Ngada, Flores", id: "Ngada, Flores" },
    island: "Flores",
    altitude: "1,200–1,550 m",
    process: { en: "Fully washed", id: "Full wash" },
    variety: "Typica, Catimor",
    scaScore: 83.75,
    grade: "Grade 1",
    harvest: { en: "April – August", id: "April – Agustus" },
    notes: [
      { en: "Caramel", id: "Karamel" },
      { en: "Roasted nuts", id: "Kacang panggang" },
      { en: "Sweet tobacco", id: "Tembakau manis" },
    ],
    summary: {
      en: "Rounded, caramel-sweet coffee from the slopes of Mount Inerie.",
      id: "Kopi manis karamel yang bulat dari lereng Gunung Inerie.",
    },
    story: {
      en: "Bajawa farmers grow coffee in volcanic ash soils under a canopy of native shade trees. Farmer groups run shared washing stations, which keeps quality consistent across many small plots.",
      id: "Petani Bajawa menanam kopi di tanah abu vulkanik di bawah naungan pohon lokal. Kelompok tani mengelola unit pencucian bersama sehingga mutu tetap seragam meski berasal dari banyak kebun kecil.",
    },
    palette: ["ink-soft", "honey"],
    photo: {
      src: "/images/origins/flores-bena.jpg",
      width: 1920,
      height: 1280,
      alt: { en: "Bena traditional village on a forested ridge near Bajawa, Flores", id: "Kampung adat Bena di punggung bukit dekat Bajawa, Flores" },
      author: "Fakhri Anindita",
      license: "CC BY-SA 4.0",
      source: "https://commons.wikimedia.org/wiki/File:Kampung_bena.jpg",
    },
    available: true,
  },
  {
    slug: "lampung-robusta",
    name: "Lampung Robusta Fine",
    species: "Robusta",
    region: { en: "West Lampung, Sumatra", id: "Lampung Barat, Sumatra" },
    island: "Sumatra",
    altitude: "400–900 m",
    process: { en: "Red-cherry natural", id: "Natural petik merah" },
    variety: "BP 42, BP 358",
    scaScore: 82,
    grade: "Grade 1",
    harvest: { en: "April – July", id: "April – Juli" },
    notes: [
      { en: "Cocoa", id: "Kakao" },
      { en: "Malt", id: "Malt" },
      { en: "Thick crema", id: "Crema tebal" },
    ],
    summary: {
      en: "Fine Robusta, picked red-ripe only, built for espresso blends.",
      id: "Robusta fine yang hanya dipetik merah, cocok untuk campuran espresso.",
    },
    story: {
      en: "Lampung produces most of Indonesia's Robusta. Our Fine lots come from farmers paid a premium to pick only fully ripe cherries, which removes the harsh bitterness common in commercial Robusta.",
      id: "Lampung menghasilkan sebagian besar Robusta Indonesia. Lot Fine kami berasal dari petani yang dibayar premium untuk memetik ceri yang benar-benar matang, sehingga rasa pahit kasar khas Robusta komersial hilang.",
    },
    palette: ["roast-deep", "roast"],
    photo: {
      src: "/images/origins/coffee-cherries.jpg",
      width: 1920,
      height: 1440,
      alt: { en: "Coffee cherries ripening on the branch", id: "Ceri kopi yang mulai matang di dahan" },
      author: "Weirasi",
      license: "CC BY-SA 4.0",
      source: "https://commons.wikimedia.org/wiki/File:Biji_Kopi.jpg",
    },
    available: true,
  },
];

export function getCoffee(slug: string): Coffee | undefined {
  return coffees.find((c) => c.slug === slug);
}

/** Every photo in use, for the credits list. */
export const photoCredits = coffees.flatMap((c) => (c.photo ? [{ coffee: c.name, ...c.photo }] : []));
