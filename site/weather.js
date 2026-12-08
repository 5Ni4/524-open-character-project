(() => {
  const group = document.querySelector("[data-weather-switch]");
  if (!group) return;

  const choices = Array.from(group.querySelectorAll('input[name="weather"]'));
  const key = "524-home-weather";
  let savedWeather;
  try {
    savedWeather = localStorage.getItem(key);
  } catch {
    // The controls still work when browser storage is unavailable.
  }

  const initial = choices.find(choice => choice.value === savedWeather) || choices[0];
  initial.checked = true;
  document.body.dataset.weather = initial.value;
  group.hidden = false;

  group.addEventListener("change", event => {
    if (!choices.includes(event.target) || !event.target.checked) return;
    const weather = event.target.value;
    document.body.dataset.weather = weather;
    try {
      localStorage.setItem(key, weather);
    } catch {
      // The current selection remains active for this visit.
    }
  });
})();
