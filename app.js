// PM Job Board Frontend Application Logic

// State Variables
let jobs = [];
let filteredJobs = [];
let bookmarkedJobLinks = [];
let currentPage = 1;
const pageSize = 12;
let activeJob = null;
let currentJobTypeFilter = 'all'; // 'all', 'jobs', 'internships'

// SVG Icons as reusable strings
const icons = {
  bookmark: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="feather feather-bookmark"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"></path></svg>',
  location: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="feather feather-map-pin"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"></path><circle cx="12" cy="10" r="3"></circle></svg>',
  experience: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="feather feather-briefcase"><path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path><rect width="20" height="14" x="2" y="6" rx="2"></rect></svg>',
  externalLink: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="width: 14px; height: 14px;"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14 21 3"></path></svg>'
};

// DOM Elements
const jobsContainer = document.getElementById('jobsContainer');
const searchInput = document.getElementById('searchInput');
const expSelect = document.getElementById('expSelect');
const regionSelect = document.getElementById('regionSelect');
const clearFiltersBtn = document.getElementById('clearFiltersBtn');
const feedCount = document.getElementById('feedCount');
const loadMoreBtn = document.getElementById('loadMoreBtn');
const savedJobsContainer = document.getElementById('savedJobsContainer');

// Stats Counters
const statTotalJobs = document.getElementById('statTotalJobs');
const statRemoteJobs = document.getElementById('statRemoteJobs');
const statInternships = document.getElementById('statInternships');

// Job Type Toggle Buttons
const toggleAll = document.getElementById('toggleAll');
const toggleJobs = document.getElementById('toggleJobs');
const toggleInternships = document.getElementById('toggleInternships');

// Drawer Elements
const jobDrawer = document.getElementById('jobDrawer');
const drawerBackdrop = document.getElementById('drawerBackdrop');
const drawerCloseBtn = document.getElementById('drawerCloseBtn');
const drawerTitle = document.getElementById('drawerTitle');
const drawerCompany = document.getElementById('drawerCompany');
const drawerLocation = document.getElementById('drawerLocation');
const drawerExperience = document.getElementById('drawerExperience');
const drawerCitationLink = document.getElementById('drawerCitationLink');
const drawerApplyBtn = document.getElementById('drawerApplyBtn');
const drawerBookmarkBtn = document.getElementById('drawerBookmarkBtn');

// Modal Elements
const postJobBtn = document.getElementById('postJobBtn');
const postJobModal = document.getElementById('postJobModal');
const postJobModalBackdrop = document.getElementById('postJobModalBackdrop');
const modalCloseBtn = document.getElementById('modalCloseBtn');
const modalCancelBtn = document.getElementById('modalCancelBtn');
const postJobForm = document.getElementById('postJobForm');
const successBanner = document.getElementById('successBanner');

// Theme Switcher Elements
const themeToggleBtn = document.getElementById('themeToggleBtn');
const themeIconSun = document.getElementById('themeIconSun');
const themeIconMoon = document.getElementById('themeIconMoon');

// Initialize application
window.addEventListener('DOMContentLoaded', async () => {
  setupEventListeners();
  loadThemePreference();
  loadSavedBookmarks();
  await fetchJobsDatabase();
});

// Setup All Interactive Listeners
function setupEventListeners() {
  // Filters and Search
  searchInput.addEventListener('input', () => handleFilterChange());
  expSelect.addEventListener('change', () => handleFilterChange());
  regionSelect.addEventListener('change', () => handleFilterChange());
  clearFiltersBtn.addEventListener('click', () => resetFilters());
  
  // Job Type Toggles
  toggleAll.addEventListener('click', () => selectJobType('all'));
  toggleJobs.addEventListener('click', () => selectJobType('jobs'));
  toggleInternships.addEventListener('click', () => selectJobType('internships'));
  
  // Load More Button
  loadMoreBtn.addEventListener('click', () => {
    currentPage++;
    renderJobsFeed(true);
  });
  
  // Side Drawer events
  drawerCloseBtn.addEventListener('click', closeDrawer);
  drawerBackdrop.addEventListener('click', closeDrawer);
  drawerBookmarkBtn.addEventListener('click', () => toggleBookmarkActiveJob());
  
  // Modal events
  postJobBtn.addEventListener('click', openModal);
  modalCloseBtn.addEventListener('click', closeModal);
  modalCancelBtn.addEventListener('click', closeModal);
  postJobModalBackdrop.addEventListener('click', (e) => {
    if (e.target === postJobModalBackdrop) closeModal();
  });
  postJobForm.addEventListener('submit', handleJobSubmission);
  
  // Theme toggle
  themeToggleBtn.addEventListener('click', toggleTheme);
}

// Fetch Unified JSON database
async function fetchJobsDatabase() {
  try {
    const response = await fetch('jobs.json');
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    jobs = await response.json();
    filteredJobs = [...jobs];
    
    updateStatsRibbon();
    applyFilters();
  } catch (error) {
    console.error('Failed to fetch jobs database:', error);
    jobsContainer.innerHTML = `
      <div class="empty-state">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="red" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width: 48px; height: 48px;">
          <circle cx="12" cy="12" r="10"></circle>
          <line x1="12" y1="8" x2="12" y2="12"></line>
          <line x1="12" y1="16" x2="12.01" y2="16"></line>
        </svg>
        <p>Failed to load jobs database. Please check if jobs.json was generated successfully.</p>
      </div>
    `;
  }
}

// Update Top Counters
function updateStatsRibbon() {
  statTotalJobs.textContent = jobs.length;
  
  const remoteCount = jobs.filter(j => 
    j.location.toLowerCase().includes('remote') || 
    j.location.toLowerCase().includes('anywhere')
  ).length;
  statRemoteJobs.textContent = remoteCount;
  
  const internCount = jobs.filter(j => j.isInternship).length;
  statInternships.textContent = internCount;
}

// Render Job listings
function renderJobsFeed(appendMode = false) {
  if (!appendMode) {
    jobsContainer.innerHTML = '';
    currentPage = 1;
  }
  
  const start = (currentPage - 1) * pageSize;
  const end = currentPage * pageSize;
  const pageJobs = filteredJobs.slice(start, end);
  
  if (filteredJobs.length === 0) {
    jobsContainer.innerHTML = `
      <div class="empty-state">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="11" cy="11" r="8"></circle>
          <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
        </svg>
        <p>No listings matched your criteria. Try adjusting your search query or location filters.</p>
      </div>
    `;
    loadMoreBtn.style.display = 'none';
    feedCount.textContent = '0 jobs found';
    return;
  }
  
  feedCount.textContent = `${filteredJobs.length} ${filteredJobs.length === 1 ? 'job' : 'jobs'} found`;
  
  pageJobs.forEach(job => {
    const isBookmarked = bookmarkedJobLinks.includes(job.link);
    const card = document.createElement('div');
    card.className = 'job-card';
    
    // Add custom experience classes for badge color
    let expClass = 'experience-badge';
    const lowerExp = job.experience.toLowerCase();
    if (lowerExp.includes('senior')) expClass += ' exp-senior';
    else if (lowerExp.includes('staff') || lowerExp.includes('principal') || lowerExp.includes('director')) expClass += ' exp-staff';
    else if (lowerExp.includes('intern')) expClass += ' exp-intern';
    
    card.innerHTML = `
      <div class="job-card-main">
        <div class="job-meta-top">
          <span class="job-company">${escapeHTML(job.company)}</span>
          <span class="job-type-badge ${job.isInternship ? 'badge-internship' : 'badge-job'}">
            ${job.isInternship ? 'Internship' : 'Full-Time'}
          </span>
        </div>
        <h3 class="job-title">${escapeHTML(job.title)}</h3>
        <div class="job-meta-bottom">
          <span class="meta-icon-text">
            ${icons.location}
            ${escapeHTML(job.location)}
          </span>
          <span class="${expClass}">${escapeHTML(job.experience)}</span>
        </div>
      </div>
      <div class="job-card-actions">
        <button class="btn-icon bookmark-btn ${isBookmarked ? 'active' : ''}" aria-label="Bookmark job" onclick="toggleBookmark(event, '${escapeJS(job.link)}')">
          ${icons.bookmark}
        </button>
        <button class="btn btn-secondary" style="padding: 6px 12px; font-size: 0.75rem;">View</button>
      </div>
    `;
    
    // Clicking anywhere else on card opens drawer
    card.addEventListener('click', (e) => {
      if (!e.target.closest('.bookmark-btn')) {
        openDrawer(job);
      }
    });
    
    jobsContainer.appendChild(card);
  });
  
  // Show or hide pagination
  if (end < filteredJobs.length) {
    loadMoreBtn.style.display = 'inline-flex';
  } else {
    loadMoreBtn.style.display = 'none';
  }
}

// Handle Filter Changes
function handleFilterChange() {
  applyFilters();
}

// Reset filters to defaults
function resetFilters() {
  searchInput.value = '';
  expSelect.value = 'all';
  regionSelect.value = 'all';
  currentJobTypeFilter = 'all';
  
  // Reset toggle UI
  toggleAll.classList.add('active');
  toggleJobs.classList.remove('active');
  toggleInternships.classList.remove('active');
  
  applyFilters();
}

// Job Type Selection
function selectJobType(type) {
  currentJobTypeFilter = type;
  
  // Update toggle active states
  toggleAll.classList.toggle('active', type === 'all');
  toggleJobs.classList.toggle('active', type === 'jobs');
  toggleInternships.classList.toggle('active', type === 'internships');
  
  applyFilters();
}

// Global Filtering Core
function applyFilters() {
  const query = searchInput.value.toLowerCase().trim();
  const expType = expSelect.value;
  const regionType = regionSelect.value;
  
  // Show Clear Filters button if any filters are dirty
  const isDirty = query !== '' || expType !== 'all' || regionType !== 'all' || currentJobTypeFilter !== 'all';
  clearFiltersBtn.style.display = isDirty ? 'inline-block' : 'none';
  
  filteredJobs = jobs.filter(job => {
    // 1. Search Query Match
    if (query) {
      const titleMatch = job.title.toLowerCase().includes(query);
      const companyMatch = job.company.toLowerCase().includes(query);
      const locMatch = job.location.toLowerCase().includes(query);
      const expMatch = job.experience.toLowerCase().includes(query);
      
      if (!titleMatch && !companyMatch && !locMatch && !expMatch) {
        return false;
      }
    }
    
    // 2. Job Type Match
    if (currentJobTypeFilter === 'jobs' && job.isInternship) return false;
    if (currentJobTypeFilter === 'internships' && !job.isInternship) return false;
    
    // 3. Experience Match
    if (expType !== 'all') {
      const exp = job.experience.toLowerCase();
      const isIntern = job.isInternship;
      
      if (expType === 'internship') {
        if (!isIntern && !exp.includes('intern')) return false;
      } else if (expType === 'entry') {
        // Entry/Mid Level: Not Senior/Staff/Principal/Director
        if (isIntern || exp.includes('senior') || exp.includes('staff') || exp.includes('principal') || exp.includes('director') || exp.includes('10+') || exp.includes('9-') || exp.includes('8+')) return false;
      } else if (expType === 'senior') {
        // Senior Level
        if (!exp.includes('senior') && !exp.includes('sr.') && !exp.includes('5+') && !exp.includes('6+') && !exp.includes('7+') && !exp.includes('5-')) return false;
      } else if (expType === 'staff') {
        // Staff/Principal Level
        if (!exp.includes('staff') && !exp.includes('principal') && !exp.includes('8+') && !exp.includes('10+') && !exp.includes('9-15')) return false;
      } else if (expType === 'director') {
        // Director Level
        if (!exp.includes('director') && !exp.includes('chief') && !exp.includes('vp') && !exp.includes('vice president') && !exp.includes('13-23')) return false;
      }
    }
    
    // 4. Region Match
    if (regionType !== 'all') {
      const loc = job.location.toLowerCase();
      
      if (regionType === 'remote') {
        if (!loc.includes('remote') && !loc.includes('anywhere')) return false;
      } else if (regionType === 'usa') {
        if (!loc.includes('usa') && !loc.includes('united states') && !loc.includes('remote - usa') && !loc.includes(', ca') && !loc.includes(', ny') && !loc.includes(', tx') && !loc.includes(', fl') && !loc.includes(', wa')) return false;
      } else if (regionType === 'canada') {
        if (!loc.includes('canada') && !loc.includes('toronto') && !loc.includes('vancouver') && !loc.includes('montreal') && !loc.includes('ontario') && !loc.includes('quebec')) return false;
      } else if (regionType === 'india') {
        if (!loc.includes('india') && !loc.includes('bengaluru') && !loc.includes('pune') && !loc.includes('mumbai') && !loc.includes('chennai') && !loc.includes('hyderabad') && !loc.includes('gurugram')) return false;
      } else if (regionType === 'other') {
        // Exclude common regions
        const isCommon = loc.includes('usa') || loc.includes('united states') || loc.includes('canada') || loc.includes('toronto') || loc.includes('vancouver') || loc.includes('montreal') || loc.includes('india') || loc.includes('bengaluru') || loc.includes('mumbai');
        if (isCommon) return false;
      }
    }
    
    return true;
  });
  
  renderJobsFeed();
}

// Dynamic click handler from Trending search panel
window.applyTrendingSearch = function(searchTerm) {
  searchInput.value = searchTerm;
  applyFilters();
  searchInput.focus();
};

// Drawer Actions
function openDrawer(job) {
  activeJob = job;
  drawerTitle.textContent = job.title;
  drawerCompany.textContent = job.company;
  drawerLocation.textContent = job.location;
  drawerExperience.textContent = job.experience;
  
  // Citation setup
  const domainMatch = job.citation.match(/^https?:\/\/(?:www\.)?([^/]+)/i);
  const domainName = domainMatch ? domainMatch[1] : 'External Source';
  drawerCitationLink.href = job.citation;
  drawerCitationLink.innerHTML = `View original listing on ${escapeHTML(domainName)} ${icons.externalLink}`;
  
  drawerApplyBtn.href = job.link;
  
  // Custom mock description based on job criteria
  let mockDesc = `Excellent opportunity for a ${job.title} to join ${job.company} in a ${job.location} capacity. `;
  if (job.isInternship) {
    mockDesc += `As a Product Management Intern, you will work side-by-side with senior PM mentors, gather requirements, write specs, analyze metrics, and ship meaningful features. This is a cohort-based program designed to fast-track your PM career.`;
  } else {
    mockDesc += `We are looking for a collaborative Product Manager with a background in execution and strategy. You will own the core lifecycle, align closely with developers and product designers, define milestones, and deliver high-impact features.`;
  }
  document.getElementById('drawerDesc').textContent = mockDesc;
  
  // Set drawer bookmark button state
  const isBookmarked = bookmarkedJobLinks.includes(job.link);
  drawerBookmarkBtn.classList.toggle('active', isBookmarked);
  
  jobDrawer.classList.add('open');
  drawerBackdrop.classList.add('open');
}

function closeDrawer() {
  jobDrawer.classList.remove('open');
  drawerBackdrop.classList.remove('open');
  activeJob = null;
}

// Bookmark actions
window.toggleBookmark = function(event, jobLink) {
  event.stopPropagation(); // prevent opening drawer
  
  const index = bookmarkedJobLinks.indexOf(jobLink);
  if (index > -1) {
    bookmarkedJobLinks.splice(index, 1);
  } else {
    bookmarkedJobLinks.push(jobLink);
  }
  
  saveBookmarksToStorage();
  updateBookmarksUI();
  
  // Update card UI toggle
  if (event.currentTarget) {
    event.currentTarget.classList.toggle('active');
  }
  
  // If drawer is open with this job, update drawer bookmark active state
  if (activeJob && activeJob.link === jobLink) {
    drawerBookmarkBtn.classList.toggle('active', bookmarkedJobLinks.includes(jobLink));
  }
};

function toggleBookmarkActiveJob() {
  if (!activeJob) return;
  const link = activeJob.link;
  const index = bookmarkedJobLinks.indexOf(link);
  
  if (index > -1) {
    bookmarkedJobLinks.splice(index, 1);
    drawerBookmarkBtn.classList.remove('active');
  } else {
    bookmarkedJobLinks.push(link);
    drawerBookmarkBtn.classList.add('active');
  }
  
  saveBookmarksToStorage();
  updateBookmarksUI();
  
  // Re-render feed to reflect card changes
  renderJobsFeed(true);
}

function updateBookmarksUI() {
  savedJobsContainer.innerHTML = '';
  
  const bookmarkedJobs = jobs.filter(j => bookmarkedJobLinks.includes(j.link));
  
  if (bookmarkedJobs.length === 0) {
    savedJobsContainer.innerHTML = `<p class="empty-state" style="padding: 10px 0; font-size: 0.8rem;">No saved jobs yet. Click the bookmark icon on any job card to save.</p>`;
    return;
  }
  
  bookmarkedJobs.forEach(job => {
    const item = document.createElement('div');
    item.className = 'saved-job-item';
    
    item.innerHTML = `
      <div class="saved-job-details" onclick="viewSavedJobDirectly('${escapeJS(job.link)}')">
        <div class="saved-job-title">${escapeHTML(job.title)}</div>
        <div class="saved-job-company">${escapeHTML(job.company)}</div>
      </div>
      <button class="saved-job-remove" onclick="removeBookmarkDirectly(event, '${escapeJS(job.link)}')">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width: 14px; height: 14px;"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
      </button>
    `;
    savedJobsContainer.appendChild(item);
  });
}

window.viewSavedJobDirectly = function(jobLink) {
  const job = jobs.find(j => j.link === jobLink);
  if (job) {
    openDrawer(job);
  }
};

window.removeBookmarkDirectly = function(event, jobLink) {
  event.stopPropagation();
  const index = bookmarkedJobLinks.indexOf(jobLink);
  if (index > -1) {
    bookmarkedJobLinks.splice(index, 1);
  }
  saveBookmarksToStorage();
  updateBookmarksUI();
  
  // Update matching card UI if present
  applyFilters();
};

function saveBookmarksToStorage() {
  localStorage.setItem('pm_bookmarks', JSON.stringify(bookmarkedJobLinks));
}

function loadSavedBookmarks() {
  const saved = localStorage.getItem('pm_bookmarks');
  if (saved) {
    try {
      bookmarkedJobLinks = JSON.parse(saved);
      updateBookmarksUI();
    } catch (e) {
      console.warn('Error reading bookmarks from storage:', e);
    }
  }
}

// Modal Form Posting Actions
function openModal() {
  successBanner.style.display = 'none';
  postJobForm.reset();
  postJobModalBackdrop.classList.add('open');
}

function closeModal() {
  postJobModalBackdrop.classList.remove('open');
}

function handleJobSubmission(e) {
  e.preventDefault();
  
  const title = document.getElementById('jobTitleInput').value.trim();
  const company = document.getElementById('jobCompanyInput').value.trim();
  const location = document.getElementById('jobLocationInput').value.trim();
  const experience = document.getElementById('jobExpInput').value;
  const jobType = document.getElementById('jobTypeInput').value;
  const link = document.getElementById('jobLinkInput').value.trim();
  
  if (!title || !company || !location || !link) return;
  
  const newJob = {
    title,
    company,
    location,
    experience,
    link,
    citation: link,
    isInternship: (jobType === 'internship' || experience === 'Internship')
  };
  
  // Prepend to active jobs lists
  jobs.unshift(newJob);
  
  // Trigger checkmark success animation
  successBanner.style.display = 'flex';
  
  // Update ribbon counters
  updateStatsRibbon();
  
  // Re-run filter and draw
  applyFilters();
  
  // Close modal after delay
  setTimeout(() => {
    closeModal();
  }, 2000);
}

// Theme Switcher core logic
function toggleTheme() {
  const currentTheme = document.documentElement.getAttribute('data-theme');
  const targetTheme = currentTheme === 'dark' ? 'light' : 'dark';
  
  document.documentElement.setAttribute('data-theme', targetTheme);
  localStorage.setItem('pm_theme', targetTheme);
  
  // Toggle icon display
  themeIconSun.style.display = targetTheme === 'light' ? 'none' : 'block';
  themeIconMoon.style.display = targetTheme === 'light' ? 'block' : 'none';
}

function loadThemePreference() {
  const localTheme = localStorage.getItem('pm_theme');
  if (localTheme) {
    document.documentElement.setAttribute('data-theme', localTheme);
    themeIconSun.style.display = localTheme === 'light' ? 'none' : 'block';
    themeIconMoon.style.display = localTheme === 'light' ? 'block' : 'none';
  }
}

// Helper sanitization functions
function escapeHTML(str) {
  if (!str) return '';
  return str.replace(/[&<>'"]/g, 
    tag => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;'
    }[tag] || tag)
  );
}

function escapeJS(str) {
  if (!str) return '';
  return str.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/"/g, '\\"');
}
