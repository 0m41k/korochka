"use strict";

const searchInput = document.querySelector("#recipe-search");
const clearSearchButton = document.querySelector(".clear-search");
const filters = [...document.querySelectorAll(".filter")];
const grid = document.querySelector("#recipe-grid");
const count = document.querySelector("#result-count");
const emptyState = document.querySelector("#empty-state");
const emptyFavorites = document.querySelector("#empty-favorites");
const cardTemplate = document.querySelector("#card-template");
const home = document.querySelector("#home");
const catalog = document.querySelector("#catalog");
const catalogTitle = document.querySelector("#catalog-title");
const detail = document.querySelector("#recipe-detail");
const favoritesLink = document.querySelector(".favorites-link");
const storageMessage = document.querySelector("#storage-message");
const favoriteKey = "korochka-favorites";
const plural = new Intl.PluralRules("ru");
const temperatureText = (temperature) => `${temperature} °C`;
const timeText = (minutes) => `${minutes} мин`;
const icon = (name) =>
  `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;

let activeCategory = "all";
let activeRecipe = null;
let returnCard = null;
let favoritesView = false;
let favorites = readFavorites();

function readFavorites() {
  try {
    const saved = JSON.parse(localStorage.getItem(favoriteKey) ?? "[]");
    return new Set(Array.isArray(saved) ? saved.filter((id) => typeof id === "string") : []);
  } catch {
    return new Set();
  }
}

function updateFavoriteButton(button) {
  const saved = favorites.has(button.dataset.favorite);
  button.setAttribute("aria-pressed", String(saved));
  const label = button.querySelector("span");
  if (label) label.textContent = saved ? "В избранном" : "В избранное";
}

function toggleFavorite(button) {
  const id = button.dataset.favorite;
  if (favorites.has(id)) favorites.delete(id);
  else favorites.add(id);

  try {
    localStorage.setItem(favoriteKey, JSON.stringify([...favorites]));
    storageMessage.hidden = true;
  } catch {
    storageMessage.hidden = false;
    storageMessage.textContent = "Браузер не сохранил изменения. Избранное будет доступно до перезагрузки страницы.";
  }

  if (favoritesView && !activeRecipe) {
    const buttons = [...grid.querySelectorAll("[data-favorite]")];
    const position = buttons.indexOf(button);
    renderCatalog();
    const remaining = grid.querySelectorAll("[data-favorite]");
    (remaining[Math.min(position, remaining.length - 1)] ?? catalog).focus();
  } else {
    updateFavoriteButton(button);
    if (activeRecipe) renderCatalog();
  }
}

function normalize(text) {
  return text.toLocaleLowerCase("ru").replaceAll("ё", "е");
}

const searchIndex = recipes.map((recipe) => ({
  recipe,
  text: normalize([
    recipe.title, recipe.description, recipe.keywords, categories[recipe.category],
    ...recipe.ingredients.map(([name]) => name),
  ].join(" ")),
}));

function createCard(recipe, index) {
  const card = cardTemplate.content.cloneNode(true);
  const link = card.querySelector("a");
  const image = card.querySelector("img");
  const favorite = card.querySelector(".card-favorite");

  link.href = `#recipe/${recipe.id}`;
  link.dataset.recipe = recipe.id;
  link.setAttribute("aria-labelledby", `card-${recipe.id}`);
  image.src = `assets/${recipe.id}.webp`;
  image.loading = index < 3 ? "eager" : "lazy";

  const title = card.querySelector(".card-title");
  title.id = `card-${recipe.id}`;
  title.textContent = recipe.title;
  card.querySelector(".card-category").textContent = categories[recipe.category];
  card.querySelector(".card-description").textContent = recipe.description;
  card.querySelector(".card-time").textContent = timeText(recipe.minutes);
  card.querySelector(".card-temperature").textContent = temperatureText(recipe.temperature);
  favorite.dataset.favorite = recipe.id;
  favorite.setAttribute("aria-label", `Избранное: ${recipe.title}`);
  updateFavoriteButton(favorite);
  return card;
}

function renderCatalog() {
  const words = normalize(searchInput.value).match(/[\p{L}\p{N}]+/gu) ?? [];
  const visible = searchIndex.filter(({ recipe, text }) =>
    (activeCategory === "all" || recipe.category === activeCategory)
    && (!favoritesView || favorites.has(recipe.id))
    && words.every((word) => text.includes(word)),
  );

  clearSearchButton.hidden = !searchInput.value;
  filters.forEach((filter) => {
    filter.setAttribute("aria-pressed", String(filter.dataset.category === activeCategory));
  });

  grid.replaceChildren(...visible.map(({ recipe }, index) => createCard(recipe, index)));
  const form = { one: "рецепт", few: "рецепта", many: "рецептов" }[plural.select(visible.length)];
  count.textContent = `${visible.length} ${form}`;
  const noSavedRecipes = favoritesView && !recipes.some(({ id }) => favorites.has(id));
  emptyState.hidden = visible.length > 0 || noSavedRecipes;
  emptyFavorites.hidden = !noSavedRecipes;
}

function renderDetail(recipe) {
  const program = programs[recipe.program];
  const adjusted = program.temperature !== recipe.temperature || program.minutes !== recipe.minutes;
  const settingsNote = adjusted
    ? `Обычно программа выставляет ${temperatureText(program.temperature)} и ${timeText(program.minutes)}. Измените настройки на указанные выше.`
    : "Подойдут настройки программы по умолчанию.";
  const ingredients = recipe.ingredients.map(([name, amount]) =>
    `<li><span>${name}</span><strong>${amount}</strong></li>`,
  ).join("");
  const steps = recipe.steps.map((step) => `<li>${step}</li>`).join("");

  detail.innerHTML = `
    <a class="back-link" href="${favoritesView ? "#favorites" : "#catalog"}">${favoritesView ? "Избранное" : "Все рецепты"}</a>
    <div class="detail-hero">
      <div class="detail-copy">
        <p class="card-category">${categories[recipe.category]}</p>
        <h1 id="recipe-title" tabindex="-1">${recipe.title}</h1>
        <p class="detail-description">${recipe.description}</p>
        <button type="button" class="favorite-toggle detail-favorite" data-favorite="${recipe.id}" aria-label="Избранное: ${recipe.title}">
          ${icon("heart")}<span></span>
        </button>
      </div>
      <img class="detail-image" src="assets/${recipe.id}.webp" width="580" height="370" alt="${recipe.title}">
    </div>

    <section class="settings" aria-labelledby="settings-title">
      <h2 id="settings-title">Настройки Polaris PAF 5502</h2>
      <dl class="settings-grid">
        <div><dt>${icon("oven")} Программа</dt><dd>${program.name}</dd></div>
        <div><dt>${icon("temp")} Температура</dt><dd>${temperatureText(recipe.temperature)}</dd></div>
        <div><dt>${icon("clock")} Время в аэрогриле</dt><dd>${timeText(recipe.minutes)}</dd></div>
      </dl>
      <p>${settingsNote} Время ориентировочное. Проверяйте готовность по последнему шагу.</p>
    </section>

    <div class="cooking-columns">
      <section class="ingredients" aria-labelledby="ingredients-title">
        <h2 id="ingredients-title">Ингредиенты</h2>
        <p>${icon("dish")} ${recipe.servings} порции</p>
        <ul>${ingredients}</ul>
      </section>
      <section class="steps" aria-labelledby="steps-title">
        <h2 id="steps-title">Как приготовить</h2>
        <ol>${steps}</ol>
      </section>
    </div>
  `;
  updateFavoriteButton(detail.querySelector(".detail-favorite"));
}

function focusCatalog() {
  catalog.focus({ preventScroll: true });
  if (favoritesView) window.scrollTo(0, 0);
  else catalog.scrollIntoView();
}

function route() {
  const hash = window.location.hash;
  const recipe = recipes.find(({ id }) => hash === `#recipe/${id}`);
  const previousRecipe = activeRecipe;
  const previousView = favoritesView;
  if (!recipe) {
    favoritesView = hash === "#favorites";
    if (favoritesView !== previousView) {
      activeCategory = "all";
      searchInput.value = "";
    }
    home.classList.toggle("home-favorites", favoritesView);
    home.querySelector(".hero").hidden = favoritesView;
    catalogTitle.textContent = favoritesView ? "Избранное" : "Все рецепты";
    if (favoritesView) favoritesLink.setAttribute("aria-current", "page");
    else favoritesLink.removeAttribute("aria-current");
    renderCatalog();
  }
  activeRecipe = recipe ?? null;
  home.hidden = Boolean(recipe);
  detail.hidden = !recipe;
  document.title = recipe
    ? `${recipe.title} — Корочка`
    : favoritesView ? "Избранное — Корочка" : "Корочка — рецепты для Polaris PAF 5502";

  if (recipe) {
    renderDetail(recipe);
    detail.querySelector("h1").focus({ preventScroll: true });
    window.scrollTo(0, 0);
    return;
  }

  if (previousRecipe) {
    const card = returnCard && grid.querySelector(`[data-recipe="${returnCard.id}"]`);
    if (card && hash === returnCard.hash) {
      card.focus({ preventScroll: true });
      window.scrollTo(0, returnCard.scroll);
    } else if (hash === "#catalog" || favoritesView) {
      focusCatalog();
    } else {
      window.scrollTo(0, 0);
    }
    returnCard = null;
    return;
  }

  if (hash === "#catalog" || favoritesView) {
    focusCatalog();
  }
}

searchInput.addEventListener("input", renderCatalog);
clearSearchButton.addEventListener("click", () => {
  searchInput.value = "";
  searchInput.focus();
  renderCatalog();
});
filters.forEach((filter) => {
  filter.addEventListener("click", () => {
    activeCategory = filter.dataset.category;
    renderCatalog();
  });
});
document.querySelector("#reset-filters").addEventListener("click", () => {
  activeCategory = "all";
  searchInput.value = "";
  searchInput.focus();
  renderCatalog();
});
grid.addEventListener("click", (event) => {
  const link = event.target.closest("[data-recipe]");
  if (link && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
    returnCard = { id: link.dataset.recipe, hash: window.location.hash, scroll: window.scrollY };
  }
});

document.querySelector("#main").addEventListener("click", (event) => {
  const button = event.target.closest("[data-favorite]");
  if (button) toggleFavorite(button);
});
document.querySelector(".skip-link").addEventListener("click", (event) => {
  if (!favoritesView || activeRecipe) return;
  event.preventDefault();
  focusCatalog();
});
window.addEventListener("storage", (event) => {
  if (event.key !== favoriteKey && event.key !== null) return;
  favorites = readFavorites();
  renderCatalog();
  if (activeRecipe) updateFavoriteButton(detail.querySelector(".detail-favorite"));
});
window.addEventListener("hashchange", route);
route();
