import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  fetchPanelWeather,
  resolvePanelWeatherKind,
} from "../app/api/weather.ts";

function read(relativePath) {
  return readFileSync(resolve(process.cwd(), relativePath), "utf8");
}

test("clima do painel: códigos WMO viram variações visuais da arte", () => {
  for (const code of [0, 1, -1, 999, Number.NaN]) {
    assert.equal(resolvePanelWeatherKind(code), "clear");
  }
  for (const code of [2]) {
    assert.equal(
      resolvePanelWeatherKind(code),
      "partly-cloudy",
      `código ${code}`,
    );
  }
  for (const code of [3, 45, 48]) {
    assert.equal(resolvePanelWeatherKind(code), "cloudy", `código ${code}`);
  }
  for (const code of [51, 55, 61, 65, 71, 80, 82, 86]) {
    assert.equal(resolvePanelWeatherKind(code), "rain", `código ${code}`);
  }
  for (const code of [95, 96, 99]) {
    assert.equal(resolvePanelWeatherKind(code), "storm", `código ${code}`);
  }
});

test("clima do painel: consulta Open-Meteo com o observador padrão (Natal/RN)", async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url, init });
    return {
      ok: true,
      json: async () => ({
        current: { weather_code: 95, wind_speed_10m: 27.4 },
      }),
    };
  };

  try {
    const weather = await fetchPanelWeather({});
    assert.deepEqual(weather, { kind: "storm", windKmh: 27.4 });
    assert.equal(calls.length, 1);
    assert.match(calls[0].url, /^https:\/\/api\.open-meteo\.com\/v1\/forecast\?/);
    assert.match(calls[0].url, /current=weather_code,wind_speed_10m/);
    assert.match(calls[0].url, /latitude=-5\.7945/);
    assert.match(calls[0].url, /longitude=-35\.211/);

    globalThis.fetch = async () => ({ ok: false });
    assert.equal(await fetchPanelWeather({}), null);

    globalThis.fetch = async () => ({ ok: true, json: async () => ({}) });
    assert.equal(await fetchPanelWeather({}), null);

    globalThis.fetch = async () => {
      throw new Error("offline");
    };
    assert.equal(await fetchPanelWeather({}), null);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("arte da saudação reage ao clima em tempo real via data-weather", () => {
  const css = read("app/styles/painel.css");
  const tsx = read("app/routes/painel/PanelGreetingArt.tsx");
  const greeting = read("app/routes/painel/PanelGreeting.tsx");
  const artCss = css.slice(
    css.indexOf(".panel-greeting-art {"),
    css.indexOf(".panel-greeting-title,"),
  );
  const paletteBlock = css.slice(
    css.indexOf(".panel-greeting-art {"),
    css.indexOf(".panel-greeting-art svg"),
  );

  for (const token of [
    "--panel-art-weather-veil",
    "--panel-art-storm-cloud",
    "--panel-art-weather-cloud-light",
    "--panel-art-rain",
    "--panel-art-lightning",
  ]) {
    assert.match(
      paletteBlock,
      new RegExp(`${token}:\\s*#`),
      `token ${token} sem cor fixa`,
    );
  }

  assert.match(tsx, /data-weather=\{weather\}/);
  assert.match(tsx, /panel-greeting-art-weather-clouds/);
  assert.match(tsx, /panel-greeting-art-weather-cloud/);
  assert.match(tsx, /panel-greeting-art-rain-drop/);
  assert.match(tsx, /panel-greeting-art-lightning-flash/);
  assert.match(tsx, /panel-greeting-art-lightning-bolt/);
  assert.match(tsx, /panel-greeting-art-weather-veil/);
  assert.match(tsx, /WEATHER_CLOUDS\.map/);
  assert.match(tsx, /RAIN_DROPS\.map/);

  assert.match(greeting, /usePanelWeather/);
  assert.match(greeting, /weather=\{weather\.kind\}/);
  assert.match(greeting, /windKmh=\{weather\.windKmh\}/);

  for (const kind of ["partly-cloudy", "cloudy", "rain", "storm"]) {
    assert.match(
      artCss,
      new RegExp(`\\.panel-greeting-art\\[data-weather="${kind}"\\]`),
      `clima ${kind} sem regra de arte no CSS`,
    );
  }
  assert.match(
    artCss,
    /\.panel-greeting-art\[data-weather="partly-cloudy"\] \.panel-greeting-art-weather-clouds\s*\{[^}]*opacity:\s*0\.46/,
  );
  assert.match(
    artCss,
    /\.panel-greeting-art\[data-weather="partly-cloudy"\] \.panel-greeting-art-weather-cloud\s*\{[^}]*var\(--panel-art-weather-cloud-light\)/,
  );
  assert.match(
    artCss,
    /\.panel-greeting-art\[data-weather="partly-cloudy"\] \.panel-greeting-art-weather-veil\s*\{[^}]*opacity:\s*0\.1/,
  );
  assert.match(
    artCss,
    /\.panel-greeting-art\[data-weather="cloudy"\] \.panel-greeting-art-weather-clouds,\s*\.panel-greeting-art\[data-weather="rain"\] \.panel-greeting-art-weather-clouds,\s*\.panel-greeting-art\[data-weather="storm"\] \.panel-greeting-art-weather-clouds\s*\{[^}]*opacity:\s*0\.94/,
  );
  assert.match(
    artCss,
    /\.panel-greeting-art\[data-weather="rain"\] \.panel-greeting-art-rain,\s*\.panel-greeting-art\[data-weather="storm"\] \.panel-greeting-art-rain\s*\{[^}]*opacity:/,
  );
  assert.match(
    artCss,
    /\.panel-greeting-art\[data-weather="storm"\] \.panel-greeting-art-lightning\s*\{[^}]*opacity:\s*1/,
  );
  assert.match(artCss, /@keyframes panel-greeting-rain-fall/);
  assert.match(artCss, /@keyframes panel-greeting-lightning-flash/);
  assert.match(artCss, /@keyframes panel-greeting-lightning-bolt/);
  assert.match(
    artCss,
    /\.panel-greeting-art-rain-drop\s*\{[^}]*animation:\s*panel-greeting-rain-fall/,
  );
  assert.match(
    artCss,
    /\.panel-greeting-art-lightning-flash\s*\{[^}]*animation:\s*panel-greeting-lightning-flash/,
  );
  assert.match(
    artCss,
    /\.panel-greeting-art-lightning-bolt\s*\{[^}]*animation:\s*panel-greeting-lightning-bolt/,
  );

  for (const selector of [
    ".panel-greeting-art--paused .panel-greeting-art-weather-cloud",
    ".panel-greeting-art--paused .panel-greeting-art-rain-drop",
    ".panel-greeting-art--paused .panel-greeting-art-lightning-flash",
    ".panel-greeting-art--paused .panel-greeting-art-lightning-bolt",
  ]) {
    assert.match(
      artCss,
      new RegExp(selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
    );
  }

  const reducedMotionBlock = css.slice(
    css.indexOf("@media (prefers-reduced-motion: reduce)"),
  );
  for (const selector of [
    ".panel-greeting-art-weather-veil",
    ".panel-greeting-art-weather-cloud",
    ".panel-greeting-art-rain-drop",
    ".panel-greeting-art-lightning-flash",
    ".panel-greeting-art-lightning-bolt",
  ]) {
    assert.match(
      reducedMotionBlock,
      new RegExp(selector.replace(".", "\\.")),
      `${selector} sem desligamento no reduced motion`,
    );
  }
});

test("clima do painel: geolocalização desativada usa só o observador padrão", () => {
  const hook = read("app/routes/painel/usePanelWeather.ts");
  assert.match(hook, /const USE_DEVICE_LOCATION = false/);
  assert.match(
    hook,
    /if \(!USE_DEVICE_LOCATION\) return Promise\.resolve\(null\)/,
  );
  // O código de geolocalização continua no arquivo para reativação futura.
  assert.match(hook, /navigator\.geolocation\.getCurrentPosition/);
  assert.match(hook, /position\.coords\.latitude/);
  assert.match(hook, /position\.coords\.longitude/);
  assert.match(hook, /fetchPanelWeather\(\{[^}]*\.\.\.\(coords \?\? \{\}\)/);

  for (const path of ["vercel.json", "config/deploy/vercel.json"]) {
    const config = JSON.parse(read(path));
    const headers = config.headers[0].headers;
    const policy = headers.find(
      (header) => header.key === "Permissions-Policy",
    );
    assert.ok(policy, `${path} sem Permissions-Policy`);
    assert.match(
      policy.value,
      /geolocation=\(self\)/,
      `${path} bloqueia a geolocalização da própria origem`,
    );
  }

  const plist = read("ios/App/App/Info.plist");
  assert.match(plist, /NSLocationWhenInUseUsageDescription/);
  const manifest = read("android/app/src/main/AndroidManifest.xml");
  assert.match(manifest, /ACCESS_COARSE_LOCATION/);
  assert.match(manifest, /ACCESS_FINE_LOCATION/);
});

test("clima do painel: aceita coordenadas do usuário na consulta", async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url) => {
    calls.push({ url });
    return {
      ok: true,
      json: async () => ({ current: { weather_code: 2 } }),
    };
  };

  try {
    const weather = await fetchPanelWeather({
      latitude: -22.9068,
      longitude: -43.1729,
    });
    assert.deepEqual(weather, { kind: "partly-cloudy", windKmh: 18 });
    assert.match(calls[0].url, /latitude=-22\.9068/);
    assert.match(calls[0].url, /longitude=-43\.1729/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("clima: CSP libera o Open-Meteo sem depender de geolocalização", () => {
  for (const path of ["vercel.json", "config/deploy/vercel.json"]) {
    const config = JSON.parse(read(path));
    const headers = config.headers[0].headers;
    const csp = headers.find(
      (header) => header.key === "Content-Security-Policy",
    );
    assert.ok(csp, `${path} sem CSP`);
    assert.match(
      csp.value,
      /connect-src[^;]*https:\/\/api\.open-meteo\.com/,
      `${path} bloqueia o Open-Meteo`,
    );
  }
});
