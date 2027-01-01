#!/usr/bin/env python3
import os
import csv
import urllib.request
import json
import time

# DUKES Table 5.12.A: Great Britain plant installed transmission wind capacity (MW) by year
# This represents onshore + offshore transmission-connected wind capacity.
TRANSMISSION_WIND_CAPACITY = {
    2012: 4690.26,
    2013: 5415.01,
    2014: 6601.27,
    2015: 7323.86,
    2016: 8246.23,
    2017: 10797.53,
    2018: 12518.59,
    2019: 14755.76,
    2020: 15194.18,
    2021: 16146.88,
    2022: 18899.73,
    2023: 20170.03,
    2024: 22241.58,
    2025: 22903.38
}

CACHE_DIR = "/tmp/wind_vs_gas_cache"
os.makedirs(CACHE_DIR, exist_ok=True)

GEN_MIX_URL = "https://api.neso.energy/dataset/88313ae5-94e4-4ddc-a790-593554d8c6b9/resource/f93d1835-75bc-43e5-84ad-12472b180a98/download/df_fuel_ckan.csv"
DEMAND_INFO_URL = "https://api.neso.energy/api/3/action/datapackage_show?id=historic-demand-data"

def download_file(url, filename, desc):
    filepath = os.path.join(CACHE_DIR, filename)
    if os.path.exists(filepath):
        print(f"Using cached {desc} from {filepath}")
        return filepath
    
    print(f"Downloading {desc} from {url}...")
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
    
    retry_count = 3
    for attempt in range(retry_count):
        try:
            with urllib.request.urlopen(req) as response:
                with open(filepath, 'wb') as f:
                    f.write(response.read())
            print(f"Successfully downloaded {desc} to {filepath}")
            return filepath
        except Exception as e:
            print(f"Attempt {attempt + 1} failed to download {desc}: {e}")
            if attempt < retry_count - 1:
                time.sleep(2 ** attempt)
            else:
                raise

def get_demand_urls():
    print("Fetching NESO Historic Demand Data dataset information...")
    req = urllib.request.Request(DEMAND_INFO_URL, headers={'User-Agent': 'Mozilla/5.0'})
    with urllib.request.urlopen(req) as response:
        data = json.loads(response.read().decode())
        resources = data['result']['resources']
        urls = {}
        for r in resources:
            name = r['name']
            if name.startswith('historic_demand_data_'):
                try:
                    year = int(name.replace('historic_demand_data_', ''))
                    urls[year] = r['path']
                except ValueError:
                    pass
        return urls

def safe_float(val, fallback=0.0):
    if not val:
        return fallback
    try:
        return float(val)
    except ValueError:
        return fallback

def process_year(year, mix_rows, dem_filepath):
    print(f"Processing data for year {year}...")
    
    with open(dem_filepath, 'r', encoding='utf-8') as f:
        dem_reader = csv.DictReader(f)
        dem_rows = list(dem_reader)
    
    if len(mix_rows) != len(dem_rows):
        print(f"Warning: Row counts mismatch for year {year}. Mix: {len(mix_rows)}, Demand: {len(dem_rows)}. Merging by alignment.")
    
    # We will step through the rows, group every 2 rows into 1 hour.
    # Total hours: len(dem_rows) // 2
    n_hours = len(dem_rows) // 2
    
    demand_arr = []
    wind_cf_arr = []
    
    tx_cap_MW = TRANSMISSION_WIND_CAPACITY.get(year, 0.0)
    if tx_cap_MW == 0.0:
        print(f"Warning: No transmission wind capacity found for year {year}! Using 0.0.")
    
    last_demand = 25.0 # sensible default
    last_cf = 0.2
    
    for h in range(n_hours):
        # Index of the two half-hours
        idx1 = 2 * h
        idx2 = 2 * h + 1
        
        # Get rows
        m1, m2 = mix_rows[idx1], mix_rows[idx2]
        d1, d2 = dem_rows[idx1], dem_rows[idx2]
        
        # Extract transmission wind generation (MW)
        tx_wind_1 = safe_float(m1.get('WIND'), 0.0)
        tx_wind_2 = safe_float(m2.get('WIND'), 0.0)
        
        # Extract embedded wind generation (MW)
        emb_wind_1 = safe_float(d1.get('EMBEDDED_WIND_GENERATION'), 0.0)
        emb_wind_2 = safe_float(d2.get('EMBEDDED_WIND_GENERATION'), 0.0)
        
        # Extract embedded wind capacity (MW)
        emb_cap_1 = safe_float(d1.get('EMBEDDED_WIND_CAPACITY'), 0.0)
        emb_cap_2 = safe_float(d2.get('EMBEDDED_WIND_CAPACITY'), 0.0)
        
        # National Demand (MW)
        nd_1 = safe_float(d1.get('ND'), 0.0)
        nd_2 = safe_float(d2.get('ND'), 0.0)
        
        # Compute hourly values
        # Wind generation GW (avg of two half-hours)
        wind_gen_GW = ((tx_wind_1 + emb_wind_1) + (tx_wind_2 + emb_wind_2)) / 2.0 / 1000.0
        
        # Total installed wind capacity GW
        total_cap_GW = (tx_cap_MW + (emb_cap_1 + emb_cap_2) / 2.0) / 1000.0
        
        # Wind Capacity Factor
        if total_cap_GW > 0:
            cf = wind_gen_GW / total_cap_GW
        else:
            cf = 0.0
        cf = max(0.0, min(1.0, cf)) # clamp to [0, 1]
        
        # Demand GW (National Demand + Embedded Wind Generation)
        demand_GW = ((nd_1 + emb_wind_1) + (nd_2 + emb_wind_2)) / 2.0 / 1000.0
        
        # Edge case: if values are 0 due to some bad records, fallback to previous
        if demand_GW <= 0:
            demand_GW = last_demand
        else:
            last_demand = demand_GW
            
        if cf == 0.0 and wind_gen_GW == 0.0 and total_cap_GW == 0.0:
            cf = last_cf
        else:
            last_cf = cf
            
        demand_arr.append(demand_GW)
        wind_cf_arr.append(cf)
        
    print(f"Year {year} complete: {len(demand_arr)} hours. Avg demand: {sum(demand_arr)/len(demand_arr):.2f} GW, Avg CF: {sum(wind_cf_arr)/len(wind_cf_arr)*100:.1f}%")
    return demand_arr, wind_cf_arr

def main():
    print("Starting UK Grid Data Processing Pipeline...")
    
    # Step 1: Download the Master Fuel Generation Mix CSV
    mix_filepath = download_file(GEN_MIX_URL, "df_fuel_ckan.csv", "Master Generation Mix CSV")
    
    # Step 2: Fetch the historic demand data download URLs
    demand_urls = get_demand_urls()
    
    # Step 3: Parse the generation mix file and index rows by year
    print("Indexing master generation mix rows by year...")
    mix_by_year = {}
    with open(mix_filepath, 'r', encoding='utf-8') as f:
        reader = csv.DictReader(f)
        for row in reader:
            dt_str = row['DATETIME']
            year = int(dt_str[:4])
            if 2012 <= year <= 2025:
                if year not in mix_by_year:
                    mix_by_year[year] = []
                mix_by_year[year].append(row)
                
    # Step 4: Process each year
    final_data = {}
    for year in range(2012, 2026):
        if year not in demand_urls:
            print(f"Warning: No demand URL found for year {year}, skipping.")
            continue
        if year not in mix_by_year:
            print(f"Warning: No generation mix data found for year {year}, skipping.")
            continue
            
        # Download the demand CSV
        dem_url = demand_urls[year]
        dem_filepath = download_file(dem_url, f"demanddata_{year}.csv", f"Demand CSV for {year}")
        
        # Process the data
        demand_arr, wind_cf_arr = process_year(year, mix_by_year[year], dem_filepath)
        
        # Scale values to keep file size small
        # Demand: scaled to integer MW (rounded to 1 decimal place equivalent as integer, or just rounded to kW / 3 decimals * 1000)
        # Let's scale demand GW by 1000 (convert to MW as integers)
        demand_scaled = [int(round(d * 1000)) for d in demand_arr]
        # Capacity factor: scaled by 10000 (so 45.23% is 4523 as integer)
        wind_cf_scaled = [int(round(w * 10000)) for w in wind_cf_arr]
        
        final_data[str(year)] = {
            "demand": demand_scaled,
            "wind_cf": wind_cf_scaled
        }
        
    # Step 5: Save processed data
    output_dir = os.path.join("/agent/repos/wind-vs-gas", "data")
    os.makedirs(output_dir, exist_ok=True)
    output_path = os.path.join(output_dir, "uk_data.json")
    
    print(f"Saving compiled data to {output_path}...")
    with open(output_path, 'w', encoding='utf-8') as f:
        # Save compactly by omitting spaces
        json.dump(final_data, f, separators=(',', ':'))
        
    print(f"Data pipeline finished! Output size: {os.path.getsize(output_path) / 1024 / 1024:.2f} MB")

if __name__ == "__main__":
    main()
