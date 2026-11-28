
"use strict";

const API_KEY = "99d72efb32aabd6e114014233cf71807";

const $ = id => document.getElementById(id);

let currentData = null;
let forecastData = null;
let weatherChart = null;
let isFahrenheit = false;
let isLoading = false;

async function apiRequest(url) {
  const response = await fetch(url);
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || "Weather request failed.");
  return data;
}

function setStatus(message = "", error = false) {
  $("status").textContent = message;
  $("status").classList.toggle("error", error);
}

function temp(value) {
  const result = isFahrenheit ? value * 9 / 5 + 32 : value;
  return `${Math.round(result)}°${isFahrenheit ? "F" : "C"}`;
}

function localTime(timestamp, timezone = 0) {
  return new Date((timestamp + timezone) * 1000)
    .toLocaleTimeString("en-US", {
      timeZone: "UTC", hour: "numeric", minute: "2-digit"
    });
}

function localDate(timestamp, timezone = 0, weekday = "long") {
  return new Date((timestamp + timezone) * 1000)
    .toLocaleDateString("en-US", {
      timeZone: "UTC", weekday, month: "short", day: "numeric"
    });
}

function getIcon(condition, iconCode = "") {
  const type = String(condition).toLowerCase();
  const night = iconCode.endsWith("n");

  const sun = `<circle cx="32" cy="32" r="11" fill="#F3D99D"/>
  <g stroke="#D6B36A" stroke-width="3" stroke-linecap="round">
  <path d="M32 5v7M32 52v7M5 32h7M52 32h7M13 13l5 5M46 46l5 5M51 13l-5 5M18 46l-5 5"/></g>`;

  const moon = `<path d="M43 12a22 22 0 1 0 9 37A23 23 0 0 1 43 12Z" fill="#F3D99D"/>`;

  const cloud = `<path d="M17 46h30a11 11 0 0 0 0-22 16 16 0 0 0-30-3 12.5 12.5 0 0 0 0 25Z" fill="#E9E6DF" stroke="white" stroke-width="1.5"/>`;

  const rain = `<g stroke="#9BCFE0" stroke-width="3" stroke-linecap="round"><path d="m22 51-4 8M35 51l-4 8M48 51l-4 8"/></g>`;

  const snow = `<g stroke="#BDE9F5" stroke-width="2.5"><path d="M22 53v10m-4-8 8 6m0-6-8 6M43 53v10m-4-8 8 6m0-6-8 6"/></g>`;

  let content;

  if (type.includes("thunder")) {
    content = cloud + rain + `<path d="m35 46-9 16 13-3-3 12 13-20-12 3 4-8Z" fill="#F3D99D"/>`;
  } else if (type.includes("snow")) {
    content = cloud + snow;
  } else if (type.includes("rain") || type.includes("drizzle")) {
    content = cloud + rain;
  } else if (type.includes("cloud")) {
    content = (night ? moon : sun) + cloud;
  } else if (type.includes("mist") || type.includes("fog") || type.includes("haze")) {
    content = `<g stroke="#D9D5E8" stroke-width="4" stroke-linecap="round"><path d="M10 25h43M5 37h48M14 49h36"/></g>`;
  } else {
    content = night ? moon : sun;
  }

  return `<svg viewBox="0 0 64 72">${content}</svg>`;
}

function weatherIllustration(condition, iconCode = "") {
  const type = String(condition).toLowerCase();
  const night = iconCode.endsWith("n");

  const sky = night
    ? `<path d="M164 34a42 42 0 1 0 18 75 44 44 0 0 1-18-75Z" fill="#F3D99D"/>`
    : `<g class="sun-rays" stroke="#D6B36A" stroke-width="3" stroke-linecap="round"><path d="M150 5v12M150 127v12M83 72h-12M229 72h-12M103 25l-9-9M206 118l-9-9M197 25l9-9M94 118l9-9"/></g><circle cx="150" cy="72" r="34" fill="#F3D99D"/>`;

  const cloud = `<g class="float-cloud"><path d="M80 121h130a27 27 0 0 0 0-54 39 39 0 0 0-74-8 30 30 0 0 0-56 18 23 23 0 0 0 0 44Z" fill="#EDE8DD" stroke="#fff" stroke-width="2"/></g>`;

  let extra = "";

  if (type.includes("rain") || type.includes("drizzle") || type.includes("thunder")) {
    extra = `<g stroke="#9BD8ED" stroke-width="4" stroke-linecap="round">
    <path class="rain-drop" d="m103 139-5 12"/><path class="rain-drop" d="m139 143-5 12"/>
    <path class="rain-drop" d="m176 139-5 12"/><path class="rain-drop" d="m207 143-5 12"/></g>`;

    if (type.includes("thunder")) {
      extra += `<path d="m157 131-13 22 15-3-4 17 18-27-15 3 5-12Z" fill="#F3D99D"/>`;
    }
  } else if (type.includes("snow")) {
    extra = `<g fill="#D9F2FA"><circle class="snow-flake" cx="102" cy="151" r="3"/><circle class="snow-flake" cx="145" cy="158" r="3"/><circle class="snow-flake" cx="188" cy="150" r="3"/></g>`;
  }

  if (type.includes("clear")) return `<svg viewBox="0 0 300 180">${sky}</svg>`;

  if (type.includes("mist") || type.includes("fog") || type.includes("haze")) {
    return `<svg viewBox="0 0 300 180">${sky}<g stroke="#E4DDF0" stroke-width="5" stroke-linecap="round"><path d="M55 94h185M35 117h220M70 140h160"/></g></svg>`;
  }

  return `<svg viewBox="0 0 300 180">${sky}${cloud}${extra}</svg>`;
}

// DEW POINT CALCULATION
function calculateDewPoint(celsius, humidity) {
  const a = 17.27;
  const b = 237.7;
  const alpha = (a * celsius) / (b + celsius) + Math.log(humidity / 100);
  return (b * alpha) / (a - alpha);
}

// WIND DIRECTION
function getWindDirection(degrees) {
  const directions = ["N","NNE","NE","ENE","E","ESE","SE","SSE","S","SSW","SW","WSW","W","WNW","NW","NNW"];
  return directions[Math.round(degrees / 22.5) % 16];
}

// WEATHER FETCH
async function loadWeather(urlCurrent, urlForecast) {
  if (isLoading) return;

  isLoading = true;
  setStatus("Loading atmospheric intelligence...");

  try {
    const [current, forecast] = await Promise.all([
      apiRequest(urlCurrent),
      apiRequest(urlForecast)
    ]);

    currentData = current;
    forecastData = forecast;

    renderWeather();
    saveRecentCity(current.name);
    setStatus("");

    getAirQuality(current.coord.lat, current.coord.lon);

  } catch (error) {
    setStatus(error.message, true);
  } finally {
    isLoading = false;
  }
}

async function getWeather(city) {
  const q = encodeURIComponent(city);

  const currentURL =
    `https://api.openweathermap.org/data/2.5/weather?q=${q}&appid=${API_KEY}&units=metric`;

  const forecastURL =
    `https://api.openweathermap.org/data/2.5/forecast?q=${q}&appid=${API_KEY}&units=metric`;

  await loadWeather(currentURL, forecastURL);
}

async function getWeatherByCoordinates(lat, lon) {
  const currentURL =
    `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=metric`;

  const forecastURL =
    `https://api.openweathermap.org/data/2.5/forecast?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=metric`;

  await loadWeather(currentURL, forecastURL);
}

// CURRENT WEATHER DISPLAY
function renderWeather() {
  if (!currentData || !forecastData) return;

  const d = currentData;
  const w = d.weather[0];

  $("cityName").textContent = `${d.name}, ${d.sys.country}`;
  $("dateText").textContent = localDate(d.dt, d.timezone);
  $("localTime").textContent = `Local time: ${localTime(d.dt, d.timezone)}`;

  $("temperature").textContent = temp(d.main.temp);
  $("weatherIcon").innerHTML = getIcon(w.main, w.icon);
  $("weatherVisual").innerHTML = weatherIllustration(w.main, w.icon);

  $("condition").textContent = w.description.replace(/\b\w/g, x => x.toUpperCase());
  $("feelsLike").textContent = `Feels like ${temp(d.main.feels_like)}`;
  $("feelsStat").textContent = temp(d.main.feels_like);

  $("highLow").textContent =
    `H: ${temp(d.main.temp_max)} / L: ${temp(d.main.temp_min)}`;

  $("humidity").textContent = `${d.main.humidity}%`;
  $("wind").textContent = `${d.wind.speed} m/s`;
  $("pressure").textContent = `${d.main.pressure} hPa`;
  $("visibility").textContent = `${(d.visibility / 1000).toFixed(1)} km`;

  const dew = calculateDewPoint(d.main.temp, d.main.humidity);
  $("dewPoint").textContent = temp(dew);

  const degrees = d.wind.deg ?? 0;
  $("windDirection").textContent = getWindDirection(degrees);
  $("windDegree").textContent = `${degrees}° compass bearing`;

  $("sunrise").textContent = localTime(d.sys.sunrise, d.timezone);
  $("sunset").textContent = localTime(d.sys.sunset, d.timezone);

  $("lastUpdated").textContent =
    `Updated: ${new Date().toLocaleTimeString()}`;

  renderHourly();
  renderDaily();
  renderChart();
}

// AIR QUALITY
async function getAirQuality(lat, lon) {
  $("airQuality").textContent = "Loading";
  $("airQualityNote").textContent = "Checking air pollution";

  try {
    const url =
      `https://api.openweathermap.org/data/2.5/air_pollution?lat=${lat}&lon=${lon}&appid=${API_KEY}`;

    const result = await apiRequest(url);
    const aqi = result.list[0].main.aqi;

    const levels = ["", "Good", "Fair", "Moderate", "Poor", "Very Poor"];

    $("airQuality").textContent = levels[aqi] || "Unknown";
    $("airQualityNote").textContent = `Air Quality Index: ${aqi}/5`;

    const colors = ["", "#73d69b", "#b9d77b", "#e7c76f", "#ed986b", "#ed6b6b"];
    $("airQuality").style.color = colors[aqi] || "#fff";

  } catch (error) {
    $("airQuality").textContent = "Unavailable";
    $("airQualityNote").textContent = "AQI endpoint unavailable";
  }
}

// HOURLY FORECAST
function renderHourly() {
  const container = $("hourlyForecast");
  container.innerHTML = "";

  forecastData.list.slice(0, 8).forEach((item, index) => {
    const card = document.createElement("article");
    card.className = "hour-item";

    card.innerHTML = `
      <p>${index === 0 ? "Now" : localTime(item.dt, forecastData.city.timezone)}</p>
      <span class="hour-icon">${getIcon(item.weather[0].main, item.weather[0].icon)}</span>
      <strong>${temp(item.main.temp)}</strong>
    `;

    container.appendChild(card);
  });
}

// FIVE DAY FORECAST
function renderDaily() {
  const container = $("dailyForecast");
  container.innerHTML = "";

  const timezone = forecastData.city.timezone;
  const groups = new Map();

  forecastData.list.forEach(item => {
    const date = localDate(item.dt, timezone, "long");
    if (!groups.has(date)) groups.set(date, []);
    groups.get(date).push(item);
  });

  [...groups.entries()].slice(0, 5).forEach(([date, items]) => {
    const values = items.map(x => x.main.temp);
    const high = Math.max(...values);
    const low = Math.min(...values);

    const midday = items.find(x => x.dt_txt.includes("12:00:00")) || items[Math.floor(items.length / 2)];

    const row = document.createElement("div");
    row.className = "day-item";

    row.innerHTML = `
      <span class="day-name">${date}</span>
      <span class="day-icon">${getIcon(midday.weather[0].main, midday.weather[0].icon)}</span>
      <span class="day-condition">${midday.weather[0].description}</span>
      <strong class="day-temp">${temp(high)} <span>${temp(low)}</span></strong>
    `;

    container.appendChild(row);
  });
}

// ANALYTICS CHART
function renderChart() {
  if (!forecastData || typeof Chart === "undefined") return;

  const entries = forecastData.list.slice(0, 8);

  if (weatherChart) weatherChart.destroy();

  const ctx = $("weatherChart").getContext("2d");
  const gradient = ctx.createLinearGradient(0, 0, 0, 280);

  gradient.addColorStop(0, "rgba(214,179,106,.30)");
  gradient.addColorStop(1, "rgba(214,179,106,0)");

  weatherChart = new Chart(ctx, {
    type: "line",
    data: {
      labels: entries.map(x => localTime(x.dt, forecastData.city.timezone)),
      datasets: [
        {
          label: "Temperature",
          data: entries.map(x => isFahrenheit ? x.main.temp * 9 / 5 + 32 : x.main.temp),
          borderColor: "#D6B36A",
          backgroundColor: gradient,
          fill: true,
          tension: .4,
          borderWidth: 3,
          pointRadius: 4,
          pointBackgroundColor: "#F3DDA5"
        },
        {
          label: "Feels Like",
          data: entries.map(x => isFahrenheit ? x.main.feels_like * 9 / 5 + 32 : x.main.feels_like),
          borderColor: "#B9A7D5",
          borderDash: [5,5],
          fill: false,
          tension: .4,
          borderWidth: 2,
          pointRadius: 2
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: {intersect:false,mode:"index"},
      plugins: {
        legend: {
          labels: {color:"#D9D1BF",usePointStyle:true,padding:20}
        },
        tooltip: {
          backgroundColor:"#171613",
          titleColor:"#F3DDA5",
          bodyColor:"#fff",
          borderColor:"#8D7040",
          borderWidth:1,
          callbacks: {
            label: item => `${item.dataset.label}: ${Math.round(item.parsed.y)}°${isFahrenheit ? "F" : "C"}`
          }
        }
      },
      scales: {
        x: {
          ticks:{color:"#AFA696"},
          grid:{display:false},
          border:{display:false}
        },
        y: {
          ticks:{color:"#AFA696",callback:v=>`${Math.round(v)}°`},
          grid:{color:"rgba(214,179,106,.12)"},
          border:{display:false}
        }
      }
    }
  });
}

// SEARCH
$("searchForm").addEventListener("submit", event => {
  event.preventDefault();
  const city = $("cityInput").value.trim();
  if (city) getWeather(city);
});

// LOCATION
$("locationBtn").addEventListener("click", () => {
  if (!navigator.geolocation) {
    setStatus("Location is not supported by your browser.", true);
    return;
  }

  setStatus("Finding your location...");

  navigator.geolocation.getCurrentPosition(
    p => getWeatherByCoordinates(p.coords.latitude, p.coords.longitude),
    error => setStatus(
      error.code === 1 ? "Location permission denied. Search a city instead." : "Unable to detect location.",
      true
    ),
    {timeout:10000,maximumAge:300000}
  );
});

// CELSIUS / FAHRENHEIT
$("unitBtn").addEventListener("click", () => {
  isFahrenheit = !isFahrenheit;
  $("unitBtn").textContent = isFahrenheit ? "°F / °C" : "°C / °F";

  if (currentData) renderWeather();
});

// RECENT CITIES
function saveRecentCity(city) {
  let cities = [];

  try {
    cities = JSON.parse(localStorage.getItem("atmosCities") || "[]");
  } catch(error) {}

  cities = [city, ...cities.filter(x => x.toLowerCase() !== city.toLowerCase())].slice(0,5);

  try {
    localStorage.setItem("atmosCities",JSON.stringify(cities));
  } catch(error) {}

  renderRecentCities();
}

function renderRecentCities() {
  let cities = [];

  try {
    cities = JSON.parse(localStorage.getItem("atmosCities") || "[]");
  } catch(error) {}

  const container = $("recentCities");
  container.innerHTML = "";

  cities.forEach(city => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = city;
    button.addEventListener("click", () => getWeather(city));
    container.appendChild(button);
  });
}

// START
renderRecentCities();
getWeather("Karachi");
