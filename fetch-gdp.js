const fs = require('fs');
const path = require('path');

// Dynamically get previous year (e.g., 2024 for runs in 2025)
const currentYear = new Date().getFullYear();
const targetYear = currentYear - 1;
console.log(`Fetching GDP data for ${targetYear}...`);

// Helper to fetch JSON from World Bank API
async function fetchApi(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`API request failed: ${response.status}`);
  }
  const data = await response.json();
  return data;
}

// Step 1: Fetch all countries to filter valid ones (exclude aggregates and PSE)
async function getValidCountries() {
  const countryUrl = `https://api.worldbank.org/v2/country?format=json&per_page=500`;
  const [metadata, countries] = await fetchApi(countryUrl);
  
  const validCountries = {};
  countries.forEach(country => {
    const incomeLevel = country.incomeLevel;
    // Filter: Must have a non-aggregate income level (id like "HIC", not "NA" or empty)
    if (incomeLevel && incomeLevel.id && incomeLevel.id !== 'NA' && country.id !== 'PSE') {
      validCountries[country.id] = country.name;
    }
  });
  
  console.log(`Filtered to ${Object.keys(validCountries).length} valid countries (excluded Palestine and aggregates).`);
  return validCountries;
}

// Step 2: Fetch GDP data for the target year
async function getGdpData(validCountries) {
  const gdpUrl = `https://api.worldbank.org/v2/country/all/indicator/NY.GDP.MKTP.CD?date=${targetYear}&format=json&per_page=500`;
  const [metadata, gdpEntries] = await fetchApi(gdpUrl);
  
  const gdpMap = {};
  gdpEntries.forEach(entry => {
    if (entry.date === targetYear.toString() && validCountries[entry.countryiso3code]) {
      const countryName = validCountries[entry.countryiso3code];
      const gdpValue = entry.value; // Number (current USD)
      if (gdpValue && gdpValue > 0) { // Skip null/invalid values
        gdpMap[countryName] = { gdp: gdpValue.toString() }; // As string per your format
      }
    }
  });
  
  console.log(`Found GDP for ${Object.keys(gdpMap).length} countries.`);
  return gdpMap;
}

// Main execution
async function main() {
  try {
    const validCountries = await getValidCountries();
    const gdpData = await getGdpData(validCountries);
    
    // Write to gdp.json
    const outputPath = path.join(__dirname, 'gdp.json');
    const output = JSON.stringify(gdpData, null, 2);
    fs.writeFileSync(outputPath, output);
    console.log(`Wrote GDP data to gdp.json (year: ${targetYear})`);
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
}

main();
