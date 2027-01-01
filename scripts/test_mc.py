#!/usr/bin/env python3
import json
import numpy as np

# Load compiled data
with open('data/uk_data.json', 'r') as f:
    data = json.load(f)

# We will run the simulation with seed 42
# Mirroring Mulberry32 PRNG in Python
class Mulberry32:
    def __init__(self, seed):
        self.a = seed & 0xFFFFFFFF
    
    def next_val(self):
        self.a = (self.a + 0x6D2B79F5) & 0xFFFFFFFF
        t = self.a
        t = (t ^ (t >> 15)) * (t | 1)
        t = t & 0xFFFFFFFF
        t ^= (t + ((t ^ (t >> 7)) * (t | 61))) & 0xFFFFFFFF
        t = t & 0xFFFFFFFF
        val = ((t ^ (t >> 14)) & 0xFFFFFFFF) >> 0
        return val / 4294967296.0

def run_mc(target_wind_cap, year_sel='2022'):
    rand = Mulberry32(42)
    
    sys_avg_demand = 28.51
    sys_gas_cap = 40.0
    wind_capex = 80.0
    wind_var = 0.5
    gas_capex = 60.0
    gas_var = 9.0
    
    # Extract weeks
    block_pool = []
    
    if year_sel != 'Custom':
        # Selected year 2022
        yr_data = data[year_sel]
        demand_raw = np.array(yr_data['demand']) / 1000.0 # GW
        wind_cf_raw = np.array(yr_data['wind_cf']) / 10000.0
        n_weeks = len(demand_raw) // 168
        for w in range(n_weeks):
            offset = w * 168
            block_pool.append({
                'cf': wind_cf_raw[offset : offset + 168],
                'dem': demand_raw[offset : offset + 168]
            })
    else:
        # Pool all weeks
        for yr in sorted(data.keys()):
            yr_data = data[yr]
            demand_raw = np.array(yr_data['demand']) / 1000.0
            wind_cf_raw = np.array(yr_data['wind_cf']) / 10000.0
            n_weeks = len(demand_raw) // 168
            for w in range(n_weeks):
                offset = w * 168
                block_pool.append({
                    'cf': wind_cf_raw[offset : offset + 168],
                    'dem': demand_raw[offset : offset + 168]
                })
                
    M = len(block_pool)
    
    # Run 100 iterations
    costs = []
    gas_utils = []
    curtailments = []
    peak_residuals = []
    
    for iter in range(100):
        # Sample 52 weeks
        cf_year = []
        dem_year = []
        for _ in range(52):
            idx = int(rand.next_val() * M)
            block = block_pool[idx]
            cf_year.extend(block['cf'])
            dem_year.extend(block['dem'])
            
        cf_year = np.array(cf_year)
        dem_year = np.array(dem_year)
        
        # Rescale demand
        avg_dem_syn = np.mean(dem_year)
        scale = sys_avg_demand / avg_dem_syn
        dem_year *= scale
        
        # Hour by hour dispatch
        wind_gen = target_wind_cap * cf_year
        wind_used = np.minimum(wind_gen, dem_year)
        gas_needed = dem_year - wind_used
        
        wind_used_sum = np.sum(wind_used)
        gas_needed_sum = np.sum(gas_needed)
        total_dem_sum = np.sum(dem_year)
        
        wind_share = wind_used_sum / total_dem_sum
        gas_share = gas_needed_sum / total_dem_sum
        
        capex_term = (wind_capex * target_wind_cap + gas_capex * sys_gas_cap) / (87.6 * sys_avg_demand)
        var_term = wind_var * wind_share + gas_var * gas_share
        cost = capex_term + var_term
        costs.append(cost)
        
        # Gas utilization
        gas_util = (gas_share * sys_avg_demand) / sys_gas_cap
        gas_utils.append(gas_util)
        
        # Curtailment
        wind_gen_sum = np.sum(wind_gen)
        curtailed = wind_gen_sum - wind_used_sum
        curt_rate = curtailed / wind_gen_sum if wind_gen_sum > 0 else 0.0
        curtailments.append(curt_rate)
        
        # Peak residual demand
        max_residual = np.max(dem_year - wind_used)
        peak_residuals.append(max_residual)
        
    costs = sorted(costs)
    gas_utils = sorted(gas_utils)
    curtailments = sorted(curtailments)
    peak_residuals = sorted(peak_residuals)
    
    print(f"Results for {target_wind_cap} GW wind (Year: {year_sel}):")
    print(f"  P10 Cost:  {costs[9]:.4f} p/kWh")
    print(f"  Median:    {costs[49]:.4f} p/kWh")
    print(f"  P90 Cost:  {costs[89]:.4f} p/kWh")
    print(f"  Max Cost:  {costs[99]:.4f} p/kWh")
    print(f"  Max Peak Residual (worst-case firm capacity needed): {peak_residuals[99]:.2f} GW")

print("--- Running test with selected year 2022 (Default Year) ---")
run_mc(0, '2022')
run_mc(30, '2022')

print("\n--- Running test with Custom (pooled all years 2012-2025) ---")
run_mc(0, 'Custom')
run_mc(30, 'Custom')
