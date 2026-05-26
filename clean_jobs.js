const fs = require('fs');
const path = require('path');

// File paths
const files = [
  'extract-data-2026-05-24 (1).json',
  'extract-data-2026-05-24 (2).json',
  'extract-data-2026-05-24.json'
];

const workspaceDir = __dirname;

// Helper to check if string contains markdown or HTML elements
function containsGarbage(str) {
  if (!str) return true;
  const lower = str.toLowerCase();
  if (lower.includes('skip to main content')) return true;
  if (lower.includes('upload your cv')) return true;
  if (lower.includes('view similar jobs')) return true;
  if (lower.includes('questions & answers')) return true;
  if (lower.includes('salaries in')) return true;
  if (lower.includes('career/product-manager/salaries')) return true;
  if (lower.includes('edit location input')) return true;
  if (lower.includes('sort by:')) return true;
  if (lower.includes('| --- |')) return true;
  if (lower.trim() === 'date') return true;
  if (lower.trim() === '&nbsp;') return true;
  if (lower.trim() === '---') return true;
  if (lower.trim() === '|') return true;
  return false;
}

// Map of URL patterns to Company Names (for Naukri and other sites where company parser failed)
const companyUrlMap = [
  { pattern: /airtel/i, name: 'Airtel' },
  { pattern: /icici-prudential/i, name: 'ICICI Prudential Life' },
  { pattern: /jsw-steel/i, name: 'JSW Steel' },
  { pattern: /til-healthcare/i, name: 'TIL Healthcare' },
  { pattern: /turno/i, name: 'Turno' },
  { pattern: /embark/i, name: 'Embark' },
  { pattern: /deloitte/i, name: 'Deloitte' },
  { pattern: /boku/i, name: 'Boku' },
  { pattern: /cognizant/i, name: 'Cognizant' },
  { pattern: /dmacq-software/i, name: 'DMACQ Software' },
  { pattern: /wells-fargo/i, name: 'Wells Fargo' },
  { pattern: /icertis/i, name: 'Icertis' },
  { pattern: /visa-consolidated/i, name: 'Visa' },
  { pattern: /aspire-impact/i, name: 'Aspire Impact' },
  { pattern: /avant-garde/i, name: 'Avant Garde' },
  { pattern: /talent-pursuits/i, name: 'Talent Pursuits' },
  { pattern: /xllent-corporate/i, name: 'Xllent Corporate Services' },
  { pattern: /mango-sciencies/i, name: 'Mango Sciences' },
  { pattern: /swiggy/i, name: 'Swiggy' },
  { pattern: /delphic-global/i, name: 'Delphic Global' },
  { pattern: /kuhoo/i, name: 'Kuhoo Finance' },
  { pattern: /tataconsultancy/i, name: 'Tata Consultancy Services' },
  { pattern: /infotech/i, name: 'InfoTech' },
  { pattern: /accenture/i, name: 'Accenture' },
  { pattern: /techmahindra/i, name: 'Tech Mahindra' },
  { pattern: /capgemini/i, name: 'Capgemini' },
  { pattern: /wipro/i, name: 'Wipro' },
  { pattern: /infosys/i, name: 'Infosys' },
  { pattern: /hcltech/i, name: 'HCL Technologies' }
];

function cleanString(str) {
  if (!str) return '';
  return str
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanMarkdownLinks(str) {
  if (!str) return '';
  // Remove markdown links like [date](url) or similar
  let cleaned = str.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
  // Remove markdown headers/formatting
  cleaned = cleaned.replace(/#+\s*/g, '').replace(/\*+/g, '').replace(/_+/g, '');
  // Remove HTML tags
  cleaned = cleaned.replace(/<[^>]*>/g, ' ');
  return cleanString(cleaned);
}

function normalizeLocation(loc) {
  if (!loc) return 'Remote / Global';
  let cleaned = cleanMarkdownLinks(loc);
  
  // If it's just garbage, return default
  if (cleaned.toLowerCase().includes('sort by') || cleaned.toLowerCase().includes('edit location')) {
    return 'Remote / Global';
  }
  
  // Map standard regions
  const lower = cleaned.toLowerCase();
  if (lower === 'india' || lower.endsWith(', india')) {
    return cleaned;
  }
  if (lower === 'usa' || lower === 'united states' || lower.includes('remote - usa') || lower.includes('remote - u.s.') || lower.includes('remote - us')) {
    if (lower.includes('remote')) return 'Remote - USA';
    return 'USA';
  }
  if (lower === 'canada' || lower.endsWith(', canada') || lower.includes('remote - canada')) {
    if (lower.includes('remote')) return 'Remote - Canada';
    return cleaned;
  }
  
  return cleaned;
}

function normalizeExperience(exp) {
  if (!exp) return 'Not Specified';
  const cleaned = cleanString(exp);
  const lower = cleaned.toLowerCase();
  
  if (lower.includes('not specified') || lower.includes('not spec')) {
    return 'Not Specified';
  }
  if (lower.includes('intern') || lower.includes('co-op')) {
    return 'Internship';
  }
  if (lower.includes('staff level') || lower.includes('staff')) {
    return 'Staff Level';
  }
  if (lower.includes('senior level') || lower.includes('senior') || lower.includes('sr.')) {
    return 'Senior Level';
  }
  if (lower.includes('principal level') || lower.includes('principal')) {
    return 'Principal Level';
  }
  if (lower.includes('director')) {
    return 'Director Level';
  }
  if (lower.includes('mid-level') || lower.includes('pm ii')) {
    return 'Mid Level';
  }
  
  return cleaned;
}

function run() {
  console.log('Starting data sanitization...');
  
  let allJobs = [];
  let allInternships = [];

  files.forEach(fileName => {
    const filePath = path.join(workspaceDir, fileName);
    if (!fs.existsSync(filePath)) {
      console.warn(`File not found: ${filePath}`);
      return;
    }
    
    console.log(`Reading ${fileName}...`);
    const content = fs.readFileSync(filePath, 'utf8');
    let data;
    try {
      data = JSON.parse(content);
    } catch (e) {
      console.error(`Error parsing JSON in ${fileName}:`, e.message);
      return;
    }

    // Process regular jobs
    if (Array.isArray(data.product_management_jobs)) {
      data.product_management_jobs.forEach(job => {
        let title = cleanString(job.title);
        let company = cleanString(job.company);
        let location = normalizeLocation(job.location);
        let exp = normalizeExperience(job.years_of_experience);
        let link = cleanString(job.application_link);
        let citation = cleanString(job.title_citation || job.application_link_citation || link);

        // Attempt to clean company if Unknown
        if (company.toLowerCase() === 'unknown' || company === '' || company === 'Unknown Company') {
          for (let map of companyUrlMap) {
            if (map.pattern.test(citation)) {
              company = map.name;
              break;
            }
          }
        }

        // Final validity checks
        if (containsGarbage(title) || containsGarbage(company) || containsGarbage(location) || !link) {
          return; // skip garbage records
        }

        allJobs.push({
          title,
          company,
          location,
          experience: exp,
          link,
          citation,
          isInternship: false
        });
      });
    }

    // Process internships
    if (Array.isArray(data.pm_internships)) {
      data.pm_internships.forEach(job => {
        let title = cleanString(job.title);
        let company = cleanString(job.company);
        let location = normalizeLocation(job.location);
        let exp = 'Internship';
        let link = cleanString(job.application_link);
        let citation = cleanString(job.title_citation || job.application_link_citation || link);

        if (company.toLowerCase() === 'unknown' || company === '' || company === 'Unknown Company') {
          for (let map of companyUrlMap) {
            if (map.pattern.test(citation)) {
              company = map.name;
              break;
            }
          }
        }

        if (containsGarbage(title) || containsGarbage(company) || containsGarbage(location) || !link) {
          return; // skip
        }

        allInternships.push({
          title,
          company,
          location,
          experience: exp,
          link,
          citation,
          isInternship: true
        });
      });
    }
  });

  // Combine lists
  const rawList = [...allJobs, ...allInternships];

  // Deduplicate by Title + Company + Location
  const seen = new Set();
  const dedupedList = [];

  rawList.forEach(job => {
    const key = `${job.title.toLowerCase().trim()}|${job.company.toLowerCase().trim()}|${job.location.toLowerCase().trim()}`;
    if (!seen.has(key)) {
      seen.add(key);
      dedupedList.push(job);
    }
  });

  console.log(`Total parsed jobs (deduplicated): ${dedupedList.length} (out of ${rawList.length} raw records)`);
  console.log(`- Regular Jobs: ${dedupedList.filter(j => !j.isInternship).length}`);
  console.log(`- Internships: ${dedupedList.filter(j => j.isInternship).length}`);

  // Write output file
  const outPath = path.join(workspaceDir, 'jobs.json');
  fs.writeFileSync(outPath, JSON.stringify(dedupedList, null, 2), 'utf8');
  console.log(`Saved sanitized database to ${outPath}`);
}

run();
