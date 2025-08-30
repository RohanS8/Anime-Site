// Global variables
let animeDatabase = null;
let currentAnimeList = [];
let filteredAnimeList = [];
let currentView = "grid";
let currentPage = 1;
const itemsPerPage = 12;

// DOM Elements
const searchInput = document.getElementById("searchInput");
const searchBtn = document.getElementById("searchBtn");
const genreFilter = document.getElementById("genreFilter");
const statusFilter = document.getElementById("statusFilter");
const yearFilter = document.getElementById("yearFilter");
const animeGrid = document.getElementById("animeGrid");
const loadMoreBtn = document.getElementById("loadMoreBtn");
const viewBtns = document.querySelectorAll(".view-btn");

// Initialize the app
document.addEventListener("DOMContentLoaded", async function () {
  showLoading(true);
  await loadAnimeDatabase();
  setupAdvancedFilters();
  renderAnimeList();
  setupEventListeners();
  showLoading(false);
});

// Load the anime database
async function loadAnimeDatabase() {
  try {
    console.log("Loading anime database...");
    const response = await fetch("./anime-offline-database.json");

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    animeDatabase = await response.json();

    // Transform the data to match our existing structure
    currentAnimeList = animeDatabase.data
      .map((anime) => ({
        id: extractIdFromSources(anime.sources),
        title: anime.title,
        englishTitle: getEnglishTitle(anime.synonyms),
        genre: anime.tags?.[0] || "unknown",
        year: anime.animeSeason?.year || 0,
        season: anime.animeSeason?.season || "UNDEFINED",
        status: normalizeStatus(anime.status),
        rating: Math.round((anime.score?.arithmeticMean) * 10) / 10,
        episodes: anime.episodes || 0,
        type: anime.type,
        image:
          anime.picture ||
          anime.thumbnail ||
          generatePlaceholderImage(anime.title),
        studios: anime.studios || [],
        tags: anime.tags || [],
        synonyms: anime.synonyms || [],
        duration: anime.duration?.value
          ? Math.round(anime.duration.value / 60)
          : 0,
        sources: anime.sources,
      }))
      .filter((anime) => anime.title && anime.title.trim() !== "")
      .sort((a, b) => b.rating - a.rating);

    filteredAnimeList = [...currentAnimeList];
    console.log(`Loaded ${currentAnimeList.length} anime entries`);
  } catch (error) {
    console.error("Failed to load anime database:", error);
    alert("Failed to load anime database. Please check if the file exists.");

    // Fallback to sample data
    currentAnimeList = getSampleData();
    filteredAnimeList = [...currentAnimeList];
  }
}

// Helper functions
function extractIdFromSources(sources) {
  const malSource = sources.find((source) =>
    source.includes("myanimelist.net")
  );
  if (malSource) {
    const match = malSource.match(/\/anime\/(\d+)/);
    return match ? parseInt(match[1]) : Math.floor(Math.random() * 1000000);
  }
  return Math.floor(Math.random() * 1000000);
}

function getEnglishTitle(synonyms) {
  if (!synonyms || synonyms.length === 0) return "";
  return synonyms.find((title) => /^[a-zA-Z0-9\s:!?.-]+$/.test(title)) || "";
}

function normalizeStatus(status) {
  switch (status) {
    case "FINISHED":
      return "completed";
    case "ONGOING":
      return "airing";
    case "UPCOMING":
      return "upcoming";
    default:
      return "completed";
  }
}

function getPlaceholderImage() {
    return './placeholder.png'; // Path to your downloaded image
}

// Setup event listeners
function setupEventListeners() {
  // Search functionality
  searchBtn.addEventListener("click", performSearch);
  searchInput.addEventListener("keypress", function (e) {
    if (e.key === "Enter") {
      performSearch();
    }
  });

  // Filter functionality
  genreFilter.addEventListener("change", applyFilters);
  statusFilter.addEventListener("change", applyFilters);
  yearFilter.addEventListener("change", applyFilters);

  // View toggle
  viewBtns.forEach((btn) => {
    btn.addEventListener("click", function () {
      currentView = this.dataset.view;
      updateViewButtons();
      updateGridView();
    });
  });

  // Load more functionality
  loadMoreBtn.addEventListener("click", loadMoreAnime);
}

// Setup advanced filters based on actual data
function setupAdvancedFilters() {
  // Populate genre filter with actual tags
  const allTags = new Set();
  const allYears = new Set();

  currentAnimeList.forEach((anime) => {
    anime.tags.forEach((tag) => allTags.add(tag));
    if (anime.year > 1900) allYears.add(anime.year);
  });

  // Popular anime tags for genre filter
  const popularTags = [
    "action",
    "adventure",
    "comedy",
    "drama",
    "fantasy",
    "romance",
    "sci-fi",
    "thriller",
    "supernatural",
    "slice of life",
    "mystery",
    "horror",
    "sports",
    "military",
    "psychological",
    "historical",
    "hentai"
  ].filter((tag) => allTags.has(tag));

  // Update genre filter
  genreFilter.innerHTML = '<option value="">All Genres</option>';
  popularTags.forEach((tag) => {
    const option = document.createElement("option");
    option.value = tag;
    option.textContent = tag.charAt(0).toUpperCase() + tag.slice(1);
    genreFilter.appendChild(option);
  });

  // Update year filter with actual years
  const sortedYears = Array.from(allYears)
    .sort((a, b) => b - a)
    .slice(0, 30);
  yearFilter.innerHTML = '<option value="">All Years</option>';
  sortedYears.forEach((year) => {
    const option = document.createElement("option");
    option.value = year;
    option.textContent = year;
    yearFilter.appendChild(option);
  });
}

// Enhanced search function
function performSearch() {
  const searchTerm = searchInput.value.toLowerCase().trim();

  if (searchTerm === "") {
    filteredAnimeList = [...currentAnimeList];
  } else {
    filteredAnimeList = currentAnimeList.filter((anime) => {
      // Search in main title
      if (anime.title.toLowerCase().includes(searchTerm)) return true;

      // Search in English title
      if (
        anime.englishTitle &&
        anime.englishTitle.toLowerCase().includes(searchTerm)
      )
        return true;

      // Search in synonyms
      if (anime.synonyms.some((syn) => syn.toLowerCase().includes(searchTerm)))
        return true;

      // Search in tags
      if (anime.tags.some((tag) => tag.toLowerCase().includes(searchTerm)))
        return true;

      // Search in studios
      if (
        anime.studios.some((studio) =>
          studio.toLowerCase().includes(searchTerm)
        )
      )
        return true;

      return false;
    });
  }

  currentPage = 1;
  renderAnimeList();
  updateResultsCount();
}

// Enhanced filter function
function applyFilters() {
  const genre = genreFilter.value;
  const status = statusFilter.value;
  const year = yearFilter.value;

  filteredAnimeList = currentAnimeList.filter((anime) => {
    const genreMatch = !genre || anime.tags.includes(genre);
    const statusMatch = !status || anime.status === status;
    const yearMatch = !year || anime.year.toString() === year;

    return genreMatch && statusMatch && yearMatch;
  });

  currentPage = 1;
  renderAnimeList();
  updateResultsCount();
}

// Render anime list
function renderAnimeList() {
  const startIndex = 0;
  const endIndex = currentPage * itemsPerPage;
  const animeToShow = filteredAnimeList.slice(startIndex, endIndex);

  animeGrid.innerHTML = "";

  animeToShow.forEach((anime) => {
    const animeCard = createAnimeCard(anime);
    animeGrid.appendChild(animeCard);
  });

  // Show/hide load more button
  if (endIndex >= filteredAnimeList.length) {
    loadMoreBtn.style.display = "none";
  } else {
    loadMoreBtn.style.display = "block";
  }

  updateGridView();
}

// Enhanced anime card creation
function createAnimeCard(anime) {
    const card = document.createElement('div');
    card.className = 'anime-card clickable-card';
    
    // Get display title (prefer English if available, otherwise use original)
    const displayTitle = anime.englishTitle || anime.title;
    const originalTitle = anime.englishTitle ? anime.title : '';
    
    // Format episode count
    const episodeText = anime.episodes === 0 ? 'Unknown episodes' :
                       anime.episodes === 1 ? 'Movie' :
                       `${anime.episodes} episodes`;
    
    // Get top 3 tags for display
    const displayTags = anime.tags.slice(0, 3);
    
    card.innerHTML = `
        <div class="anime-image-container">
            <img src="${anime.image}" alt="${displayTitle}" loading="lazy" 
                 onerror="this.src='${getPlaceholderImage()}'">
            <div class="anime-type-badge">${anime.type}</div>
            ${anime.rating > 0 ? `<div class="anime-rating-badge">${anime.rating}</div>` : ''}
        </div>
        <div class="anime-info">
            <h3 class="anime-title" title="${displayTitle}">${displayTitle}</h3>
            ${originalTitle ? `<p class="anime-original-title">${originalTitle}</p>` : ''}
            <div class="anime-meta">
                <span class="anime-year">${anime.year || 'Unknown'}</span>
                <span class="anime-episodes">${episodeText}</span>
            </div>
            <div class="anime-tags">
                ${displayTags.map(tag => `<span class="anime-tag">${tag}</span>`).join('')}
            </div>
            <div class="anime-actions">
                <button class="btn-add" title="Add to List">
                    <i class="fas fa-plus"></i> Add
                </button>
                <button class="btn-favorite" title="Add to Favorites">
                    <i class="fas fa-heart"></i>
                </button>
            </div>
        </div>
    `;

    // Add click event to the entire card
    card.addEventListener('click', function(e) {
        // Don't trigger if clicking on action buttons
        if (e.target.closest('.anime-actions')) {
            return;
        }
        showAnimeDetails(anime.id);
    });

    // Add click events for action buttons (prevent event bubbling)
    const addBtn = card.querySelector('.btn-add');
    const favoriteBtn = card.querySelector('.btn-favorite');
    
    addBtn.addEventListener('click', function(e) {
        e.stopPropagation(); // Prevent card click
        addToList(anime.id);
    });
    
    favoriteBtn.addEventListener('click', function(e) {
        e.stopPropagation(); // Prevent card click
        toggleFavorite(anime.id);
    });

    return card;
}


// Load more anime
function loadMoreAnime() {
  currentPage++;
  renderAnimeList();
}

// Update view buttons
function updateViewButtons() {
  viewBtns.forEach((btn) => {
    btn.classList.remove("active");
    if (btn.dataset.view === currentView) {
      btn.classList.add("active");
    }
  });
}

// Update grid view
function updateGridView() {
  if (currentView === "list") {
    animeGrid.classList.add("list-view");
  } else {
    animeGrid.classList.remove("list-view");
  }
}

// Add to list functionality
function addToList(animeId) {
  const anime = currentAnimeList.find((a) => a.id === animeId);
  if (anime) {
    alert(`${anime.title} added to your list!`);

    // Store in localStorage
    let userList = JSON.parse(localStorage.getItem("userAnimeList") || "[]");
    if (!userList.find((item) => item.id === animeId)) {
      userList.push(anime);
      localStorage.setItem("userAnimeList", JSON.stringify(userList));
    }
  }
}

// Toggle favorite functionality
function toggleFavorite(animeId) {
  const anime = currentAnimeList.find((a) => a.id === animeId);
  if (anime) {
    let favorites = JSON.parse(localStorage.getItem("favoriteAnime") || "[]");
    const index = favorites.findIndex((fav) => fav.id === animeId);

    if (index > -1) {
      favorites.splice(index, 1);
      alert(`${anime.title} removed from favorites!`);
    } else {
      favorites.push(anime);
      alert(`${anime.title} added to favorites!`);
    }

    localStorage.setItem("favoriteAnime", JSON.stringify(favorites));
  }
}

// Show anime details
function showAnimeDetails(animeId) {
  const anime = currentAnimeList.find((a) => a.id === animeId);
  if (!anime) return;

  const modal = document.createElement("div");
  modal.className = "modal-overlay";
  modal.innerHTML = `
        <div class="modal-content">
            <div class="modal-header">
                <h2>${anime.englishTitle || anime.title}</h2>
                <button class="modal-close">&times;</button>
            </div>
            <div class="modal-body">
                <div class="anime-detail-grid">
                    <div class="anime-detail-image">
                        <img src="${anime.image}" alt="${anime.title}">
                    </div>
                    <div class="anime-detail-info">
                        <p><strong>Original Title:</strong> ${anime.title}</p>
                        <p><strong>Type:</strong> ${anime.type}</p>
                        <p><strong>Episodes:</strong> ${
                          anime.episodes || "Unknown"
                        }</p>
                        <p><strong>Year:</strong> ${anime.year || "Unknown"}</p>
                        <p><strong>Season:</strong> ${anime.season}</p>
                        <p><strong>Status:</strong> ${anime.status}</p>
                        <p><strong>Rating:</strong> ${
                          anime.rating || "Unrated"
                        }</p>
                        ${
                          anime.duration > 0
                            ? `<p><strong>Duration:</strong> ${anime.duration} min</p>`
                            : ""
                        }
                        ${
                          anime.studios.length > 0
                            ? `<p><strong>Studios:</strong> ${anime.studios.join(
                                ", "
                              )}</p>`
                            : ""
                        }
                        <div class="anime-detail-tags">
                            <strong>Tags:</strong>
                            <div class="tag-list">
                                ${anime.tags
                                  .map(
                                    (tag) => `<span class="tag">${tag}</span>`
                                  )
                                  .join("")}
                            </div>
                        </div>
                        <div class="anime-sources">
                            <strong>View on:</strong>
                            ${anime.sources
                              .slice(0, 4)
                              .map((source) => {
                                const siteName = source.includes(
                                  "myanimelist.net"
                                )
                                  ? "MyAnimeList"
                                  : source.includes("anilist.co")
                                  ? "AniList"
                                  : source.includes("kitsu.app")
                                  ? "Kitsu"
                                  : source.includes("anidb.net")
                                  ? "AniDB"
                                  : "External";
                                return `<a href="${source}" target="_blank" class="source-link">${siteName}</a>`;
                              })
                              .join("")}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;

  document.body.appendChild(modal);

  // Close modal events
  modal.querySelector(".modal-close").addEventListener("click", () => {
    document.body.removeChild(modal);
  });

  modal.addEventListener("click", (e) => {
    if (e.target === modal) {
      document.body.removeChild(modal);
    }
  });
}

// Update results count
function updateResultsCount() {
  const count = filteredAnimeList.length;
  let countDisplay = document.querySelector(".results-count");

  if (!countDisplay) {
    countDisplay = document.createElement("div");
    countDisplay.className = "results-count";
    document.querySelector(".section-header").appendChild(countDisplay);
  }

  countDisplay.textContent = `${count.toLocaleString()} anime found`;
}

// Loading indicator
function showLoading(show) {
  let loader = document.querySelector(".loading-indicator");

  if (show && !loader) {
    loader = document.createElement("div");
    loader.className = "loading-indicator";
    loader.innerHTML = `
            <div class="loader">
                <i class="fas fa-spinner fa-spin"></i>
                <p>Loading anime database...</p>
            </div>
        `;
    document.body.appendChild(loader);
  } else if (!show && loader) {
    document.body.removeChild(loader);
  }
}

// Sample data fallback
function getSampleData() {
  return [
    {
      id: 1,
      title: "Attack on Titan",
      englishTitle: "Attack on Titan",
      genre: "action",
      year: 2013,
      status: "completed",
      rating: 9.0,
      episodes: 75,
      type: "TV",
      image:
        "https://via.placeholder.com/250x350/0066cc/ffffff?text=Attack+on+Titan",
      studios: ["Madhouse"],
      tags: ["action", "drama", "military"],
      synonyms: ["Shingeki no Kyojin"],
      sources: ["https://myanimelist.net/anime/16498"],
    },
    {
      id: 2,
      title: "Demon Slayer",
      englishTitle: "Demon Slayer",
      genre: "action",
      year: 2019,
      status: "airing",
      rating: 8.7,
      episodes: 32,
      type: "TV",
      image:
        "https://via.placeholder.com/250x350/cc6600/ffffff?text=Demon+Slayer",
      studios: ["Ufotable"],
      tags: ["action", "supernatural"],
      synonyms: ["Kimetsu no Yaiba"],
      sources: ["https://myanimelist.net/anime/38000"],
    },
  ];
}
