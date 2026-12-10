/**
 * Tentify Koraput — Verified Store & Camping Data
 * Sourced directly from Tentify Koraput rate card & location notes.
 * Exposed via window.TENTIFY_DATA
 */
(function (global) {
  "use strict";

  const TENTIFY_DATA = {
    brand: "Tentify Koraput",
    storeLocation: "Kunduli Hatapada, Deomali Road - NH 26",
    contacts: ["6372770194", "6371770194", "7978290664", "9439554309"],
    comboOffer: {
      id: "combo-offer",
      name: "Combo Offer (With Food & Stay)",
      pricePerPerson: 1099,
      minPersons: 6,
      description: "Combo offer min 6 person with food & stay — ₹1,099/- per person."
    },
    camps: [
      {
        id: "deomali",
        name: "Deomali",
        location: "Deomali, Koraput",
        badge: "Camping Location",
        tagline: "Deomali camping location — click to preview scenery & select for booking.",
        image: "assets/camps/deomali.jpg",
        pricePerNight: 1000
      },
      {
        id: "talamali",
        name: "Talamali",
        location: "Talamali, Koraput",
        badge: "Camping Location",
        tagline: "Talamali camping location — click to preview scenery & select for booking.",
        image: "assets/camps/talamali.jpg",
        pricePerNight: 1000
      },
      {
        id: "koraput",
        name: "Koraput",
        location: "Koraput",
        badge: "Camping Location",
        tagline: "Koraput camping location — click to preview scenery & select for booking.",
        image: "assets/camps/koraput.jpg",
        pricePerNight: 1000
      }
    ],
    tentTiers: [
      {
        id: "tent-2",
        name: "2 Person Tent",
        price: 1000,
        capacity: 2
      },
      {
        id: "tent-3",
        name: "3 Person Tent",
        price: 1500,
        capacity: 3
      },
      {
        id: "tent-4",
        name: "4 Person Tent",
        price: 1800,
        capacity: 4
      },
      {
        id: "tent-5",
        name: "5 Person Tent",
        price: 2000,
        capacity: 5
      }
    ],
    addons: [
      {
        id: "barbeque",
        name: "Barbeque with Coal",
        price: 400,
        unit: "flat"
      },
      {
        id: "lights",
        name: "Lights",
        price: 100,
        unit: "flat"
      },
      {
        id: "music-box",
        name: "Music Box",
        price: 800,
        unit: "flat"
      },
      {
        id: "gas-utensils",
        name: "Gas Utensils",
        price: 1000,
        unit: "flat"
      },
      {
        id: "bonfire",
        name: "Bonfire",
        price: 200,
        unit: "flat"
      },
      {
        id: "chairs",
        name: "Chairs",
        price: 50,
        unit: "per piece",
        hasQuantity: true
      },
      {
        id: "water-20l",
        name: "Water 20L",
        price: 100,
        unit: "flat"
      }
    ]
  };

  global.TENTIFY_DATA = TENTIFY_DATA;
})(window);
