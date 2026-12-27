(() => {
  const cycle = document.querySelector("[data-weather-cycle]");
  if (!cycle) return;

  const sun = "/assets/mizuiro-icons/79-sun-A.webp";
  const cloud = "/assets/mizuiro-icons/63-cloud-A.webp";
  const choices = [
    ["sunny", "はれ", sun],
    ["cloudy", "くもり", cloud],
    ["snowy", "ゆき", "/assets/weather/weather-snowflake.svg"],
    ["rainy", "あめ", "/assets/weather/weather-teruteru.svg"],
  ];
  const cycleIcon = cycle.querySelector("img");
  const cycleLabel = cycle.querySelector("#weather-current");
  const key = "524-home-weather";
  let index = 0;

  function setWeather(nextIndex) {
    index = nextIndex;
    const [value, label, src] = choices[index];
    document.body.dataset.weather = value;
    cycleIcon.src = src;
    cycleLabel.textContent = label;
    window.dispatchEvent(new CustomEvent("524-weather-change", { detail: value }));
  }

  try {
    const saved = localStorage.getItem(key);
    index = Math.max(0, choices.findIndex(([choice]) => choice === saved));
  } catch {
    // Storage can be unavailable without disabling the control.
  }
  setWeather(index);
  cycle.hidden = false;

  window.addEventListener("storage", (event) => {
    if (event.key !== key && event.key !== null) return;
    setWeather(Math.max(0, choices.findIndex(([value]) => value === event.newValue)));
  });

  cycle.addEventListener("click", () => {
    setWeather((index + 1) % choices.length);
    try {
      localStorage.setItem(key, choices[index][0]);
    } catch {
      // This visit still uses the selected weather.
    }
  });
})();
