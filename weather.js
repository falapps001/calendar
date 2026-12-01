// Weather from Open-Meteo (free, no API key, callable straight from the browser).
// Forecast: api.open-meteo.com · City search: geocoding-api.open-meteo.com.
// For places in Japan, Open-Meteo's default "best match" already blends in the
// Japan Meteorological Agency (JMA) models.

export function wmo(c) {
  if (c === 0) return ['☀️', 'Clear'];
  if (c === 1 || c === 2) return ['⛅', 'Partly cloudy'];
  if (c === 3) return ['☁️', 'Cloudy'];
  if (c === 45 || c === 48) return ['🌫️', 'Fog'];
  if ((c >= 51 && c <= 67) || (c >= 80 && c <= 82)) return ['☔', 'Rain'];
  if ((c >= 71 && c <= 77) || c === 85 || c === 86) return ['❄️', 'Snow'];
  if (c >= 95) return ['⛈️', 'Thunderstorm'];
  return ['☁️', 'Cloudy'];
}

export async function fetchForecast(loc) {
  const u = 'https://api.open-meteo.com/v1/forecast'
    + `?latitude=${loc.lat}&longitude=${loc.lon}`
    + '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max'
    + '&timezone=auto&forecast_days=16';
  const r = await fetch(u);
  if (!r.ok) throw new Error('Weather service unavailable');
  const j = await r.json(), d = j.daily || {}, days = {};
  (d.time || []).forEach((k, i) => {
    if (d.temperature_2m_max[i] == null) return;
    days[k] = {
      c: d.weather_code[i],
      mx: Math.round(d.temperature_2m_max[i]),
      mn: Math.round(d.temperature_2m_min[i]),
      p: d.precipitation_probability_max ? d.precipitation_probability_max[i] : null
    };
  });
  return days;
}

export async function searchCity(q) {
  const u = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=10&language=en&format=json`;
  const r = await fetch(u);
  if (!r.ok) throw new Error('City search unavailable');
  const j = await r.json();
  return (j.results || []).map(x => ({
    name: x.name,
    region: [x.admin1, x.country].filter(Boolean).join(', '),
    lat: Math.round(x.latitude * 1e4) / 1e4,
    lon: Math.round(x.longitude * 1e4) / 1e4
  }));
}
