const routes = [
  {
    id: "blr-goa",
    from: "Bengaluru",
    to: "Goa",
    fromCode: "BLR",
    toCode: "GOI",
    distance: 586,
    duration: "11h 20m",
    depart: "20:00",
    arrive: "07:20",
    baseFare: 849,
    boarding: ["Indiranagar Metro · 19:20", "Majestic Bus Station · 19:40", "Yeshwanthpur · 20:00"],
    dropping: ["Mapusa · 06:55", "Panaji · 07:20", "Margao · 08:15"]
  },
  {
    id: "blr-hyd",
    from: "Bengaluru",
    to: "Hyderabad",
    fromCode: "BLR",
    toCode: "HYD",
    distance: 570,
    duration: "10h 15m",
    depart: "21:15",
    arrive: "07:30",
    baseFare: 799,
    boarding: ["Electronic City · 20:30", "Majestic Bus Station · 20:55", "Hebbal · 21:15"],
    dropping: ["Shamshabad · 06:50", "MGBS · 07:20", "Kukatpally · 07:45"]
  },
  {
    id: "maa-blr",
    from: "Chennai",
    to: "Bengaluru",
    fromCode: "MAA",
    toCode: "BLR",
    distance: 350,
    duration: "7h 10m",
    depart: "22:00",
    arrive: "05:10",
    baseFare: 699,
    boarding: ["Koyambedu · 21:10", "Porur · 21:35", "Poonamallee · 22:00"],
    dropping: ["Silk Board · 04:40", "Majestic · 05:10", "Yeshwanthpur · 05:35"]
  },
  {
    id: "mum-pune",
    from: "Mumbai",
    to: "Pune",
    fromCode: "BOM",
    toCode: "PNQ",
    distance: 149,
    duration: "3h 45m",
    depart: "18:30",
    arrive: "22:15",
    baseFare: 449,
    boarding: ["Borivali · 17:15", "Dadar · 17:50", "Sion · 18:10"],
    dropping: ["Wakad · 21:45", "Shivajinagar · 22:05", "Swargate · 22:15"]
  },
  {
    id: "del-jaipur",
    from: "Delhi",
    to: "Jaipur",
    fromCode: "DEL",
    toCode: "JAI",
    distance: 281,
    duration: "5h 30m",
    depart: "22:30",
    arrive: "04:00",
    baseFare: 599,
    boarding: ["Kashmere Gate · 21:30", "Dhaula Kuan · 22:00", "Gurugram · 22:30"],
    dropping: ["Ajmer Road · 03:30", "Sindhi Camp · 04:00", "Tonk Road · 04:25"]
  }
];

const coaches = [
  {
    id: "moonliner",
    name: "Moonliner",
    type: "Panorama sleeper",
    layout: "2+1 berth",
    capacity: 30,
    decks: 2,
    multiplier: 1.15,
    accent: "#74dcca",
    paint: "#197c79",
    tagline: "Wide windows. Quiet miles.",
    features: ["Privacy curtains", "USB-C", "Live coach tracking", "Blanket service"]
  },
  {
    id: "solstice",
    name: "Solstice",
    type: "Executive seater",
    layout: "2+2 seat",
    capacity: 40,
    decks: 1,
    multiplier: 0.92,
    accent: "#f4bf80",
    paint: "#9a5939",
    tagline: "A softer way to get there.",
    features: ["Wide recline", "Leg rests", "Charging ports", "Onboard host"]
  },
  {
    id: "blue-hour",
    name: "Blue Hour",
    type: "Signature sleeper",
    layout: "2+1 berth",
    capacity: 30,
    decks: 2,
    multiplier: 1.34,
    accent: "#a9b8ff",
    paint: "#384d9a",
    tagline: "Your own little night sky.",
    features: ["Single berths", "Reading lamp", "Privacy curtain", "Fresh linen"]
  },
  {
    id: "rainforest",
    name: "Rainforest",
    type: "Comfort sleeper",
    layout: "2+1 berth",
    capacity: 30,
    decks: 2,
    multiplier: 1.06,
    accent: "#b4d78a",
    paint: "#536e42",
    tagline: "Slow down. Look out.",
    features: ["Panorama windows", "Water on board", "Charging ports", "Fresh linen"]
  },
  {
    id: "copperline",
    name: "Copperline",
    type: "Private suite",
    layout: "1+1 suite",
    capacity: 18,
    decks: 1,
    multiplier: 1.62,
    accent: "#f1a783",
    paint: "#a24c3a",
    tagline: "A little room for yourself.",
    features: ["Private suite door", "Reclining bed", "Welcome kit", "Attendant call"]
  }
];

module.exports = { routes, coaches };

