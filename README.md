# Wind vs Gas: Power Generation System Analysis & Levelised Cost

**Current version: 1.7 (2 Jan 2027).** See [Version History (Changelog)](#version-history-changelog). On every future change, bump `APP_VERSION` in `index.html` and add a matching changelog entry.

This interactive, self-contained dashboard compares the generation costs of electricity in the United Kingdom under different wind and gas (Combined Cycle Gas Turbine, or CCGT) scenarios. It provides a single-point Levelised Cost of Electricity (LCOE) comparison as well as system-wide annual simulations. The system-wide models simulate the integration of variable wind generation and electricity demand across a full year, utilizing both a 144-state deterministic frequency distribution (histogram) model and a stochastic Monte Carlo simulation (default 1000 iterations) that can vary weather years and/or cost assumptions.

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
   - [Auto-sized Gas Backup (Reliability Standard)](#auto-sized-gas-backup-reliability-standard)
   - [Implied VoLL](#implied-voll)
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
11. [Version History (Changelog)](#version-history-changelog)

---

## 1. Quick Start & Scenario Sharing

To use the model:
1. Open the live dashboard at [https://pjwinstone.github.io/wind-vs-gas/](https://pjwinstone.github.io/wind-vs-gas/).
2. Click the **How it works** button near the top of the page to open this README guide in a new tab.
3. Select a historical UK grid dataset year (from 2012 to 2025) or manually adjust the sliders to define custom wind capacity factor and electricity demand distributions.
4. Modify the economic and technical inputs (WACC, capital costs, lifetimes, O&M costs, gas and carbon prices) to reflect your assumptions.
5. Optionally open **Uncertainty ranges (for MC)** to set Min/Max for each cost assumption, choose **Vary** (Weather only / Assumptions only / Both), set **Iterations** (default 1000), then click **Run simulated years**.
6. Share your exact configuration: click **Copy link with these assumptions** at the bottom of the sidebar. This generates a shareable URL containing the complete set of parameters encoded in the URL hash (e.g., `#wacc=7&w_capex=1400...`). Anyone opening this link will see the identical inputs, sliders, and chart curves.
7. To revert to the default state, click the **Reset to defaults** button.

---

## 2. Page Layout & Structure

The dashboard is divided into two primary logical sections:

### Section 1: System over a Year Analysis
This section analyzes how wind and gas behave together in a power system over a 365-day period.
- **Sidebar Controls**:
  - **Load Historical UK Year**: A dropdown to load actual hourly UK grid patterns (years 2012–2025) into the wind and demand distributions, or select "Custom (sliders)".
  - **System Parameters**: Average demand, fixed gas backup capacity (used when auto-size is off), **Auto-size gas backup to reliability standard** (on by default) with **Reliability standard (hours/yr)** (default 3), installed wind capacity, max wind for the chart, and demand growth.
  - **Stochastic Simulation**: Random seed, iteration count (100–5000, default 1000), Vary mode (Weather only / Assumptions only / Both), and **Run simulated years**.
  - **Uncertainty ranges**: Collapsible Min/Max fields for Monte Carlo cost/finance draws (placeholders), plus VoLL, wind CF uplift, and demand growth ranges.
  - **Histogram Sliders (relative hours)**: An interactive table featuring 24 sliders (12 for wind capacity factor, 12 for demand index levels) representing relative hours spent in each bin. Normalised percentages are updated dynamically. Adjusting any slider automatically changes the dataset year selection to "Custom (sliders)".
- **Main Panel Displays**:
  - **Distribution Charts**: Small, responsive bar charts displaying the normalised Wind CF and Demand distributions.
  - **Annual Energy Breakdown (Chart A)**: A stacked bar chart comparing the total annual demand against actual dispatched system energy (Wind Used, Gas Backup, and Curtailed/Wasted Wind) under the current installed wind capacity.
  - **System Cost vs. Wind Capacity (Chart B)**: A continuous line chart showing how system-wide electricity cost (left y-axis) and gas fleet utilization/wind share (right y-axis) change as installed wind capacity scales from 0 GW to the user-specified maximum. It overlays the deterministic cost curves and, if simulated, the stochastic Monte Carlo median, P10–P90 range, P99, and worst-case (maximum) cost curves.
  - **Tornado sensitivity**: Horizontal bars at the current wind capacity showing the swing in system cost when each uncertain assumption is moved to its Min and Max (others held at central), using the selected year's real hourly dispatch.
  - **System Summary & Warnings**: Share of demand met by wind, curtailment, gas utilisation, system cost, peak demand, optimal wind, auto-sized gas capacity (when the switch is on), input vs implied VoLL, and Monte Carlo percentiles. The fixed-capacity insufficiency warning appears only when auto-size is off.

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
| **Carbon price** | `g_carbon` | Gas (CCGT) | £/tCO₂ | `0` | The carbon tax or emissions trading system price per tonne of CO₂ emitted. Default `0` so carbon adds nothing unless you set a price. |
| **Emissions** | `g_ef` | Gas (CCGT) | tCO₂/MWh_gas | `0.184` | Carbon intensity of natural gas, expressed in tonnes of CO₂ per MWh of thermal fuel input. |
| **Min utilisation** | `x_min` | Chart | % | `5` | Left bound of the x-axis for the asset-level LCOE chart. |
| **Max utilisation** | `x_max` | Chart | % | `95` | Right bound of the x-axis for the asset-level LCOE chart. |
| **Max y-axis** | `y_max` | Chart | p/kWh | `0` | Upper limit of the asset LCOE y-axis. A value of `0` enables automatic scaling. |
| **Average demand** | `sys_avg_demand` | System Parameters | GW | `30` | Target system average electricity power demand. |
| **Gas backup capacity** | `sys_gas_cap` | System Parameters | GW | `45` | Fixed installed capacity of the dispatchable backup gas fleet. Ignored (greyed out) when auto-size is on. |
| **Auto-size gas backup** | `auto_gas` | System Parameters | 0/1 | `1` (on) | When on, each scenario run chooses the smallest gas capacity that meets the reliability standard (hours/yr with residual demand above gas capacity). Encoded in the Copy-link URL. |
| **Reliability standard** | `reliability_hours` | System Parameters | hours/yr | `3` | Target loss-of-load hours per year used for auto-sizing and for the implied-VoLL calculation (GB Capacity Market standard). |
| **Installed wind capacity** | `sys_wind_cap` | System Parameters | GW | `30` | Currently installed wind capacity evaluated in the Chart A annual energy breakdown. |
| **Max wind capacity for chart** | `sys_max_wind` | System Parameters | GW | `100` | The rightmost limit of the wind capacity axis on the system optimization curve (Chart B). |
| **Random seed** | `random_seed` | Stochastic Simulation | Integer | `42` | The seed for the deterministic pseudo-random generator, ensuring reproducible Monte Carlo runs. |
| **Iterations** | `iterations` | Stochastic Simulation | Integer | `1000` | Number of Monte Carlo iterations (allowed range 100–5000). |
| **Vary** | `vary_mode` | Stochastic Simulation | Enum | `Both` | `Weather only`, `Assumptions only`, or `Both` — which uncertainty sources are sampled. |
| **Value of lost load (VoLL)** | `voll` | Finance | £/MWh | `17000` | Central VoLL charged on unserved energy when residual demand exceeds gas capacity. Default matches the GB EMR reliability-standard methodology (~£17,000/MWh from the London Economics 2013 study). |
| **VoLL Min / Max** | `voll_min`, `voll_max` | Uncertainty ranges | £/MWh | `6000` / `30000` | Placeholder Monte Carlo range for VoLL (uniform draw). |
| **Wind CF uplift** | `w_cf_uplift` | Wind | % | `0` | Placeholder uplift for newer/offshore turbines; applied multiplicatively to CF and capped at 100%. |
| **Wind CF uplift Min / Max** | `w_cf_uplift_min`, `w_cf_uplift_max` | Uncertainty ranges | % | `0` / `20` | Placeholder Monte Carlo range for CF uplift. |
| **Demand growth** | `g_demand` | System Parameters | % | `0` | Placeholder extra demand from heat pumps/EVs; winter-weighted in hourly models. |
| **Demand growth Min / Max** | `g_demand_min`, `g_demand_max` | Uncertainty ranges | % | `0` / `30` | Placeholder Monte Carlo range for demand growth. |
| **WACC Min / Max** | `wacc_min`, `wacc_max` | Uncertainty ranges | % | `5` / `9` | Placeholder MC range (uniform). Central `wacc` still drives deterministic/LCOE lines. |
| **Wind capex Min / Max** | `w_capex_min`, `w_capex_max` | Uncertainty ranges | £/kW | `1200` / `1800` | Placeholder MC range. |
| **Wind life Min / Max** | `w_life_min`, `w_life_max` | Uncertainty ranges | Years | `20` / `30` | Placeholder MC range. |
| **Wind FOM Min / Max** | `w_fom_min`, `w_fom_max` | Uncertainty ranges | £/kW/yr | `25` / `40` | Placeholder MC range. |
| **Wind VOM Min / Max** | `w_vom_min`, `w_vom_max` | Uncertainty ranges | £/MWh | `3` / `7` | Placeholder MC range. |
| **Gas capex Min / Max** | `g_capex_min`, `g_capex_max` | Uncertainty ranges | £/kW | `600` / `1000` | Placeholder MC range. |
| **Gas life Min / Max** | `g_life_min`, `g_life_max` | Uncertainty ranges | Years | `20` / `30` | Placeholder MC range. |
| **Gas FOM Min / Max** | `g_fom_min`, `g_fom_max` | Uncertainty ranges | £/kW/yr | `10` / `20` | Placeholder MC range. |
| **Gas VOM Min / Max** | `g_vom_min`, `g_vom_max` | Uncertainty ranges | £/MWh | `2` / `5` | Placeholder MC range. |
| **Gas efficiency Min / Max** | `g_eff_min`, `g_eff_max` | Uncertainty ranges | % | `50` / `60` | Placeholder MC range. |
| **Gas price Min / Max** | `g_price_min`, `g_price_max` | Uncertainty ranges | p/therm | `50` / `150` | Placeholder MC range. |
| **Carbon price Min / Max** | `g_carbon_min`, `g_carbon_max` | Uncertainty ranges | £/tCO₂ | `0` / `0` | Default MC range is pinned at `0` (no carbon cost). Editable; Min may equal Max (tornado swing is then zero). |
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
- **Available Wind Power (GW)**: `A = W * CF_i` (where `W` is installed wind capacity in GW and `CF_i` is the wind capacity factor of bin `i`, including any CF uplift capped at 1).
- **Demand (GW)**: `D = D_levels[j]` (histogram demand levels may include a flat demand-growth scale).
- **Used Wind Power (GW)**: `U = min(A, D)`.
- **Curtailed Wind Power (GW)**: `C = A - U` (representing available wind energy that exceeds instantaneous demand and must be wasted).
- **Residual (GW)**: `R = D - U`.
- **Gas Fleet Backup Power (GW)**: `G = min(R, sys_gas_cap)`.
- **Unserved Power (GW)**: `U_unserved = R - G`.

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
  gas_utilisation = Gas_Generation_MWh / (gasCap * 8760 * 1000) * 100
  ```
  where `gasCap` is the fixed `sys_gas_cap` when auto-size is off, or the scenario's auto-sized capacity when on.
- **Wind Share of Demand (%)**: The percentage of system demand supplied by wind:
  ```
  windShare = Wind_Used_MWh / Demand_MWh * 100
  ```

#### 7. System Cost (p/kWh)
The total system-wide annualized cost is calculated as the sum of fixed and variable costs for both the wind and gas fleets, divided by the total electricity delivered to demand:

```
Annual_Cost = Wind_Fixed_Cost + Gas_Fixed_Cost + Wind_Variable_Cost + Gas_Variable_Cost + VoLL_Cost
```
Where:
- `Wind_Fixed_Cost (£/year) = W * 1,000,000 * (w_capex * CRF_w + w_fom)`
- `Gas_Fixed_Cost (£/year) = gasCap * 1,000,000 * (g_capex * CRF_g + g_fom)` (uses the scenario gas capacity, including auto-sized capacity)
- `Wind_Variable_Cost (£/year) = w_vom * Wind_Used_MWh`
- `Gas_Variable_Cost (£/year) = (g_vom + fuel + carbon) * Gas_Generation_MWh`
- `VoLL_Cost (£/year) = voll * Unserved_MWh`
*(Multiplying capacities by 1,000,000 converts GW capacities to kW to align with £/kW capex/fixed O&M units)*

Finally, the overall levelised system cost in p/kWh is:
```
System_Cost_p_kWh = Annual_Cost / Total_Annual_Demand_MWh / 10
```

#### 8. Optimal Wind Capacity
The model loops through installed wind capacities (`W`) from `0` to `sys_max_wind` in increments of 1 GW, calculating `System_Cost_p_kWh` for each (re-sizing gas when auto-size is on). The capacity that results in the absolute lowest system-wide levelised cost is displayed as the **optimal wind capacity**.

---

### Auto-sized Gas Backup (Reliability Standard)
When **Auto-size gas backup to reliability standard** is on (default), the fixed `sys_gas_cap` input is ignored. For **every** scenario evaluation — each wind capacity on the deterministic curve, the selected-year hourly tornado runs, every Monte Carlo iteration at each chart wind capacity, and the summary run at the selected wind capacity — the model chooses the **smallest** gas capacity such that the hours per year with residual demand (`demand − used wind`) **above** that capacity are at most the reliability standard (default **3 hours/year**).

- **Hourly samples** (selected year / Monte Carlo): with `n` hours in the sample, the allowed hours in-sample are `reliability_hours × n / 8760`. Capacity is the residual value that leaves at most that many hours strictly above it (equivalently, the residual at index `floor(allowed)` from the top of the descending residual list). Example: for a full-year sample near 8760 hours and a 3 h/yr standard, capacity ≈ the residual with at most 3 hours/year above it.
- **Histogram model**: the same rule uses **probability-weighted** hours (`p_i × p_j × 8760`) across the 144 states.
- Capital and fixed O&M of the auto-sized fleet are included in system cost. Any remaining shortfall hours (the LOLE-tolerant hours, plus discrete-bin effects in the histogram) are still charged at VoLL and reported.
- When the switch is **off**, behaviour matches previous versions: fixed `sys_gas_cap`, and the gas-capacity warning can appear.

**GB reference.** The default 3 hours/year matches the Great Britain Capacity Market reliability standard (Loss of Load Expectation, LOLE), set by the UK government in the December 2013 Electricity Market Reform Delivery Plan and enacted for the Capacity Market in the Electricity Capacity Regulations 2014 (regulation 6):
- [EMR Delivery Plan (Dec 2013) PDF](https://assets.publishing.service.gov.uk/media/5a7b9fe0e5274a7318b8fdfa/181213_2013_EMR_Delivery_Plan_FINAL.pdf) — sets LOLE of 3 hours/year for GB.
- [Annex C: Reliability standard methodology](https://assets.publishing.service.gov.uk/media/5a7c4a16ed915d338141dd0a/Annex_C_-_reliability_standard_methodology.pdf) — LOLE = CONE / VoLL; central Gross CONE ≈ £47/kW/yr and VoLL ≈ £16,950/MWh give ≈ 2.8 h/yr, rounded to the enduring 3 h standard.
- [Electricity Capacity Regulations 2014, regulation 6](https://www.legislation.gov.uk/uksi/2014/2043/regulation/6) — statutory reliability standard of 3 hours of expected loss of load per capacity year (canonical legislation.gov.uk URL).
- Publication landing page: [Electricity Market Reform Delivery Plan – GOV.UK](https://www.gov.uk/government/publications/electricity-market-reform-delivery-plan).

### Implied VoLL
The summary reports an **implied VoLL** from the model's own gas fixed costs and the reliability standard:

```
Implied_VoLL (£/MWh) = (g_capex × CRF(wacc, g_life) + g_fom) × 1000 / reliability_hours
```

With defaults (`g_capex=800`, `wacc=7%`, `g_life=25`, `g_fom=15`, `reliability_hours=3`): annualised gas fixed cost ≈ `800 × 0.08581 + 15 = 83.65 £/kW/yr`, so implied VoLL ≈ `83.65 × 1000 / 3 ≈ £27,883/MWh`. The summary shows this next to the input VoLL; when Monte Carlo varies assumptions, it also reports the median and worst-case (max) implied VoLL across iterations.

The government derived the **3 h** standard the other way round: `LOLE ≈ net cost of new entry / VoLL`, using about £47/kW/yr central Gross CONE for a peaking plant and ~£17,000/MWh VoLL (Annex C / EMR Delivery Plan). Our implied figure is higher mainly because this dashboard annualises **CCGT** capex/FOM (illustrative £800/kW) rather than a cheaper OCGT peaker, and it does **not** net off expected capacity-market or scarcity revenues from CONE.

**VoLL study reference.** The £17,000/MWh figure used in the EMR reliability-standard methodology comes from London Economics (2013), *The Value of Lost Load for Electricity in Great Britain*, for Ofgem/DECC (central weighted winter-peak estimate ≈ £16,940–£16,950/MWh, commonly rounded to £17,000/MWh):
- [London Economics VoLL study (GOV.UK assets PDF)](https://assets.publishing.service.gov.uk/media/5a7cc44f40f0b6629523bb04/value_lost_load_electricty_gb.pdf)
- [Same report on Ofgem](https://www.ofgem.gov.uk/sites/default/files/docs/2013/07/london-economics-value-of-lost-load-for-electricity-in-gb_0.pdf)
- Consultation page hosting the report: [Draft EMR Delivery Plan consultation – GOV.UK](https://www.gov.uk/government/consultations/consultation-on-the-draft-electricity-market-reform-delivery)

---

### Stochastic Monte Carlo Simulation
While the deterministic 144-state model treats wind and demand as independent and ignores hourly chronological sequences, the stochastic simulation captures chronological structures, inter-year weather variability, and (optionally) uncertainty in cost assumptions.

#### 1. Seasonal Block Bootstrap
The simulation employs a seasonal block bootstrap technique to preserve chronological correlations, short-term weather patterns (like multi-day wind droughts or diurnal demand cycles), and critical seasonal alignments (since both wind generation and electricity demand are significantly higher in winter):
- Hourly historical data is divided into blocks of 168 hours (one full week). Each of the 14 historical years (2012–2025) has exactly 52 full weeks (indexed 0 to 51).
- Before compiling the blocks, each week's hourly demand is normalized relative to its source year's average demand (demand / sourceYearMean) to account for the ~20% decline in UK grid demand between 2012 and 2025, preventing the artificial inflation of peak-to-average ratios when mixing weeks across eras.
- The block pool consists of all weeks across all available historical years (2012–2025), totaling 728 weeks.
- If no historical data is available, a default pool of 52 weeks is programmatically generated using sine waves.

#### 2. Synthetic Weather Years and Iteration Count
Up to `min(200, iterations)` distinct synthetic weather years are generated (1 year when Vary = Assumptions only). Each year has 52 calendar-matched bootstrap weeks (8736 hours):
- For each synthetic week index `k` from `0` to `51`, a random historical year is selected and a week index is drawn from `[k - 1, k, k + 1]` (wrapping at year ends).
- Normalized weekly demand is scaled to `sys_avg_demand`, then rescaled so the synthetic year's mean demand matches exactly.
- Default **Iterations = 1000** (editable 100–5000). Cost draws are applied across iterations; weather years are reused when iterations exceed the weather-year pool. This keeps phone runtimes to a few seconds while stabilizing percentiles.

#### 3. Assumption Draws and Vary Modes
Each iteration draws **one** coherent assumption set used across the full wind-capacity x-axis:
- Every cost/finance assumption with a Min/Max (WACC, VoLL, wind/gas capex, lives, FOM/VOM, efficiency, gas price, carbon, CF uplift, demand growth) is drawn **uniformly** between Min and Max when assumptions vary.
- `g_ef` (emissions factor) stays fixed (physical).
- **Vary = Weather only**: resample weather; hold all assumptions at their central values.
- **Vary = Assumptions only**: one weather year; resample assumptions each iteration.
- **Vary = Both** (default): resample weather index and assumptions each iteration.

#### 4. CF Uplift and Winter-Weighted Demand Growth
Applied in hourly dispatch (Monte Carlo and tornado):
- **Wind CF uplift (%)**: `cf' = min(1, cf * (1 + uplift/100))`. The deterministic histogram path applies the same uplift to bin midpoints (capped at 1).
- **Demand growth (%)**: after average-demand scaling, add `extra[h] = (g/100) * sys_avg_demand * s_k` where week-of-year shape `s_k_raw = 1 + 0.5*cos(2π(k-2)/52)` (peaks mid-January) is mean-normalised so `mean(s_k)=1`.

#### 5. Hour-by-Hour Dispatch with VoLL
If auto-size is on, `gasCap` is chosen first from that scenario's residual series (see above); otherwise `gasCap = sys_gas_cap`. For each hour:
- `residual = demand - wind_used`
- `gas = min(residual, gasCap)`
- `unserved = residual - gas` (if positive)
- Annual system cost adds `VoLL × unserved_MWh` on top of fixed/variable generation costs (including capital/FOM on the scenario `gasCap`).
Unserved energy (MWh/yr and hours/yr) is reported for the median and worst-case iterations. Worst-case firm capacity (max residual) is always reported. The fixed gas-capacity warning appears only when auto-size is off. When auto-size is on, the summary also reports median and worst-case auto-sized gas capacity built.

#### 6. Dispatch/Cost Decoupling (Performance)
Dispatch physics depends on weather, wind capacity, gas capacity, CF uplift, and demand growth — not on pure cost coefficients. The engine:
- Precomputes synthetic weather years once.
- Caches dispatch energy totals per weather year × wind capacity when uplift/growth equal the central values.
- Re-dispatches only when an iteration's uplift/growth differ, then applies that iteration's costs (including VoLL) cheaply across the x-axis.

#### 7. Percentiles and Always-Report Worst Case
For each wind capacity on the chart, iteration costs are sorted to form:
- **P10 / Median / P90 / P99** bands/lines
- **MAX (worst case)**: the maximum of all iterations — **always reported** on the chart, in the summary, beside the tornado, and in the worked example. P99 is shown **in addition to** max (max depends on sample size; P99 is more stable).

#### 8. Tornado Sensitivity
At the current installed wind capacity, using the **selected year's real hourly series** (not the histogram): for each uncertain assumption, set it to Min then Max with all others at central, recompute system cost (p/kWh), and plot horizontal bars sorted by swing.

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
- **Monte Carlo Overlay**: If the stochastic simulation is run, additional series appear:
  - **MC Median (solid green line)**: The median system cost across iterations.
  - **P10–P90 Range (shaded green area)**: Where system cost falls in 80% of iterations.
  - **MC P99 (dashed amber line)**: A high-tail percentile that is more stable than the sample maximum.
  - **MC MAX / Worst Case (solid red line)**: The maximum cost among all iterations — always shown.
- **Tornado Chart**: Placed below Chart B; no-zoom / touch-to-read like the other Plotly charts.

### Asset-Level LCOE vs. Utilisation Chart
Plots the levelised cost of electricity (p/kWh) against utilization factor (5% to 95%):
- **Wind Curve (green line)**: Shows wind LCOE. Because wind has zero fuel/carbon costs, its LCOE is purely capital-driven and falls in a hyperbola `1/u` as utilization increases.
- **Gas Curve (orange line)**: Shows gas LCOE. Even at low utilization, gas is bound by fuel, carbon, and variable O&M costs (with the default carbon price of `£0/t`, the horizontal asymptote is the running marginal cost of £58.84/MWh or 5.88p/kWh).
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
3. **Gas Fleet Sizing**: By default the gas fleet is auto-sized each scenario to the reliability standard (3 h/yr LOLE). Turning the switch off restores a static `sys_gas_cap`. Auto-sizing is a residual-duration rule, not a full probabilistic resource-adequacy model with generator forced outages.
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
   The Monte Carlo model builds synthetic years from whole-week (168-hour) blocks (up to 200 weather years, reused across iterations). Sampling whole weeks as unbroken blocks preserves the physical duration of wind calm spells and the chronological daily/weekly correlations between wind speeds and grid demand.
7. **Weeks Drawn from All Historical Years**:
   Synthetic weeks are drawn from the pool of *all* available historical years (2012–2025), rather than just the selected dropdown year. This ensures that the simulation captures realistic year-to-year variation and weather risk, rather than simply reshuffling a single calendar year's events.
8. **Seasonal, Calendar-Matched Bootstrap Blocks**:
   The block bootstrap is strictly seasonal: synthetic week `k` (where `k = 0..51`) is drawn at random only from historical weeks within a calendar-matched window of `[k - 1, k, k + 1]`. This ensures the simulation preserves seasonal characteristics, since both wind speeds and grid demand are significantly higher during winter than in summer.
9. **Per-Year Demand Normalisation**:
   Each week's hourly demand is normalized relative to its source year's average demand (demand / sourceYearMean) before assembling the blocks. Since GB electricity demand fell by about 20% between 2012 (~35.7 GW average) and 2025 (~28 GW average), mixing raw-GW weeks from different eras would artificially inflate the worst-case peak demand. Testing showed that this fix reduced the worst-case peak residual from ~50 GW to ~44.46 GW (at 30 GW wind and 28.51 GW average).
10. **Worst-Case Cost Line and Unserved Demand Warnings**:
    Chart B always plots the sample-maximum (worst-case) cost curve alongside P10–P90 and P99, and the summary reports worst-case firm capacity, unserved energy, and warnings. Because "the lights must not go out," the power system must be designed for extreme stress events, not just median conditions.
11. **Fixed, Editable Random Seed**:
    The stochastic simulation uses a fixed, user-editable random seed (defaulting to `42`) driving a deterministic pseudo-random number generator (Mulberry32). This guarantees that simulation results are perfectly reproducible across different devices, allowing users to share and verify exact results.
12. **Placeholder Cost Defaults**:
    The default cost inputs (e.g., £1400/kW wind capex, £800/kW gas capex) are illustrative placeholders rather than official, sourced statistical figures. This design is intended to prevent bias and encourage debating users to research, enter, and agree on their own shared cost assumptions.
13. **Early-Year Data Caveat (Pre-2015)**:
    The documentation highlights an early-year data caveat for 2012–2013 where hourly capacity factors occasionally approach `98%`. This occurs because DUKES transmission capacity was recorded on Dec 31 of each year (understating active capacity earlier in the year) and NESO datasets occasionally count localized generation exceeding the DUKES baseline. Therefore, the years 2015 onwards provide the most reliable historical baseline.
14. **Uniform Min/Max Assumption Uncertainty**:
    Monte Carlo cost uncertainty uses independent uniform draws between user Min and Max for each assumption. This is deliberately simple (no correlations or custom distributions) so reviewers can agree ranges quickly; placeholders are labelled as such.
15. **Dispatch/Cost Decoupling**:
    Energy dispatch is computed from weather and physics-like inputs, then costs (including VoLL) are applied to stored energy totals. This keeps 1000-iteration runs responsive on phones.
16. **Default 1000 Iterations with Weather Reuse**:
    With more uncertain inputs, 100 iterations under-samples the tails. The default is 1000 iterations; up to 200 synthetic weather years are reused across cost draws when needed.
17. **P99 Alongside Always-Reported Worst Case**:
    The chart and summaries always include the sample maximum (worst case). P99 is added because the raw max moves with iteration count; both are shown, never P99 instead of max.
18. **Value of Lost Load (VoLL)**:
    When residual demand exceeds gas capacity, unserved energy is charged at the input VoLL and reported (median and worst-case MWh/yr and hours/yr). The summary also shows the model's implied VoLL from gas fixed costs ÷ reliability hours, alongside the input VoLL.
19. **Auto-size to the GB 3 h LOLE standard**:
    Default gas backup sizing follows the GB Capacity Market reliability standard of 3 hours/year LOLE (EMR Delivery Plan 2013 / Electricity Capacity Regulations 2014). Fixed-capacity warnings remain available when the auto-size switch is off.
19. **Tornado at Selected-Year Hourly Dispatch**:
    One-at-a-time Min/Max swings at the current wind capacity use the selected historical year's real hourly data, so sensitivity reflects chronology rather than the independence histogram.
20. **Wind CF Uplift**:
    A simple multiplicative uplift (capped at 1.0) represents newer/offshore turbines without rebuilding the historical CF series.
21. **Winter-Weighted Demand Growth**:
    Extra demand from heat pumps/EVs uses a cosine week-of-year shape peaking in mid-January and normalised to mean 1, applied after average-demand scaling.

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
  Emissions intensity = `0.184 tCO₂/MWh_gas`. Carbon price = `£0/tCO₂` (default).
  ```
  carbon = (0.184 * 0) / 0.55 = 0 £/MWh_electricity (or 0.00 p/kWh)
  ```
- **Total Gas Running Cost**:
  ```
  Running_Gas = fuel + carbon + g_vom = 55.8351 + 0 + 3 = 58.8351 £/MWh (or 5.88 p/kWh)
  ```

### 2. Asset-Level LCOE (Single Point)
- **Wind LCOE at typical 30% capacity factor**:
  ```
  LCOE_Wind = (1400 * 0.085811 + 30) / (8.76 * 0.3) + 5
            = 150.135 / 2.628 + 5 = 62.13 £/MWh (or 6.21 p/kWh)
  ```
- **Gas LCOE at typical 30% capacity factor**:
  ```
  LCOE_Gas = (800 * 0.085811 + 15) / (8.76 * 0.3) + 58.8351
           = 83.649 / 2.628 + 58.8351 = 90.66 £/MWh (or 9.07 p/kWh)
  ```
- **Breakeven Utilisation Point**:
  The utilisation rate where the LCOE of wind and gas intersect:
  ```
  u = ((1400 * 0.085811 + 30) - (800 * 0.085811 + 15)) / (8.76 * (58.8351 - 5))
    = (150.135 - 83.649) / (8.76 * 53.8351)
    = 66.486 / 471.595 = 0.1410 (or 14.10% capacity factor)
  ```

### 3. Deterministic System Model (Year: 2022, Wind: 30 GW, Auto-size ON at 3 h/yr, Average Demand: 28.51 GW)
Loading the 2022 historical grid profile into the 144-state deterministic model (with the page's auto-applied average demand of 28.51 GW) and default auto-size:
- **Total System Demand**: `249.75 TWh`
- **Wind Dispatched**: `92.36 TWh` (meeting `36.98%` of demand)
- **Gas Generation**: `157.39 TWh` (meeting `63.02%` of demand)
- **Curtailed Wind**: `0.24 TWh` (representing `0.26%` of total available wind energy)
- **Auto-sized gas backup**: `40.7 GW`
- **Gas Backup fleet Utilisation**: `44.15%`
- **Overall levelised system cost**: `7.06 p/kWh`
- **Optimal Wind Capacity**: `36 GW` (minimizing system cost to `7.04 p/kWh` under 2022 wind/demand profile)
- **Peak Demand**: `41.82 GW`
- **Input VoLL**: `£17,000/MWh`; **implied VoLL**: `£27,883/MWh` at 3 h/yr

### 4. Stochastic Monte Carlo Simulation (defaults on page, auto-size ON, seed 42, Iterations 1000, Wind 30 GW)
Numbers below were read from a headless run of the page after load (2022 histograms / 28.51 GW average demand, auto-size on, reliability standard 3 h/yr) with the default Min/Max ranges (including carbon Min=Max=`0`).

#### Vary = Both (200 weather years × assumption draws) — ~25 s
- **P10 / Median / P90 / P99 / Worst-case Max**: `5.92` / `7.66` / `9.46` / `10.26` / `10.71` p/kWh
- **Gas utilisation range**: `38.4% – 53.4%`
- **Unserved energy**: median `898 MWh/yr` (`2` h/yr); worst case `4,155 MWh/yr` (`2` h/yr)
- **Worst-case firm capacity needed**: `56.4 GW`
- **Auto-sized gas capacity**: median `47.5 GW`; worst case `55.1 GW`
- **Implied VoLL**: median `£27,761/MWh`; worst case `£41,140/MWh`

#### Vary = Weather only — ~4 s
- **P10 / Median / P90 / P99 / Worst-case Max**: `7.05` / `7.20` / `7.32` / `7.41` / `7.45` p/kWh
- **Unserved energy**: median `950 MWh/yr` (`2` h/yr); worst case `3,316 MWh/yr` (`2` h/yr)
- **Worst-case firm capacity needed**: `44.5 GW`
- **Auto-sized gas capacity**: median `41.6 GW`; worst case `43.6 GW`
- **Implied VoLL**: `£27,883/MWh` (assumptions fixed at central)

#### Vary = Assumptions only — ~20 s
- **P10 / Median / P90 / P99 / Worst-case Max**: `5.89` / `7.58` / `9.28` / `10.17` / `10.59` p/kWh
- **Unserved energy**: median `3,682 MWh/yr` (`2` h/yr); worst case `4,123 MWh/yr` (`2` h/yr)
- **Worst-case firm capacity needed**: `53.5 GW`
- **Auto-sized gas capacity**: median `45.4 GW`; worst case `51.8 GW`
- **Implied VoLL**: median `£27,656/MWh`; worst case `£40,231/MWh`

#### Tornado (2022 hourly at 30 GW; auto-size on; central base ≈ 7.14 p/kWh)
Top three drivers by swing: **Gas price** (`3.91` p/kWh), **WACC** (`0.94` p/kWh), **Gas efficiency** (`0.65` p/kWh). With auto-size on, demand-growth no longer dominates via unserved VoLL (gas capacity rises with residual demand). Carbon price swing is `0.00` p/kWh with the default Min=Max=`0`. The tornado is a local sensitivity view; planning still quotes the MC worst-case max.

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
6. Test your changes locally by opening `index.html` in any web browser and checking the browser's developer console for errors. Optional headless check: `npx playwright install chromium && node scripts/headless_mc_test.mjs` (requires a one-off Playwright install).
7. Bump `APP_VERSION` in `index.html` and add a newest-first entry under [Version History (Changelog)](#version-history-changelog) describing what changed.
8. Commit your changes with descriptive commit messages, push them to your fork, and submit a Pull Request (PR) against the `main` branch.

---

## Version History (Changelog)

### Version 1.7 (2 Jan 2027)
- Default **Auto-size gas backup to reliability standard** (3 h/yr LOLE), with a UI switch and editable reliability hours; fixed gas capacity is ignored when the switch is on and remains available when off.
- Auto-sizes gas for every deterministic wind point, selected-year hourly/tornado evaluation, and Monte Carlo iteration; includes that capacity's capital and fixed O&M in cost; still charges remaining shortfall at VoLL.
- Summary reports auto-sized gas capacity (selected wind; MC median and worst-case max) and implied VoLL next to input VoLL (deterministic plus MC median/worst case when assumptions vary).
- Documented the GB 3 h LOLE standard and £17,000/MWh VoLL primary sources, and re-derived the worked-example / Monte Carlo numbers from a headless default run.

### Version 1.6 (2 Jan 2027)
- Added a visible app version near the page title and in a small footer (`APP_VERSION = "1.6"`).
- Documented version history in this README and required a version/changelog update on every future change.
- Set the default carbon price to `£0/tCO₂` with stochastic Min/Max both `0`, so carbon adds nothing unless edited (Min=Max remains valid; carbon tornado swing is zero).

### Version 1.5 (2 Jan 2027) — PR #6
- Added uniform Min/Max uncertainty ranges on all cost and finance assumptions, with Vary modes (Weather only / Assumptions only / Both).
- Raised the default Monte Carlo run to 1000 iterations and reported P99 plus the sample worst-case maximum everywhere.
- Added Value of Lost Load (VoLL) with unserved-energy reporting, a selected-year tornado chart, wind CF uplift, and winter-weighted demand growth.

### Version 1.4 (1 Jan 2027) — PR #5
- Rewrote the README into a full operational guide and added a **How it works** button on the dashboard.
- Switched the Monte Carlo weather model to an all-years seasonal block bootstrap.
- Normalised each historical week's demand by its source-year average before stitching synthetic years.

### Version 1.3 (1 Jan 2027) — PR #4
- Loaded real UK hourly wind and demand data for 2012–2025 into the dashboard.
- Added a seeded stochastic Monte Carlo simulation alongside the deterministic system charts.

### Version 1.2 (1 Jan 2027) — PR #3
- Added the System over a Year histogram model with wind and demand sliders.
- Introduced the 144-state joint-probability dispatch view and system cost vs wind capacity chart.

### Version 1.1 (1 Jan 2027) — PR #2
- Converted all cost displays from £/MWh to pence per kWh (p/kWh).
- Disabled chart zoom/pan so touch and hover reliably show x/y values.

### Version 1.0 (1 Jan 2027) — PR #1
- Shipped the initial interactive wind vs gas LCOE chart.
- Added the first README covering purpose, inputs, method, and link sharing.
