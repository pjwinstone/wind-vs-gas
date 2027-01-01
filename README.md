# Wind vs Gas: Power Generation System Analysis & Levelised Cost

This interactive, self-contained dashboard compares the generation costs of electricity in the United Kingdom under different wind and gas (Combined Cycle Gas Turbine, or CCGT) scenarios. It provides a single-point Levelised Cost of Electricity (LCOE) comparison as well as system-wide annual simulations. The system-wide models simulate the integration of variable wind generation and electricity demand across a full year, utilizing both a 144-state deterministic frequency distribution (histogram) model and a 100-year stochastic Monte Carlo simulation.

The live application is hosted at [https://pjwinstone.github.io/wind-vs-gas/](https://pjwinstone.github.io/wind-vs-gas/). All inputs, historical years, and slider configurations are dynamically encoded into the URL hash, allowing users to save, share, and discuss exact scenarios.

---

## Table of Contents

1. [Quick Start & Scenario Sharing](#1-quick-start--scenario-sharing)
2. [Page Layout & Structure](#2-page-layout--structure)
3. [Inputs, Parameters & Defaults](#3-inputs-parameters--defaults)
4. [Mathematical Methodology & Formulas](#4-mathematical-methodology--formulas)
   - [Capital Recovery Factor (CRF)](#capital-recovery-factor-crf)
   - [Single-Point Levelised Cost of Electricity (LCOE)](#single-point-levelised-cost-of-electricity-lcoe)
   - [Gas Fuel and Carbon Running Costs](#gas-fuel-and-carbon-running-costs)
   - [Unit Conversion (pence/kWh vs £/MWh)](#unit-conversion-pencekwh-vs-mwh)
   - [144-State Deterministic Dispatch Model](#144-state-deterministic-dispatch-model)
   - [Stochastic Monte Carlo Simulation](#stochastic-monte-carlo-simulation)
5. [Charts & Visualizations Guide](#5-charts--visualizations-guide)
6. [Historical UK Grid Data Pipeline](#6-historical-uk-grid-data-pipeline)
   - [Data Sources](#data-sources)
   - [Hourly Capacity Factor and Demand Calculation](#hourly-capacity-factor-and-demand-calculation)
   - [Data File Format & Scaling](#data-file-format--scaling)
   - [Regenerating the Data](#regenerating-the-data)
   - [Licensing & Attribution](#licensing--attribution)
7. [Assumptions, Limitations & Data Mismatches](#7-assumptions-limitations--data-mismatches)
8. [Design Decisions & Why](#8-design-decisions--why)
9. [Worked Example (Using Default Parameters)](#9-worked-example-using-default-parameters)
10. [How to Contribute](#10-how-to-contribute)

---

## 1. Quick Start & Scenario Sharing

To use the model:
1. Open the live dashboard at [https://pjwinstone.github.io/wind-vs-gas/](https://pjwinstone.github.io/wind-vs-gas/).
2. Click the **How it works** button near the top of the page to open this README guide in a new tab.
3. Select a historical UK grid dataset year (from 2012 to 2025) or manually adjust the sliders to define custom wind capacity factor and electricity demand distributions.
4. Modify the economic and technical inputs (WACC, capital costs, lifetimes, O&M costs, gas and carbon prices) to reflect your assumptions.
5. Click **Run 100 Simulated Years** to run the stochastic Monte Carlo model over 100 synthesized weather years.
6. Share your exact configuration: click **Copy link with these assumptions** at the bottom of the sidebar. This generates a shareable URL containing the complete set of parameters encoded in the URL hash (e.g., `#wacc=7&w_capex=1400...`). Anyone opening this link will see the identical inputs, sliders, and chart curves.
7. To revert to the default state, click the **Reset to defaults** button.

---

## 2. Page Layout & Structure

The dashboard is divided into two primary logical sections:

### Section 1: System over a Year Analysis
This section analyzes how wind and gas behave together in a power system over a 365-day period.
- **Sidebar Controls**:
  - **Load Historical UK Year**: A dropdown to load actual hourly UK grid patterns (years 2012–2025) into the wind and demand distributions, or select "Custom (sliders)".
  - **System Parameters**: Inputs to define the average power demand, gas fleet backup capacity, currently installed wind capacity, and the maximum wind capacity shown on the optimization chart.
  - **Stochastic Simulation**: A field to set the pseudo-random seed and a button to run the 100-year stochastic Monte Carlo simulation.
  - **Histogram Sliders (relative hours)**: An interactive table featuring 24 sliders (12 for wind capacity factor, 12 for demand index levels) representing relative hours spent in each bin. Normalised percentages are updated dynamically. Adjusting any slider automatically changes the dataset year selection to "Custom (sliders)".
- **Main Panel Displays**:
  - **Distribution Charts**: Small, responsive bar charts displaying the normalised Wind CF and Demand distributions.
  - **Annual Energy Breakdown (Chart A)**: A stacked bar chart comparing the total annual demand against actual dispatched system energy (Wind Used, Gas Backup, and Curtailed/Wasted Wind) under the current installed wind capacity.
  - **System Cost vs. Wind Capacity (Chart B)**: A continuous line chart showing how system-wide electricity cost (left y-axis) and gas fleet utilization/wind share (right y-axis) change as installed wind capacity scales from 0 GW to the user-specified maximum. It overlays the deterministic cost curves and, if simulated, the stochastic Monte Carlo median, P10–P90 range, and maximum cost curves.
  - **System Summary & Warnings**: A textual output highlighting the exact share of demand met by wind, wind curtailment, gas backup utilization, overall system cost, peak demand, and optimal wind capacity. It outputs a prominent warning if the gas backup capacity is insufficient to meet peak or worst-case residual demand.

### Section 2: Single Point Analysis (LCOE against Utilisation)
A traditional asset-level LCOE comparison.
- **Sidebar Controls**:
  - **Finance**: Setting the discount rate (WACC).
  - **Wind / Gas (CCGT)**: Parameters for capex, operating life, fixed/variable O&M, efficiency, and fuel/carbon prices.
  - **Chart Settings**: Defining the x-axis utilization range (Min/Max %) and y-axis limit.
- **Main Panel Displays**:
  - **LCOE vs. Utilisation Chart**: A Plotly graph plotting continuous LCOE curves for wind and gas across the full utilization range (5% to 95%). A large marker highlights the wind LCOE at its designated typical capacity factor, and a vertical line intersects the utilization breakeven point.
  - **LCOE Summary**: A textual breakdown of gas fuel/carbon running costs per MWh and LCOE comparisons.

---

## 3. Inputs, Parameters & Defaults

The following table details every input element in the dashboard's user interface, including its units, default value, and function:

| Parameter / Input Name | HTML ID | UI Section | Units | Default Value | Functional Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Discount rate / WACC** | `wacc` | Finance | % | `7` | The weighted average cost of capital used to annualize upfront capital costs via the Capital Recovery Factor. |
| **Capital cost (Wind)** | `w_capex` | Wind | £/kW | `1400` | Upfront overnight construction cost of wind capacity. |
| **Lifetime (Wind)** | `w_life` | Wind | Years | `25` | Estimated economic operating lifespan of the wind assets. |
| **Fixed O&M (Wind)** | `w_fom` | Wind | £/kW/yr | `30` | Annual fixed operations and maintenance costs per kW of installed wind capacity. |
| **Variable O&M (Wind)** | `w_vom` | Wind | £/MWh | `5` | Operations and maintenance costs incurred per unit of generated wind energy. |
| **Typical capacity factor** | `w_cf` | Wind | % | `30` | The capacity factor at which wind is evaluated in the single-point text summary and highlighted on the chart. |
| **Capital cost (Gas)** | `g_capex` | Gas (CCGT) | £/kW | `800` | Upfront overnight construction cost of combined cycle gas turbine capacity. |
| **Lifetime (Gas)** | `g_life` | Gas (CCGT) | Years | `25` | Estimated economic operating lifespan of the gas turbine assets. |
| **Fixed O&M (Gas)** | `g_fom` | Gas (CCGT) | £/kW/yr | `15` | Annual fixed operations and maintenance costs per kW of gas fleet capacity. |
| **Variable O&M (Gas)** | `g_vom` | Gas (CCGT) | £/MWh | `3` | Non-fuel, non-carbon variable O&M costs incurred per MWh of gas electricity. |
| **Efficiency, HHV-ish** | `g_eff` | Gas (CCGT) | % | `55` | The thermal conversion efficiency of the gas fleet (converting gas fuel heat energy into electricity). |
| **Gas price** | `g_price` | Gas (CCGT) | p/therm | `90` | Wholesale fuel cost of natural gas per therm. |
| **Carbon price** | `g_carbon` | Gas (CCGT) | £/tCO₂ | `50` | The carbon tax or emissions trading system price per tonne of CO₂ emitted. |
| **Emissions** | `g_ef` | Gas (CCGT) | tCO₂/MWh_gas | `0.184` | Carbon intensity of natural gas, expressed in tonnes of CO₂ per MWh of thermal fuel input. |
| **Min utilisation** | `x_min` | Chart | % | `5` | Left bound of the x-axis for the asset-level LCOE chart. |
| **Max utilisation** | `x_max` | Chart | % | `95` | Right bound of the x-axis for the asset-level LCOE chart. |
| **Max y-axis** | `y_max` | Chart | p/kWh | `0` | Upper limit of the asset LCOE y-axis. A value of `0` enables automatic scaling. |
| **Average demand** | `sys_avg_demand` | System Parameters | GW | `30` | Target system average electricity power demand. |
| **Gas backup capacity** | `sys_gas_cap` | System Parameters | GW | `45` | Total installed capacity of the dispatchable backup gas fleet. |
| **Installed wind capacity** | `sys_wind_cap` | System Parameters | GW | `30` | Currently installed wind capacity evaluated in the Chart A annual energy breakdown. |
| **Max wind capacity for chart** | `sys_max_wind` | System Parameters | GW | `100` | The rightmost limit of the wind capacity axis on the system optimization curve (Chart B). |
| **Random seed** | `random_seed` | Stochastic Simulation | Integer | `42` | The seed for the deterministic pseudo-random generator, ensuring reproducible Monte Carlo runs. |
| **Wind CF Sliders** | `w_bin_0` to `w_bin_11` | Histogram Table | Relative | (various) | Sliders setting relative hours for 12 wind capacity factor bins (midpoints 3.75% to 86.25%). |
| **Demand % Sliders** | `d_bin_0` to `d_bin_11` | Histogram Table | Relative | (various) | Sliders setting relative hours for 12 demand index bins (midpoints 63.75% to 146.25%). |
| **Dataset Year** | `selected_year` | Load Historical UK Year | Year / Text | `2022` | Selects a historical year (2012–2025) to automatically populate the 24 sliders, or custom. |

---

## 4. Mathematical Methodology & Formulas

The math in the dashboard translates technical physical characteristics and financial parameters into levelised electricity costs, both at the asset level and at the system-wide grid level.

### Capital Recovery Factor (CRF)
Upfront capital expenditure (capex) is converted into an annualized capital charge using the Capital Recovery Factor. It reflects the annual payment needed to recover capital over the asset's economic operating life under a given cost of capital:

```
CRF = (r * (1 + r)^n) / (((1 + r)^n) - 1)
```
Where:
- `r` is the discount rate / weighted average cost of capital (WACC) as a decimal (`wacc / 100`).
- `n` is the economic lifetime of the asset in years (`w_life` or `g_life`).
- If `r = 0`, then `CRF = 1 / n`.

### Single-Point Levelised Cost of Electricity (LCOE)
The asset-level LCOE represents the minimum price at which electricity must be sold to cover all annualized capital, fixed, and variable operating costs. The formula for cost per megawatt-hour is:

```
LCOE_MWh = (capex * CRF + FOM) / (8.76 * u) + VOM + fuel + carbon
```
Where:
- `capex` is the capital cost in `£/kW`.
- `FOM` is the annual fixed operations and maintenance cost in `£/kW/year`.
- `VOM` is the variable O&M cost in `£/MWh`.
- `u` is the utilization rate or capacity factor expressed as a decimal (between `0` and `1`).
- `8.76` is the scaling factor converting capacity into annual energy generation: `8760 hours/year ÷ 1000 kW/MW`.
- `fuel` and `carbon` are running fuel and carbon costs in `£/MWh` (set to `0` for wind).

### Gas Fuel and Carbon Running Costs
The fuel and carbon costs for CCGT gas generation must account for wholesale fuel prices, CO₂ emission intensities, and thermal-to-electrical conversion efficiency:

1. **Wholesale Gas Cost (£/MWh thermal)**:
   Natural gas is priced in pence per therm. Utilizing the physical conversion constant of `1 therm = 29.3071 kWh` (or `0.0293071 MWh`), the cost per thermal MWh is:
   ```
   Gas_Thermal_Cost = (g_price / 100) / 0.0293071 = g_price / 2.93071
   ```
2. **Fuel cost per electrical MWh (£/MWh electricity)**:
   To account for energy lost during thermal-to-electrical conversion, we divide by the electrical efficiency:
   ```
   fuel = Gas_Thermal_Cost / (g_eff / 100)
        = g_price / (2.93071 * (g_eff / 100))
   ```
3. **Carbon emissions cost per electrical MWh (£/MWh electricity)**:
   The carbon cost represents the carbon intensity of the fuel divided by electrical efficiency, multiplied by the carbon price:
   ```
   carbon = (g_ef * g_carbon) / (g_eff / 100)
   ```
   Where:
   - `g_ef` is the thermal emissions factor in `tCO₂/MWh_gas` (thermal input).
   - `g_carbon` is the carbon tax price in `£/tCO₂`.

### Unit Conversion (pence/kWh vs £/MWh)
In the UK, asset-level and system costs are typically discussed in pence per kilowatt-hour (p/kWh) for retail and pounds per megawatt-hour (£/MWh) for wholesale. To convert wholesale unit costs (£/MWh) to retail-equivalent generation costs (p/kWh), the dashboard divides by 10:

```
Cost_p_kWh = Cost_GBP_MWh / 10
```
*(Since £1 = 100 pence, and 1 MWh = 1000 kWh, the conversion is `100 ÷ 1000 = 1/10`)*

---

### 144-State Deterministic Dispatch Model
This model uses the relative values from the 12 wind sliders and 12 demand sliders to simulate the grid over a full year without temporal progression.

#### 1. Histogram Normalisation
The raw values from the wind sliders (`w_raw`) and demand sliders (`d_raw`) are normalized to represent relative frequencies (probabilities) summing to 1.0 (100%):

```
w_norm[i] = w_raw[i] / sum_{k=0}^{11}(w_raw[k])
d_norm[j] = d_raw[j] / sum_{k=0}^{11}(d_raw[k])
```

#### 2. Demand Rescaling
The demand index sliders represent percentages of the average demand, with preset bin midpoints (`DEMAND_MIDPOINTS` ranging from 63.75% to 146.25% in 7.5% increments). Under a custom slider layout, the weighted average of these midpoints may not equal 100%. To ensure that the weighted average demand of the synthesized distribution matches the user's input `sys_avg_demand` exactly, the demand levels for each bin `j` are rescaled:

First, calculate the weighted average of the raw midpoints:
```
mu_D = sum_{j=0}^{11} (d_norm[j] * DEMAND_MIDPOINTS[j])
```
Then, compute the absolute demand level (in GW) for each of the 12 demand bins:
```
D_levels[j] = sys_avg_demand * DEMAND_MIDPOINTS[j] / mu_D
```

#### 3. State Joint Probability (Independence Assumption)
The model assumes that wind output and electricity demand are mathematically independent. The probability of the system being in a joint state consisting of wind bin `i` and demand bin `j` is:
```
p_{i,j} = w_norm[i] * d_norm[j]
```
The number of hours per year spent in this specific state is:
```
hours_state = p_{i,j} * 8760
```

#### 4. Grid Dispatch and Curtailment
For each of the `12 * 12 = 144` joint states, the system dispatches generation to meet demand:
- **Available Wind Power (GW)**: `A = W * CF_i` (where `W` is installed wind capacity in GW and `CF_i` is the wind capacity factor of bin `i`).
- **Demand (GW)**: `D = D_levels[j]`.
- **Used Wind Power (GW)**: `U = min(A, D)`.
- **Curtailed Wind Power (GW)**: `C = A - U` (representing available wind energy that exceeds instantaneous demand and must be wasted).
- **Gas Fleet Backup Power Required (GW)**: `G = D - U`.

#### 5. Annual Energy Totals
The state values are multiplied by state hours and integrated over all 144 states to find annual energy figures in megawatt-hours (MWh):
```
Total Annual Demand (MWh)       = sum_{i,j} (D_levels[j] * hours_state * 1000)
Total Annual Wind Used (MWh)     = sum_{i,j} (min(W * CF_i, D_levels[j]) * hours_state * 1000)
Total Annual Wind Curtailed (MWh) = sum_{i,j} ((W * CF_i - min(W * CF_i, D_levels[j])) * hours_state * 1000)
Total Annual Gas Generation (MWh) = sum_{i,j} ((D_levels[j] - min(W * CF_i, D_levels[j])) * hours_state * 1000)
```
*(Multiplying by 1000 converts gigawatt-hours to megawatt-hours)*

#### 6. System Performance Metrics
- **Wind Curtailment Rate (%)**: The proportion of available wind energy that is wasted:
  ```
  curtailmentPct = Curtailed_MWh / (Wind_Used_MWh + Curtailed_MWh) * 100
  ```
- **Gas Backup Fleet Utilisation (%)**: The equivalent capacity factor of the dispatchable gas fleet:
  ```
  gas_utilisation = Gas_Generation_MWh / (sys_gas_cap * 8760 * 1000) * 100
  ```
- **Wind Share of Demand (%)**: The percentage of system demand supplied by wind:
  ```
  windShare = Wind_Used_MWh / Demand_MWh * 100
  ```

#### 7. System Cost (p/kWh)
The total system-wide annualized cost is calculated as the sum of fixed and variable costs for both the wind and gas fleets, divided by the total electricity delivered to demand:

```
Annual_Cost = Wind_Fixed_Cost + Gas_Fixed_Cost + Wind_Variable_Cost + Gas_Variable_Cost
```
Where:
- `Wind_Fixed_Cost (£/year) = W * 1,000,000 * (w_capex * CRF_w + w_fom)`
- `Gas_Fixed_Cost (£/year) = sys_gas_cap * 1,000,000 * (g_capex * CRF_g + g_fom)`
- `Wind_Variable_Cost (£/year) = w_vom * Wind_Used_MWh`
- `Gas_Variable_Cost (£/year) = (g_vom + fuel + carbon) * Gas_Generation_MWh`
*(Multiplying capacities by 1,000,000 converts GW capacities to kW to align with £/kW capex/fixed O&M units)*

Finally, the overall levelised system cost in p/kWh is:
```
System_Cost_p_kWh = Annual_Cost / Total_Annual_Demand_MWh / 10
```

#### 8. Optimal Wind Capacity
The model loops through installed wind capacities (`W`) from `0` to `sys_max_wind` in increments of 1 GW, calculating `System_Cost_p_kWh` for each. The capacity that results in the absolute lowest system-wide levelised cost is displayed as the **optimal wind capacity**.

---

### Stochastic Monte Carlo Simulation
While the deterministic 144-state model treats wind and demand as independent and ignores hourly chronological sequences, the stochastic simulation captures chronological structures and inter-year variability.

#### 1. Seasonal Block Bootstrap
The simulation employs a seasonal block bootstrap technique to preserve chronological correlations, short-term weather patterns (like multi-day wind droughts or diurnal demand cycles), and critical seasonal alignments (since both wind generation and electricity demand are significantly higher in winter):
- Hourly historical data is divided into blocks of 168 hours (one full week). Each of the 14 historical years (2012–2025) has exactly 52 full weeks (indexed 0 to 51).
- Before compiling the blocks, each week's hourly demand is normalized relative to its source year's average demand (demand / sourceYearMean) to account for the ~20% decline in UK grid demand between 2012 and 2025, preventing the artificial inflation of peak-to-average ratios when mixing weeks across eras.
- The block pool consists of all weeks across all available historical years (2012–2025), totaling 728 weeks.
- If no historical data is available, a default pool of 52 weeks is programmatically generated using sine waves.

#### 2. Synthetic Year Generation
For each of the 100 simulation runs, a synthetic year of 52 weeks (8736 hours) is built using calendar-matched, seasonally-aligned bootstrap weeks:
- For each synthetic week index `k` from `0` to `51`:
  - A random historical year is selected from all available years (2012–2025).
  - A week-of-year index is chosen at random within a window of `[k - 1, k, k + 1]`, wrapping around at the year ends (using modulo arithmetic to wrap week -1 to week 51, and week 52 to week 0).
  - This ensures that the synthetic week `k` is always drawn from a seasonally-relevant window (the matching calendar week, one week prior, or one week after) of a random historical year, keeping seasons aligned.
  - The corresponding 168-hour matched pair of wind capacity factors (`cf`) and demand levels (`dem`) is extracted.
- These 52 seasonally-aligned weeks are concatenated into a synthetic year of `52 * 168 = 8736` hours of wind capacity factors (`cf_arr`) and demand levels (`dem_arr`), where each week's normalized demand is scaled by the target average-demand input parameter `sys_avg_demand`.
- The synthetic demand levels are then finally rescaled to ensure their average matches `sys_avg_demand` exactly:
  ```
  avg_dem = sum_{h=0}^{8735} (dem_arr[h]) / 8736
  scale = sys_avg_demand / avg_dem
  dem_arr[h] = dem_arr[h] * scale
  ```

#### 3. Hour-by-Hour Dispatch
Instead of utilizing bins, dispatch is solved chronologically for each of the 8736 hours `h` in the synthetic year:
- **Available Wind Power**: `wind_gen[h] = W * cf_arr[h]` (for wind capacity `W`).
- **Used Wind Power**: `used[h] = min(wind_gen[h], dem_arr[h])`.
- **Gas Generation Required**: `gas_needed[h] = dem_arr[h] - used[h]`.
- **Hourly Peak Residual Demand**: `residual[h] = dem_arr[h] - used[h]`.

#### 4. Cost Curve Calculations
For each wind capacity increment `W` (from 0 to `sys_max_wind` GW in steps of 5 GW), the dispatch is solved across all 8736 hours for all 100 synthetic years. The annual costs are computed for each run. The 100 resulting system costs are sorted to determine:
- **P10 Cost (10th percentile, index 9)**: The cost in high-wind/favorable years (cheaper).
- **Median Cost (50th percentile, index 49)**: The median expected system cost.
- **P90 Cost (90th percentile, index 89)**: The cost in low-wind/unfavorable years (more expensive).
- **Monte Carlo MAX (100th percentile, index 99)**: The worst-case simulated year cost.

#### 5. Worst-Case Firm Capacity and Warnings
For the user-selected `sys_wind_cap` (current installed wind), the peak residual demand (the maximum demand left for the gas backup fleet to cover in a single hour) is calculated for each of the 100 synthetic years:
```
max_residual_run = max_{h=0..8735} (dem_arr[h] - used[h])
```
These 100 values are sorted, and the maximum (index 99) represents the **Worst-Case Firm Capacity Needed**.
- If the installed gas fleet capacity (`sys_gas_cap`) is less than this worst-case residual demand, a prominent warning is displayed:
  `⚠️ Warning: Gas capacity (<gas_cap> GW) is below the worst-case peak residual demand of <max_residual> GW. Hours of unserved demand would occur!`

---

## 5. Charts & Visualizations Guide

### Wind CF & Demand Distributions
These small bar charts plot the normalised relative frequencies (y-axis, %) against the bin values (x-axis). The wind chart plots capacity factor midpoints, and the demand chart plots demand as a percentage of the average demand.

### Chart A: Annual Energy Breakdown
A vertical stacked bar chart that visually audits energy balances:
- **Left Bar (Demand)**: Represents the total annual energy demanded by the system (in TWh/year).
- **Right Bar (System Energy)**: Stacked bar showing how demand was satisfied. It stacks **Wind Used** (green) and **Gas Backup** (orange). The **Curtailed Wind** (grey) is stacked on top of them; since curtailed wind was not delivered to meet demand, it exceeds the top line of the demand bar, illustrating wasted energy.

### Chart B: System Cost vs. Wind Capacity
Analyzes system economics as wind capacity scales from 0 to `sys_max_wind` GW:
- **System Cost (solid blue line)**: The levelised system cost (p/kWh, left axis) under the deterministic independent model, which uses the specific selected year's distributions (or manual custom slider settings).
- **Gas Utilisation (dashed orange line)**: The capacity factor of the gas fleet (%, right axis) under the deterministic selected year's model.
- **Wind Share (dotted green line)**: The percentage of annual demand met by wind (%, right axis) under the deterministic selected year's model.
- **Red Dotted Vertical Line**: Highlights the current selected wind capacity (`sys_wind_cap`).
- **Monte Carlo Overlay**: If the stochastic simulation is run, three additional series appear:
  - **MC Median (solid green line)**: The median system cost across the 100 simulated years.
  - **P10–P90 Range (shaded green area)**: The statistical bounds showing where system cost falls in 80% of simulated weather years.
  - **MC MAX (solid red line)**: Represents the cost in the worst-case simulated weather year (characterized by low wind and high demand).

### Asset-Level LCOE vs. Utilisation Chart
Plots the levelised cost of electricity (p/kWh) against utilization factor (5% to 95%):
- **Wind Curve (green line)**: Shows wind LCOE. Because wind has zero fuel/carbon costs, its LCOE is purely capital-driven and falls in a hyperbola `1/u` as utilization increases.
- **Gas Curve (orange line)**: Shows gas LCOE. Even at low utilization, gas is bound by fuel, carbon, and variable O&M costs (the horizontal asymptote represents the running marginal cost of £75.56/MWh or 7.56p/kWh).
- **Typical CF Marker**: A green circular marker at the designated typical capacity factor (`w_cf`), highlighting the cost under typical conditions.
- **Breakeven Intersection**: Displays the capacity factor where wind and gas costs cross (with default parameters, this is `10.76%`). Below this capacity factor, gas is cheaper; above it, wind is cheaper.

---

## 6. Historical UK Grid Data Pipeline

The dashboard does not rely on static hypothetical distributions. It compiles actual historical UK power grid data spanning 14 years (2012 to 2025).

### Data Sources
1. **NESO Historic Demand Data**:
   - Published by the National Electricity System Operator (NESO) on the [NESO Data Portal](https://data.neso.energy).
   - API Dataset: [historic-demand-data](https://api.neso.energy/api/3/action/datapackage_show?id=historic-demand-data).
   - Used to download hourly demand CSV files (`demanddata_<year>.csv`) for each year from 2012 to 2025.
2. **NESO Fuel Generation Mix**:
   - Published by NESO.
   - Live Dataset: [df_fuel_ckan.csv](https://api.neso.energy/dataset/88313ae5-94e4-4ddc-a790-593554d8c6b9/resource/f93d1835-75bc-43e5-84ad-12472b180a98/download/df_fuel_ckan.csv).
   - A single master file containing half-hourly fuel generation breakdowns.
3. **DUKES Wind Capacity**:
   - Published by the Department for Energy Security and Net Zero (DESNZ) in the Digest of UK Energy Statistics (DUKES).
   - Table used: **Table 5.12.A** (Great Britain plant installed transmission-connected wind capacity in MW).
   - Coded directly in the pipeline script:
     - 2012: `4,690.26 MW` | 2013: `5,415.01 MW` | 2014: `6,601.27 MW` | 2015: `7,323.86 MW`
     - 2016: `8,246.23 MW` | 2017: `10,797.53 MW` | 2018: `12,518.59 MW` | 2019: `14,755.76 MW`
     - 2020: `15,194.18 MW` | 2021: `16,146.88 MW` | 2022: `18,899.73 MW` | 2023: `20,170.03 MW`
     - 2024: `22,241.58 MW` | 2025: `22,903.38 MW`

### Hourly Capacity Factor and Demand Calculation
Because NESO files are recorded in half-hourly settlement periods, the python pipeline groups consecutive periods into hourly values:
- Let `idx1 = 2 * h` and `idx2 = 2 * h + 1` represent the two half-hours for hour `h`.
- **Transmission Wind Generation (MW)**: `tx_wind = (WIND_idx1 + WIND_idx2) / 2` (extracted from the master generation mix).
- **Embedded Wind Generation (MW)**: `emb_wind = (EMBEDDED_WIND_GENERATION_idx1 + EMBEDDED_WIND_GENERATION_idx2) / 2` (extracted from the demand CSV).
- **Embedded Wind Capacity (MW)**: `emb_cap = (EMBEDDED_WIND_CAPACITY_idx1 + EMBEDDED_WIND_CAPACITY_idx2) / 2` (extracted from the demand CSV).
- **National Demand (MW)**: `nd = (ND_idx1 + ND_idx2) / 2` (extracted from the demand CSV).

The absolute physical values are then computed:
1. **Total Wind Generation (GW)**:
   ```
   wind_gen_GW = (tx_wind + emb_wind) / 1000
   ```
2. **Total Wind Capacity (GW)**:
   ```
   total_cap_GW = (tx_cap_MW + emb_cap) / 1000
   ```
   *(where `tx_cap_MW` is the year's DUKES transmission capacity)*
3. **Hourly Wind Capacity Factor**:
   ```
   cf = wind_gen_GW / total_cap_GW
   ```
   *(Clamped strictly between `0.0` and `1.0`)*
4. **Total Hourly System Demand (GW)**:
   The true underlying system demand includes the metered National Demand plus the demand met by embedded wind generation:
   ```
   demand_GW = (nd + emb_wind) / 1000
   ```

### Data File Format & Scaling
To keep the page lightweight and fast-loading, the compiled data is saved in a compressed JSON format at `data/uk_data.json` with spaces omitted. Float values are scaled to integers to eliminate decimal characters:
- **Demand**: Scaled by 1,000 (representing demand in MW as integers).
- **Capacity Factor**: Scaled by 10,000 (so 45.23% is stored as `4523`).

```json
{"2022":{"demand":[27123,26451,...],"wind_cf":[3254,3420,...]},"2023":...}
```

### Regenerating the Data
You can regenerate the JSON data file at any time by running the Python processing script:
```bash
python3 scripts/build_data.py
```
**Prerequisites**: A standard Python 3 installation (uses standard libraries `os`, `csv`, `urllib.request`, `json`, `time`) and an active internet connection to download the NESO source datasets. The script caches downloads in `/tmp/wind_vs_gas_cache/` to speed up subsequent runs.

### Licensing & Attribution
- NESO historic grid data is published under the Open Government Licence v3.0 (OGL).
- DUKES capacity data is crown copyright, also licensed under the OGL.
- The simulation code is licensed under the MIT License.

---

## 7. Assumptions, Limitations & Data Mismatches

Users should be aware of the following simplifying assumptions, boundary conditions, and known data anomalies:

1. **Placeholder Costs**: The default parameters (e.g., £1400/kW wind capex, £800/kW gas capex, WACC of 7%) are illustrative placeholders. They are not sourced historical statistics. Users should replace them with figures agreed upon for their specific analysis.
2. **No Energy Storage**: The model represents a system with no storage assets (such as lithium-ion batteries, pumped-hydro storage, or hydrogen caverns) and no international interconnectors. Available wind generation exceeding instantaneous demand is immediately curtailed.
3. **Statically Sized Gas Fleet**: The gas backup fleet is sized via a static capacity parameter (`sys_gas_cap`) rather than dynamically sized to meet a specific loss of load expectation (LOLE) standard.
4. **No Other Low-Carbon Technologies**: Solar, nuclear, biomass, hydro, and demand-side response are excluded from this system.
5. **No Grid Infrastructure Costs**: System costs exclude transmission/distribution reinforcement, grid connection costs, and national balancing mechanism services (e.g., constraint payments). Grid costs are only indirectly reflected via the capacity margin warning.
6. **Generation Cost vs. Retail Price**: The LCOE and system cost represent the cost of *generating* electricity, not the retail price on consumer bills. Consumer bills add network distribution costs, supplier margins, environmental/social levies, and 5% VAT.
7. **Early-Year Capacity factor Mismatch (Pre-2015)**: 
   In the early years of the dataset (2012–2013), the resulting hourly capacity factor occasionally approaches `98%` during high-wind winter periods. This is an artifact of data reporting mismatches:
   - DUKES records transmission capacity as of December 31 of each year, which might understate active capacity earlier in the year.
   - The NESO master generation mix's `WIND` column and the demand file's `EMBEDDED_WIND_GENERATION` column can occasionally overlap or count localized generation in ways that exceed the DUKES-recorded transmission baseline. This anomaly disappears in later years (post-2015) as capacity reporting standards improved.

---

## 8. Design Decisions & Why

This section explains the core design decisions built into the dashboard and the underlying models:

1. **Pence per kWh (p/kWh) Cost Representation**:
   Electricity generation costs are presented in pence per kilowatt-hour (p/kWh) to align with a retail consumer's perspective (matching domestic electricity tariffs). However, these represent the raw *generation* cost of electricity, not a final retail household bill. Retail bills are higher because they also include network distribution charges, supplier operating costs, environmental levies, and 5% VAT.
2. **Disabled Chart Panning and Zooming**:
   Continuous zooming and panning are disabled on the Plotly charts. This ensures that users on mobile phones can touch or hold the charts to read off hover values without accidentally shifting the chart viewport or making the page difficult to navigate.
3. **Use of Frequency Distributions (Histograms)**:
   Because wind capacity factors and electricity demand vary continuously throughout the year, the system model represents them using 12-bin relative frequency distributions (share of hours in each bin) rather than single annual or monthly averages. Monthly averages hide brief but critical calm spells (dunkelflaute) that are essential for evaluating backup capacity requirements.
4. **Independence Assumption vs. Chronological Pairing**:
   The deterministic 144-state model assumes wind output and demand are mathematically independent. While this is a useful simplification for plotting a fast, continuous baseline (the System Cost line on Chart B), the stochastic Monte Carlo simulation is the one to trust because it preserves the actual chronological paired hours from the grid data, maintaining real-world weather and demand correlations.
5. **Precomputed Historical GB Grid Data**:
   Actual GB power grid data from NESO and DUKES for the years 2012–2025 is precomputed and saved directly into the repository (`data/uk_data.json`) by a script rather than fetched live from APIs. This guarantees page speed, makes the application completely robust against remote API downtime, and provides an auditable, unchangeable historical record.
6. **Weekly Block Bootstrapping**:
   The Monte Carlo model simulates 100 synthetic years using whole-week (168-hour) blocks. Sampling whole weeks as unbroken blocks preserves the physical duration of wind calm spells and the chronological daily/weekly correlations between wind speeds and grid demand.
7. **Weeks Drawn from All Historical Years**:
   Synthetic weeks are drawn from the pool of *all* available historical years (2012–2025), rather than just the selected dropdown year. This ensures that the simulation captures realistic year-to-year variation and weather risk, rather than simply reshuffling a single calendar year's events.
8. **Seasonal, Calendar-Matched Bootstrap Blocks**:
   The block bootstrap is strictly seasonal: synthetic week `k` (where `k = 0..51`) is drawn at random only from historical weeks within a calendar-matched window of `[k - 1, k, k + 1]`. This ensures the simulation preserves seasonal characteristics, since both wind speeds and grid demand are significantly higher during winter than in summer.
9. **Per-Year Demand Normalisation**:
   Each week's hourly demand is normalized relative to its source year's average demand (demand / sourceYearMean) before assembling the blocks. Since GB electricity demand fell by about 20% between 2012 (~35.7 GW average) and 2025 (~28 GW average), mixing raw-GW weeks from different eras would artificially inflate the worst-case peak demand. Testing showed that this fix reduced the worst-case peak residual from ~50 GW to ~44.46 GW (at 30 GW wind and 28.51 GW average).
10. **Worst-Year Cost Line and Unserved Demand Warnings**:
    The optimization chart (Chart B) plots a maximum/worst-year cost curve alongside the P10–P90 ranges, and outputs the worst-case firm capacity needed and unserved-demand warnings. Because "the lights must not go out," the power system must be designed for extreme, low-probability stress events (worst-case weather and peak demand), not just median or average conditions.
11. **Fixed, Editable Random Seed**:
    The stochastic simulation uses a fixed, user-editable random seed (defaulting to `42`) driving a deterministic pseudo-random number generator (Mulberry32). This guarantees that simulation results are perfectly reproducible across different devices, allowing users to share and verify exact results.
12. **Placeholder Cost Defaults**:
    The default cost inputs (e.g., £1400/kW wind capex, £800/kW gas capex) are illustrative placeholders rather than official, sourced statistical figures. This design is intended to prevent bias and encourage debating users to research, enter, and agree on their own shared cost assumptions.
13. **Early-Year Data Caveat (Pre-2015)**:
    The documentation highlights an early-year data caveat for 2012–2013 where hourly capacity factors occasionally approach `98%`. This occurs because DUKES transmission capacity was recorded on Dec 31 of each year (understating active capacity earlier in the year) and NESO datasets occasionally count localized generation exceeding the DUKES baseline. Therefore, the years 2015 onwards provide the most reliable historical baseline.

---

## 9. Worked Example (Using Default Parameters)

This worked example details how the math is resolved under the dashboard's default settings:

### 1. Financial & Running Cost Constants
- **WACC**: `7%` (decimal `0.07`), **Lifetime**: `25 years`
  ```
  CRF = (0.07 * (1.07)^25) / (((1.07)^25) - 1) = 0.085811
  ```
- **Gas Fuel Running Cost**:
  Wholesale price = `90 p/therm`. Efficiency = `55%` (decimal `0.55`).
  ```
  Gas_Thermal_Cost = (90 / 100) / 0.0293071 = 30.7093 £/MWh_thermal
  fuel = 30.7093 / 0.55 = 55.8351 £/MWh_electricity (or 5.58 p/kWh)
  ```
- **Gas Carbon Running Cost**:
  Emissions intensity = `0.184 tCO₂/MWh_gas`. Carbon price = `£50/tCO₂`.
  ```
  carbon = (0.184 * 50) / 0.55 = 16.7273 £/MWh_electricity (or 1.67 p/kWh)
  ```
- **Total Gas Running Cost**:
  ```
  Running_Gas = fuel + carbon + g_vom = 55.8351 + 16.7273 + 3 = 75.5623 £/MWh (or 7.56 p/kWh)
  ```

### 2. Asset-Level LCOE (Single Point)
- **Wind LCOE at typical 30% capacity factor**:
  ```
  LCOE_Wind = (1400 * 0.085811 + 30) / (8.76 * 0.3) + 5
            = 150.135 / 2.628 + 5 = 62.13 £/MWh (or 6.21 p/kWh)
  ```
- **Gas LCOE at typical 30% capacity factor**:
  ```
  LCOE_Gas = (800 * 0.085811 + 15) / (8.76 * 0.3) + 75.5623
           = 83.649 / 2.628 + 75.5623 = 107.39 £/MWh (or 10.74 p/kWh)
  ```
- **Breakeven Utilisation Point**:
  The utilisation rate where the LCOE of wind and gas intersect:
  ```
  u = ((1400 * 0.085811 + 30) - (800 * 0.085811 + 15)) / (8.76 * (75.5623 - 5))
    = (150.135 - 83.649) / (8.76 * 70.5623)
    = 66.486 / 618.1257 = 0.10756 (or 10.76% capacity factor)
  ```

### 3. Deterministic System Model (Year: 2022, Wind: 30 GW, Gas Backup: 45 GW, Average Demand: 28.51 GW)
Loading the 2022 historical grid profile into the 144-state deterministic model (with the page's auto-applied average demand of 28.51 GW):
- **Total System Demand**: `249.75 TWh`
- **Wind Dispatched**: `92.08 TWh` (meeting `36.87%` of demand)
- **Gas Generation**: `157.67 TWh` (meeting `63.13%` of demand)
- **Curtailed Wind**: `0.24 TWh` (representing `0.26%` of total available wind energy)
- **Gas Backup fleet Utilisation**: `40.00%`
- **Overall levelised system cost**: `8.27 p/kWh`
- **Optimal Wind Capacity**: `46 GW` (minimizing system cost to `8.05 p/kWh` under 2022 wind/demand profile)
- **Peak Demand**: `41.78 GW`. (No warning is triggered because `sys_gas_cap (45 GW) > peak_demand (41.78 GW)`).

### 4. Stochastic Monte Carlo Simulation (Year: 2022, Wind: 30 GW, Gas Backup: 45 GW, Average Demand: 28.51 GW)
Running 100 stochastic weather years based on the seasonal weekly block bootstrap with seed `42`:
- **P10 System Cost**: `8.25 p/kWh` (Favorable, windy years)
- **Median System Cost**: `8.40 p/kWh`
- **P90 System Cost**: `8.56 p/kWh`
- **MAX System Cost (Worst Year)**: `8.65 p/kWh`
- **Worst-Case Firm Capacity Needed**: `44.46 GW`
- **Unserved Demand Warning Status**: Since the worst-case peak residual demand is `44.46 GW` and the installed gas capacity is `45.0 GW`, no warning is displayed (gas capacity is sufficient to cover the worst-case simulated hour).

---

## 10. How to Contribute

If you would like to improve the model or change its assumptions:
1. Fork the repository on GitHub: [https://github.com/pjwinstone/wind-vs-gas](https://github.com/pjwinstone/wind-vs-gas)
2. Clone your fork locally:
   ```bash
   git clone https://github.com/YOUR-USERNAME/wind-vs-gas.git
   ```
3. Create a feature branch for your changes:
   ```bash
   git checkout -b feature/my-cool-improvement
   ```
4. If modifying parameters or adding features, edit the core code in `index.html`.
5. If updating historical data processing:
   - Edit the pipeline script in `scripts/build_data.py`.
   - Run the script with `python3 scripts/build_data.py` to regenerate `data/uk_data.json`.
6. Test your changes locally by opening `index.html` in any web browser and checking the browser's developer console for errors.
7. Commit your changes with descriptive commit messages, push them to your fork, and submit a Pull Request (PR) against the `main` branch.
