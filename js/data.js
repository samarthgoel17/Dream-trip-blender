(function (DTB) {
    'use strict';

    /* ===== 1. DATA =====
   Each destination: climate by month (avg temp °C, humidity %), cost tier, vibe tags,
   mountain/beach scores, coordinates, and activity pools: m = mountain picks (A),
   b = beach picks (B), x = blend picks (Both). Activity = [name, lat, lng]. */
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const VIBES = ['adventure', 'relaxation', 'nightlife', 'culture', 'food', 'wellness', 'offbeat', 'romantic'];
const TIER_DAILY = { 1: 3000, 2: 5500, 3: 9000, 4: 15000 };          // INR per person per day (estimate)
const SPLIT = { stay: .38, food: .24, activities: .20, transport: .18 };
const RATES = { INR: 1, USD: .0119, EUR: .0109 };                  // approximate, for display only
const DESTS = [
    {
        id: 'goa', name: 'Goa + Western Ghats', country: 'India', lat: 15.30, lng: 74.05, tier: 2, flight: 7000,
        temp: [32, 33, 34, 34, 33, 30, 29, 29, 30, 32, 33, 32], hum: [60, 62, 65, 70, 75, 88, 90, 90, 85, 75, 65, 60],
        tags: ['relaxation', 'nightlife', 'food', 'culture'], act: 3, mountain: 55, beach: 92,
        pitch: 'Dudhsagar jungle trails and Palolem bay sit about 90 minutes apart',
        m: [['Dudhsagar Falls jungle trek', 15.3144, 74.3143], ['Mollem ridge hike', 15.3800, 74.2300], ['Chorla Ghat sunrise drive', 15.6010, 74.1240]],
        b: [['Palolem beach morning', 15.0100, 74.0232], ['Butterfly Beach kayak', 14.9930, 73.9980], ['Vagator sunset session', 15.6000, 73.7400]],
        x: [['Cabo de Rama fort and cliff beach', 15.0883, 73.9206], ['Anjuna cliff cafes and flea market', 15.5737, 73.7430], ['Spice plantation lunch, Ponda', 15.4030, 74.0150]]
    },
    {
        id: 'andaman', name: 'Andaman Islands', country: 'India', lat: 11.80, lng: 92.88, tier: 3, flight: 14000,
        temp: [28, 29, 30, 31, 30, 29, 29, 29, 29, 29, 29, 28], hum: [75, 72, 72, 75, 82, 86, 86, 85, 84, 82, 80, 77],
        tags: ['relaxation', 'adventure', 'romantic', 'wellness', 'offbeat'], act: 3, mountain: 40, beach: 98,
        pitch: 'Glass-clear Havelock beaches with forested ridges to hike nearby',
        m: [['Mount Harriet forest trek', 11.7360, 92.7570], ['Chidiyatapu jungle trail', 11.4950, 92.7080], ['Baratang limestone cave walk', 12.1000, 92.7700]],
        b: [['Radhanagar Beach morning', 11.9880, 92.9500], ['Elephant Beach snorkel', 12.0000, 92.9650], ['Bharatpur Beach, Neil Island', 11.8290, 93.0430]],
        x: [['Ross Island ruins and deer', 11.6770, 92.7640], ['Cellular Jail and light show', 11.6745, 92.7480], ['Kalapathar sunrise walk', 11.9700, 92.9900]]
    },
    {
        id: 'kerala', name: 'Kerala: Munnar + Varkala', country: 'India', lat: 9.35, lng: 76.70, tier: 2, flight: 8000,
        temp: [28, 30, 31, 31, 30, 28, 27, 27, 28, 29, 29, 28], hum: [65, 65, 68, 72, 78, 88, 90, 88, 82, 80, 75, 68],
        tags: ['wellness', 'culture', 'food', 'relaxation', 'offbeat', 'romantic'], act: 2, mountain: 82, beach: 75,
        pitch: 'Tea-hill mornings in Munnar, cliff-top sunsets at Varkala',
        m: [['Munnar tea estate walk', 10.0889, 77.0595], ['Anamudi base trek', 10.1670, 77.0610], ['Top Station viewpoint', 10.1180, 77.2200]],
        b: [['Varkala cliff beach', 8.7379, 76.7163], ['Kovalam lighthouse beach', 8.3830, 76.9790], ['Marari beach, quiet morning', 9.6000, 76.2950]],
        x: [['Alleppey backwater houseboat', 9.4981, 76.3388], ['Ayurveda spa day, Kumarakom', 9.6177, 76.4300], ['Fort Kochi seafood and Kathakali', 9.9658, 76.2421]]
    },
    {
        id: 'bali', name: 'Bali: Ubud + Uluwatu', country: 'Indonesia', lat: -8.55, lng: 115.20, tier: 2, flight: 38000,
        temp: [28, 28, 29, 29, 29, 28, 28, 28, 29, 29, 29, 28], hum: [82, 82, 80, 78, 76, 74, 72, 72, 72, 74, 78, 82],
        tags: ['wellness', 'culture', 'food', 'adventure', 'nightlife', 'romantic'], act: 3, mountain: 70, beach: 88,
        pitch: 'Volcano sunrise treks and surf-bay sunsets in one island',
        m: [['Mount Batur sunrise trek', -8.2421, 115.3750], ['Sekumpul waterfalls hike', -8.1930, 115.1700], ['Tegalalang rice terrace walk', -8.4333, 115.2790]],
        b: [['Padang Padang beach', -8.8112, 115.1000], ['Kelingking cliff, Nusa Penida', -8.7500, 115.4720], ['Seminyak sunset beach club', -8.6900, 115.1580]],
        x: [['Uluwatu temple cliff sunset', -8.8291, 115.0849], ['Ubud market and rice-terrace cafe', -8.5069, 115.2625], ['Lovina dolphin sunrise', -8.1600, 115.0250]]
    },
    {
        id: 'phuket', name: 'Phuket + Khao Sok', country: 'Thailand', lat: 8.40, lng: 98.55, tier: 2, flight: 24000,
        temp: [32, 33, 34, 35, 33, 32, 32, 32, 31, 31, 31, 31], hum: [72, 70, 72, 72, 80, 82, 82, 82, 84, 84, 80, 74],
        tags: ['adventure', 'nightlife', 'food', 'offbeat'], act: 4, mountain: 55, beach: 88,
        pitch: 'Jungle karsts at Khao Sok, then island-hopping beaches',
        m: [['Khao Sok lake and karst cruise', 8.9300, 98.5200], ['Khao Sok jungle trek', 8.9150, 98.5300], ['Khao Phra Taew forest trail', 8.0300, 98.3500]],
        b: [['Kata beach morning', 7.8200, 98.2980], ['Maya Bay boat trip', 7.6780, 98.7650], ['Nai Harn sunset', 7.7790, 98.3050]],
        x: [['Railay cliff climb and beach', 8.0120, 98.8390], ['Big Buddha view and beach cafe', 7.8270, 98.3130], ['Old Phuket Town food walk', 7.8840, 98.3880]]
    },
    {
        id: 'amalfi', name: 'Amalfi Coast', country: 'Italy', lat: 40.63, lng: 14.52, tier: 4, flight: 70000,
        temp: [13, 13, 15, 18, 22, 26, 29, 29, 25, 21, 16, 13], hum: [72, 70, 68, 66, 64, 60, 56, 58, 64, 70, 74, 74],
        tags: ['romantic', 'food', 'culture', 'relaxation'], act: 3, mountain: 78, beach: 70,
        pitch: 'Path of the Gods above, pebble coves and lemon terraces below',
        m: [['Path of the Gods hike', 40.6270, 14.5400], ['Monte Faito viewpoint', 40.6800, 14.4700], ['Ravello gardens and ridge walk', 40.6491, 14.6113]],
        b: [['Positano beach morning', 40.6280, 14.4880], ['Fornillo beach swim', 40.6270, 14.4830], ['Marina di Praia cove', 40.6190, 14.5480]],
        x: [['Amalfi cathedral and lemon grove', 40.6340, 14.6030], ['Capri boat day', 40.5532, 14.2222], ['Furore fjord swim and cliff-top wine', 40.6190, 14.5500]]
    },
    {
        id: 'capetown', name: 'Cape Town', country: 'South Africa', lat: -34.00, lng: 18.45, tier: 3, flight: 75000,
        temp: [26, 26, 25, 22, 20, 18, 18, 18, 19, 22, 23, 25], hum: [65, 66, 68, 70, 74, 76, 76, 75, 72, 68, 66, 65],
        tags: ['adventure', 'food', 'culture', 'nightlife', 'wellness'], act: 4, mountain: 85, beach: 72,
        pitch: 'Table Mountain at dawn, penguin beaches by afternoon',
        m: [['Table Mountain hike', -33.9628, 18.4098], ['Lions Head sunrise', -33.9355, 18.3890], ['Chapmans Peak ridge walk', -34.0750, 18.3600]],
        b: [['Camps Bay beach', -33.9500, 18.3770], ['Boulders penguin beach', -34.1970, 18.4510], ['Muizenberg surf lesson', -34.1080, 18.4700]],
        x: [['Cape Point and Cape of Good Hope', -34.3568, 18.4975], ['Llandudno sunset picnic', -34.0100, 18.3400], ['V&A Waterfront evening', -33.9030, 18.4200]]
    },
    {
        id: 'hawaii', name: 'Hawaii Big Island', country: 'USA', lat: 19.65, lng: -155.40, tier: 4, flight: 130000,
        temp: [27, 27, 27, 28, 28, 29, 29, 30, 30, 29, 28, 27], hum: [70, 70, 68, 66, 64, 62, 62, 62, 64, 66, 70, 72],
        tags: ['adventure', 'wellness', 'offbeat', 'romantic'], act: 4, mountain: 78, beach: 85,
        pitch: 'Volcano trails and black-sand turtle beaches on one island',
        m: [['Mauna Kea summit stargazing', 19.8206, -155.4681], ['Kilauea Iki crater trail', 19.4140, -155.2430], ['Waipio Valley lookout hike', 20.1160, -155.5870]],
        b: [['Hapuna Beach', 19.9930, -155.8250], ['Punaluu black sand and turtles', 19.1350, -155.5050], ['Kealakekua Bay snorkel', 19.4800, -155.9200]],
        x: [['Kona coffee farm and Captain Cook', 19.4930, -155.9250], ['Kapoho tide pools', 19.5090, -154.8180], ['Hilo market and Rainbow Falls', 19.7190, -155.1000]]
    },
    {
        id: 'vietnam', name: 'Vietnam: Da Nang + Hoi An', country: 'Vietnam', lat: 16.00, lng: 108.25, tier: 1, flight: 32000,
        temp: [24, 25, 27, 30, 32, 33, 33, 33, 31, 29, 27, 25], hum: [84, 86, 84, 80, 76, 72, 72, 74, 80, 84, 86, 86],
        tags: ['food', 'culture', 'adventure', 'offbeat'], act: 4, mountain: 70, beach: 80,
        pitch: 'Hai Van Pass rides and Ba Na hills, then My Khe and An Bang beaches (Sa Pa as an add-on)',
        m: [['Hai Van Pass ride', 16.2020, 108.1230], ['Ba Na Hills and Golden Bridge', 15.9980, 107.9880], ['Son Tra jungle ride', 16.1200, 108.2700]],
        b: [['My Khe beach morning', 16.0500, 108.2470], ['An Bang beach lunch', 15.9140, 108.3600], ['Cham Islands snorkel', 15.9530, 108.5100]],
        x: [['Hoi An old town lantern night', 15.8801, 108.3380], ['Marble Mountains and Non Nuoc beach', 16.0040, 108.2630], ['Da Nang street-food and coffee walk', 16.0680, 108.2240]]
    },
    {
        id: 'srilanka', name: 'Sri Lanka: Ella + South Coast', country: 'Sri Lanka', lat: 6.60, lng: 80.80, tier: 1, flight: 22000,
        temp: [28, 29, 30, 31, 30, 29, 29, 29, 29, 29, 28, 28], hum: [78, 76, 76, 80, 84, 85, 84, 84, 84, 84, 84, 80],
        tags: ['culture', 'offbeat', 'adventure', 'wellness', 'food'], act: 3, mountain: 72, beach: 82,
        pitch: 'Tea-country hikes near Ella, a scenic train ride from Mirissa and Galle',
        m: [['Little Adams Peak and Ella Rock', 6.8760, 81.0580], ['Horton Plains Worlds End', 6.8020, 80.8010], ['Nuwara Eliya tea trail', 6.9497, 80.7891]],
        b: [['Mirissa whale-watch and beach', 5.9483, 80.4716], ['Unawatuna beach', 6.0100, 80.2490], ['Hikkaduwa snorkel', 6.1395, 80.1063]],
        x: [['Nine Arch Bridge and scenic train', 6.8767, 81.0603], ['Galle Fort sunset walk', 6.0267, 80.2170], ['Weligama stilt fishermen', 5.9740, 80.4290]]
    },
    {
        id: 'norway', name: 'Norway Fjords', country: 'Norway', lat: 60.65, lng: 6.60, tier: 4, flight: 80000,
        temp: [2, 3, 6, 11, 16, 19, 22, 21, 16, 10, 5, 2], hum: [80, 76, 70, 64, 62, 64, 68, 72, 76, 80, 82, 82],
        tags: ['adventure', 'offbeat', 'wellness', 'romantic'], act: 4, mountain: 92, beach: 35,
        pitch: 'Dramatic peaks plunging into fjords, with sheltered swim spots',
        m: [['Flam railway and Aurlandsdalen trail', 60.8660, 7.1600], ['Ulriken summit above Bergen', 60.3770, 5.3920], ['Stegastein viewpoint walk', 60.9060, 7.1850]],
        b: [['Kayak the Naeroyfjord', 60.8780, 6.8420], ['Ulvik fjord-side swim', 60.5710, 6.9150], ['Sotra island sandy cove', 60.3300, 5.0700]],
        x: [['Bryggen and fish market', 60.3972, 5.3243], ['Hardanger cider route', 60.3700, 6.1400], ['Gudvangen to Flam fjord cruise', 60.8600, 7.0000]]
    },
    {
        id: 'costarica', name: 'Costa Rica: Arenal + Pacific', country: 'Costa Rica', lat: 9.90, lng: -84.60, tier: 3, flight: 120000,
        temp: [28, 29, 30, 30, 29, 28, 28, 28, 28, 27, 27, 27], hum: [76, 74, 74, 78, 86, 88, 88, 90, 92, 92, 88, 82],
        tags: ['adventure', 'wellness', 'offbeat', 'food'], act: 4, mountain: 75, beach: 88,
        pitch: 'Volcano and cloud-forest days, Pacific surf beaches for the rest',
        m: [['Arenal volcano hike', 10.4630, -84.7030], ['Monteverde hanging bridges', 10.3000, -84.8250], ['Rio Celeste waterfall trek', 10.7060, -85.0950]],
        b: [['Manuel Antonio beach', 9.3920, -84.1370], ['Santa Teresa surf', 9.6470, -85.1690], ['Uvita whale-tail beach', 9.1620, -83.7440]],
        x: [['Tabacon hot springs at sunset', 10.4980, -84.7220], ['Nauyaca waterfalls swim', 9.2736, -83.8788], ['Tarcoles river and Pacific lunch', 9.7730, -84.6140]]
    }
];
const FILL = {
    A: ['Easy ridge walk and viewpoint picnic', 'Local trail with a village stop', 'Sunrise viewpoint drive', 'Forest or valley wander', 'Hilltop cafe and cloud-watching', 'Scenic switchback ride'],
    B: ['Slow beach morning and swim', 'Snorkel or paddle session', 'Sunset on the sand', 'Seafood lunch by the water', 'Coastal walk and tide pools', 'Beach-club afternoon'],
    X: ['Market wander and street food', 'Slow cafe morning', 'Local cooking class', 'Golden-hour coastal viewpoint', 'Spa and unwind hour', 'Free evening stroll and dinner']
};

    Object.assign(DTB, { MONTHS, VIBES, TIER_DAILY, SPLIT, RATES, DESTS, FILL });
})(window.DTB = window.DTB || {});
