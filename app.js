const SHEET_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vTGgo9-YNIHJ_Wf9RXMtRBMu3cvBSo4mo1kW42kh5fjDz5TsGTaMviOAh9YdSA0pMjnLyeCNav1e6yk/pub?output=csv';

let allReviews = [];

window.addEventListener('DOMContentLoaded', () => {
  setupFilters();
  loadReviews();
});

async function loadReviews() {
  try {
    const response = await fetch(SHEET_URL);
    const csvText = await response.text();
    // Reverse so newest Google Form submissions appear first
    allReviews = parseCSV(csvText)
      .filter(r => r['Review Text'] || r['Rating'])
      .reverse();

    updateStats(allReviews);
    displayReviews(allReviews);
  } catch (error) {
    console.error('Error fetching sheet:', error);
    document.getElementById('reviews-container').innerHTML = `
      <div class="empty-state">Unable to load reviews right now. Please try refreshing the page.</div>
    `;
  }
}

// RFC-compliant CSV parser that safely handles commas and quotes inside review text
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

function displayReviews(reviews) {
  const container = document.getElementById('reviews-container');
  container.innerHTML = '';

  if (reviews.length === 0) {
    container.innerHTML = `<div class="empty-state">No reviews match this filter yet.</div>`;
    return;
  }

  reviews.forEach(review => {
    const rating = Math.min(5, Math.max(0, parseInt(review['Rating'], 10) || 0));
    const name = review['Name']?.trim() || 'Cafe Guest';
    const text = review['Review Text']?.trim() || 'No written comment provided.';
    const initials = getInitials(name);

    const card = document.createElement('article');
    card.className = 'review-card';

    // Build header safely with DOM methods to prevent XSS
    const header = document.createElement('div');
    header.className = 'card-header';

    const avatar = document.createElement('div');
    avatar.className = 'avatar';
    avatar.textContent = initials;

    const meta = document.createElement('div');
    meta.className = 'reviewer-meta';

    const title = document.createElement('h3');
    title.textContent = name;

    const stars = document.createElement('div');
    stars.className = 'star-rating';
    stars.setAttribute('aria-label', `${rating} out of 5 stars`);
    for (let i = 1; i <= 5; i++) {
      const star = document.createElement('span');
      star.className = i <= rating ? 'star filled' : 'star empty';
      star.textContent = '★';
      stars.appendChild(star);
    }

    meta.append(title, stars);
    header.append(avatar, meta);

    const body = document.createElement('p');
    body.className = 'review-text';
    body.textContent = text;

    card.append(header, body);
    container.appendChild(card);
  });
}

function getInitials(name) {
  const parts = name.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function setupFilters() {
  const buttons = document.querySelectorAll('.filter-btn');
  buttons.forEach(btn => {
    btn.addEventListener('click', () => {
      buttons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      const filter = btn.dataset.rating;
      if (filter === 'all') {
        displayReviews(allReviews);
      } else if (filter === '3') {
        displayReviews(allReviews.filter(r => parseInt(r['Rating'], 10) <= 3));
      } else {
        displayReviews(allReviews.filter(r => parseInt(r['Rating'], 10) === parseInt(filter, 10)));
      }
    });
  });
}
