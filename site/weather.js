(() => {
  const group = document.querySelector("[data-weather-switch]");
  const cycle = document.querySelector("[data-weather-cycle]");
  if (!group || !cycle) return;

  const choices = Array.from(group.querySelectorAll('input[name="weather"]'));
  const cycleIcon = cycle.querySelector("img");
  const cycleLabel = cycle.querySelector("#weather-current");
  const key = "524-home-weather";

  function setWeather(choice) {
    const option = choice.nextElementSibling;
    choice.checked = true;
    document.body.dataset.weather = choice.value;
    cycle.dataset.weatherIcon = choice.value;
    cycleIcon.src = option.querySelector("img").src;
    cycleLabel.textContent = option.textContent.trim();
  }

  function changeWeather(choice) {
    setWeather(choice);
    try {
      localStorage.setItem(key, choice.value);
    } catch {
      // The current selection remains active for this visit.
    }
  }

  let savedWeather;
  try {
    savedWeather = localStorage.getItem(key);
  } catch {
    // The controls still work when browser storage is unavailable.
  }

  setWeather(choices.find(choice => choice.value === savedWeather) || choices[0]);
  group.hidden = false;
  cycle.hidden = false;

  group.addEventListener("change", event => {
    if (choices.includes(event.target) && event.target.checked) changeWeather(event.target);
  });

  cycle.addEventListener("click", () => {
    const index = choices.findIndex(choice => choice.checked);
    changeWeather(choices[(index + 1) % choices.length]);
  });
})();
