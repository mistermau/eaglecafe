const SHEET_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vTGgo9-YNIHJ_Wf9RXMtRBMu3cvBSo4mo1kW42kh5fjDz5TsGTaMviOAh9YdSA0pMjnLyeCNav1e6yk/pub?output=csv';

let allReviews = [];
let activeRatingFilter = 'all';
let searchQuery = '';

window.addEventListener('DOMContentLoaded', () => {
  setupControls();
  loadReviews();
});

async function loadReviews() {
  try {
    const response = await fetch(SHEET_URL);
    const csvText = await response.text();
    allReviews = parseCSV(csvText)
      .filter(r => r['Review Text'] || r['Rating'])
      .reverse();

    updateStats(allReviews);
    renderSpotlight(allReviews);
    applyFilters();
  } catch (error) {
    console.error('Error fetching sheet:', error);
    document.getElementById('reviews-container').innerHTML = `
      <div class="empty-state">Unable to load reviews right now. Please refresh the page.</div>
    `;
  }
}

function parseCSV(text) {
  const rows = [];
  let row = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const next = text[i + 1];

    if (char === '"' && inQuotes && next === '"') {
      current += '"';
      i++;
    } else if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      row.push(current.trim());
      current = '';
    } else if ((char === '\n' || (char === '\r' && next === '\n')) && !inQuotes) {
      if (char === '\r') i++;
      row.push(current.trim());
      if (row.some(cell => cell !== '')) rows.push(row);
      row = [];
      current = '';
    } else {
      current += char;
    }
  }
  if (current || row.length) {
    row.push(current.trim());
    if (row.some(cell => cell !== '')) rows.push(row);
  }

  const headers = rows.shift() || [];
  return rows.map(cells => {
    const entry = {};
    headers.forEach((header, idx) => {
      entry[header.trim()] = cells[idx] || '';
    });
    return entry;
  });
}

function updateStats(reviews) {
  const validRatings = reviews
    .map(r => parseInt(r['Rating'], 10))
    .filter(n => !isNaN(n) && n >= 1 && n <= 5);

  document.getElementById('total-reviews').textContent = reviews.length;

  if (validRatings.length > 0) {
    const sum = validRatings.reduce((acc, n) => acc + n, 0);
    const avg = (sum / validRatings.length).toFixed(1);
    document.getElementById('avg-rating').textContent = `${avg} ★`;
  }
}

function renderSpotlight(reviews) {
  const fiveStarReviews = reviews.filter(
    r => parseInt(r['Rating'], 10) === 5 && (r['Review Text'] || '').trim().length > 20
  );
  if (fiveStarReviews.length === 0) return;

  let index = 0;
  const showReview = (item, animate = true) => {
    const quoteEl = document.getElementById('spotlight-quote');
    const authorEl = document.querySelector('.spotlight-author');
    const name = item['Name']?.trim() || 'Cafe Guest';

    if (!animate) {
      quoteEl.textContent = `“${item['Review Text'].trim()}”`;
      document.getElementById('spotlight-name').textContent = name;
      document.getElementById('spotlight-avatar').textContent = getInitials(name);
      return;
    }

    quoteEl.classList.add('fading');
    authorEl.classList.add('fading');

    setTimeout(() => {
      quoteEl.textContent = `“${item['Review Text'].trim()}”`;
      document.getElementById('spotlight-name').textContent = name;
      document.getElementById('spotlight-avatar').textContent = getInitials(name);
      quoteEl.classList.remove('fading');
      authorEl.classList.remove('fading');
    }, 350);
  };

  showReview(fiveStarReviews[0], false);
  document.getElementById('spotlight-section').classList.remove('hidden');

  if (fiveStarReviews.length > 1) {
    setInterval(() => {
      index = (index + 1) % fiveStarReviews.length;
      showReview(fiveStarReviews[index], true);
    }, 10000);
  }
}

function applyFilters() {
  const filtered = allReviews.filter(review => {
    const rating = parseInt(review['Rating'], 10) || 0;
    const name = (review['Name'] || '').toLowerCase();
    const text = (review['Review Text'] || '').toLowerCase();

    const matchesRating =
      activeRatingFilter === 'all' ||
      (activeRatingFilter === '3' && rating <= 3) ||
      rating === parseInt(activeRatingFilter, 10);

    const matchesSearch =
      !searchQuery || name.includes(searchQuery) || text.includes(searchQuery);

    return matchesRating && matchesSearch;
  });

  displayReviews(filtered);
}

function displayReviews(reviews) {
  const container = document.getElementById('reviews-container');
  container.innerHTML = '';

  if (reviews.length === 0) {
    container.innerHTML = `<div class="empty-state">No reviews match your filter, because this is a 5 star cafe!</div>`;
    return;
  }

  reviews.forEach(review => {
    const rating = Math.min(5, Math.max(0, parseInt(review['Rating'], 10) || 0));
    const name = review['Name']?.trim() || 'Cafe Guest';
    const text = review['Review Text']?.trim() || 'Great visit!';

    const card = document.createElement('article');
    card.className = 'review-card';

    const body = document.createElement('p');
    body.className = 'review-text';
    body.textContent = text;

    const footer = document.createElement('div');
    footer.className = 'card-footer';

    const info = document.createElement('div');
    info.className = 'reviewer-info';

    const avatar = document.createElement('div');
    avatar.className = 'avatar';
    avatar.textContent = getInitials(name);

    const author = document.createElement('span');
    author.className = 'reviewer-name';
    author.textContent = name;

    info.append(avatar, author);

    const stars = document.createElement('div');
    stars.className = 'star-rating';
    for (let i = 1; i <= 5; i++) {
      const star = document.createElement('span');
      star.className = i <= rating ? 'star filled' : 'star empty';
      star.textContent = '★';
      stars.appendChild(star);
    }

    footer.append(info, stars);
    card.append(body, footer);
    container.appendChild(card);
  });
}

function getInitials(name) {
  const parts = name.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function setupControls() {
  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      activeRatingFilter = btn.dataset.rating;
      applyFilters();
    });
  });

  document.getElementById('search-input').addEventListener('input', e => {
    searchQuery = e.target.value.trim().toLowerCase();
    applyFilters();
  });
}
