✈️ Dream Trip Blender

One Trip. Two Tastes. Endless Possibilities.

Dream Trip Blender is an interactive travel-planning web application designed for two travellers with different preferences. Whether one person loves mountains and the other prefers beaches, the application combines their interests to recommend destinations that balance both travellers' expectations.

It generates personalized destination rankings, creates balanced day-by-day itineraries, displays interactive maps, and estimates travel expenses.

🌍 Project Overview

Planning a trip with someone who has completely different travel preferences can be challenging.

Dream Trip Blender solves this problem by allowing two travellers to enter their individual preferences and combining them into a shared travel experience.

The application evaluates destinations based on climate, budget, travel interests, and activity preferences to find destinations that offer the best balance for both travellers.

✨ Key Features

1. Two Traveller Profiles

Customize names for both travellers.

Set preferred temperature ranges.

Select humidity and cold tolerance.

Define individual travel budgets.

Choose budget flexibility.

Select preferred travel vibes and activity levels.

2. Intelligent Destination Scoring

Evaluates destinations using individual traveller preferences.

Considers climate compatibility, budget suitability, travel vibes, and personal interests.

Calculates individual satisfaction scores.

Generates a combined Harmony Score.

Ranks destinations according to overall compatibility and fairness.

3. Personalized Itinerary Generator

Automatically generates day-by-day travel plans.

Balances mountain activities, beach activities, and shared experiences.

Allows users to reorder activities.

Swap, remove, or rearrange itinerary activities.

Includes a fairness indicator to track the balance between both travellers.

4. Interactive Map

Displays itinerary locations on an interactive map.

Uses numbered markers to represent travel activities.

Differentiates activities based on traveller preferences.

Allows users to explore destinations and planned stops.

5. Travel Cost Estimation

Estimates total trip expenses.

Calculates per-person and per-day costs.

Includes accommodation, food, activities, transport, and flight estimates.

Displays budget comparisons for both travellers.

Supports INR, USD, and EUR display currencies.

6. Save and Share

Save planned trips in browser storage.

Generate shareable trip links.

Copy trip links to share with others.

Restart and create a new travel plan.

🛠️ Technology Stack

Technology

Purpose

HTML5

Application structure

CSS3

Styling, responsive layouts and animations

JavaScript

Application logic and interactivity

Three.js

3D background visuals

GSAP

Animations and scroll interactions

ScrollTrigger

Scroll-based animations

Lenis

Smooth scrolling

Leaflet.js

Interactive maps

OpenStreetMap

Map tiles

External resources: Google Fonts and CDN-hosted libraries.

📁 Project Structure

Dream-trip-blender/
│
├── index.html
│
├── css/
│   └── styles.css
│
├── js/
│   ├── utils.js
│   ├── data.js
│   ├── engine.js
│   ├── scene3d.js
│   ├── motion.js
│   └── ui.js
│
├── .gitignore
│
└── README.md

JavaScript Modules

utils.js: Common utility functions.

data.js: Destination information, climate data, activities, and estimated costs.

engine.js: Destination scoring, itinerary generation, fairness calculations, and cost estimation.

scene3d.js: 3D background visuals.

motion.js: Animations and scroll interactions.

ui.js: User interface interactions, map rendering, saving, and sharing.

🚀 Getting Started

Prerequisites

A modern web browser.

Visual Studio Code (recommended).

Internet connection for external libraries, fonts, and map tiles.

Installation

1. Clone the repository

git clone https://github.com/samarthgoel17/Dream-trip-blender.git

2. Navigate to the project directory

cd Dream-trip-blender

3. Open the project in VS Code

code .

4. Run the application

You can use the VS Code Live Server extension to launch index.html.

Alternatively, run:

python3 -m http.server 5500

5. Open in your browser

http://localhost:5500

📊 How Destination Scoring Works

The application calculates individual satisfaction scores using four factors:

Climate Compatibility – 30%

Budget Compatibility – 20%

Travel Vibe Compatibility – 20%

Personal Interest Affinity – 30%

The final Harmony Score combines both travellers' satisfaction scores while rewarding balanced experiences.

The formula used is:

Harmony Score =
0.5 × Mean Satisfaction
+ 0.35 × Minimum Satisfaction
+ 0.15 × (100 - Satisfaction Difference)

This approach prioritizes destinations where both travellers can enjoy their trip rather than favouring only one person's preferences.

⚠️ Important Notes

Destination information is maintained in a built-in JavaScript dataset.

Travel costs, flight prices, and satisfaction scores are estimates.

Saving trips currently uses browser local storage.

The current implementation is a frontend application and does not require a backend server or database.

Verify travel prices and destination information before making actual bookings.

🔮 Future Enhancements

Backend integration for persistent trip storage.

User authentication and personal travel profiles.

Real-time weather and flight information.

Integration with travel booking services.

Collaborative trip planning.

More destinations and personalized activity recommendations.

🎯 Project Objective

The objective of Dream Trip Blender is to make collaborative travel planning easier, more personalized, and fairer by combining different interests into one memorable travel experience.

Two travellers. Two different tastes. One dream trip. ✈️

👥 Contributors

Developed as a collaborative project.
