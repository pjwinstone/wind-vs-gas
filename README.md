# The cost of electricity for different amounts of installed wind capacity

**Current version: 1.9.4 (2 Jan 2027).** See [Version History (Changelog)](#version-history-changelog). On every future change, bump `APP_VERSION` in `index.html` and add a matching changelog entry.

This interactive, self-contained dashboard compares the generation costs of electricity in the United Kingdom under different wind and gas scenarios. Gas backup is split between a combined-cycle gas turbine and an open-cycle gas turbine. It provides a single-point levelised cost of electricity comparison as well as system-wide annual simulations. The system-wide models simulate the integration of variable wind generation and electricity demand across a full year, using both the Figure 1 simple curve (where hour-by-hour order is not known) and a random simulation. The random simulation is sometimes called a Monte Carlo simulation: the page repeats the year many times, with different weather or cost assumptions, and then reports the middle result and the worst result. The default is 1000 simulated years.

The live application is hosted at [https://pjwinstone.github.io/wind-vs-gas/](https://pjwinstone.github.io/wind-vs-gas/). All inputs, historical years, and slider configurations are dynamically encoded into the URL hash, allowing users to save, share, and discuss exact scenarios.

---

## Table of Contents

1. [Quick Start & Scenario Sharing](#1-quick-start--scenario-sharing)
2. [Page Layout & Structure](#2-page-layout--structure)
3. [Inputs, Parameters & Defaults](#3-inputs-parameters--defaults)
4. [Mathematical Methodology & Formulas](#4-mathematical-methodology--formulas)
   - [Capital Recovery Factor (CRF)](#capital-recovery-factor-crf)
   - [Weighted average cost of capital (WACC)](#weighted-average-cost-of-capital-wacc)
   - [Single-Point Levelised Cost of Electricity (LCOE)](#single-point-levelised-cost-of-electricity-lcoe)
   - [Gas Fuel and Carbon Running Costs](#gas-fuel-and-carbon-running-costs)
   - [Unit Conversion (pence/kWh vs £/MWh)](#unit-conversion-pencekwh-vs-mwh)
   - [144-State Deterministic Dispatch Model](#144-state-deterministic-dispatch-model)
   - [Auto-sized Gas Backup (Reliability Standard)](#auto-sized-gas-backup-reliability-standard)
   - [Combined-cycle and open-cycle screening split](#combined-cycle-and-open-cycle-screening-split)
   - [Implied value of lost load](#implied-value-of-lost-load)
   - [Random simulation](#stochastic-monte-carlo-simulation)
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
4. On the **Main** tab, edit the single parameters table. Each row has the plain-English name, central value, minimum, maximum, and units. Tap a dotted parameter name to open a short explanation. Tap the name again, or tap elsewhere, to close it. Only one explanation is open at a time.
5. In **System settings**, choose **Vary** (Weather only / Assumptions only / Both), set **Iterations** (default 1000), then click **Run simulated years**.
6. Share your exact configuration: click **Copy link with these assumptions**. This generates a shareable URL containing the complete set of parameters, including the open tab and app version (`v=`), encoded in the URL hash (e.g., `#v=1.8.2&wacc=7&w_capex=1400&tab=main`). Anyone opening this link will see the identical inputs, sliders, and chart curves. A hash from an older app version (or with no `v=`) is ignored and the page starts from defaults.
7. To revert to the default state, click **Reset to defaults** in the sticky top menu (also available under System settings).

---

## 2. Page Layout & Structure

The page is a single column with three tabs. There is no left sidebar. The sticky top menu keeps action buttons (**How it works**, **Run simulation**, **Reset to defaults**) separate from a classic tab strip (**The year**, **Wind and demand**, **Cost of one plant**), with a dividing line between the two rows. The open tab is stored in the URL hash. The layout is meant to work on an iPhone and on an older iPad, in portrait and landscape.

### The year tab (default)
Top to bottom:
- **System cost vs wind capacity** (Figure 1): system cost on the left axis and gas utilisation / wind share on the right axis, as installed wind capacity sweeps up to the chosen maximum. After a random simulation run it also shows the median, the 10th to 90th percentile range, the 99th percentile, and the worst-case maximum.
- **Annual energy breakdown** (Figure 2): demand against wind used, combined-cycle backup, open-cycle backup, and curtailed wind.
- **Wind capacity for Figures 2 and 3 and the summary**: a slider plus number box directly above Figure 3. It snaps to the wind steps already computed (usually every 5 GW). Moving it updates Figures 2 and 3 and the summary from stored per-step results without re-running the simulation and without the mismatch warning, and moves the red dotted markers on Figures 1 and 4 so they line up. Figure 4’s curves themselves do not depend on this control. It stays in the URL hash.
- **Tornado sensitivity** (Figure 3): one-at-a-time minimum and maximum swings at the selected wind capacity, using the selected year's hourly series. Bars stay sorted by size; each bar is labelled with its fixed **P** number.
- **Swing against wind** (Figure 4): how each assumption’s signed tornado effect changes as installed wind capacity sweeps from 0 GW to the chart maximum (default step 5 GW), with a dotted line at the selected wind capacity. The legend is ordered by P number in two columns.
- **Summary**: always includes the worst case when a random simulation run is present. It reports the screening crossover, the combined-cycle and open-cycle capacity split, energy from each gas type, input and implied value of lost load, and random simulation medians and worst cases. Top drivers use the same P numbers.
- **System settings**: load year, wind-capacity sweep maximum, auto-size switch, reliability hours, fixed gas capacity used only when auto-size is off, iterations, seed, and vary mode.
- **Parameters table** (The year tab): every yearly-model assumption appears once with a fixed reference number **P1, P2, …** in table order (a Ref column). Other columns are the full plain-English name, central value, minimum, maximum, and units. Demand growth, average demand, and gas price each appear only once. Wind capacity for Figures 2 and 3 is the view control above Figure 3, not a row in this table. Gas backup capacity is auto-sized for each scenario when the switch is on. The wind capacity factor for the single-plant comparison (`w_cf`) and Figure 7 chart axis settings (`x_min`, `x_max`, `y_max`) live on the Cost of one plant tab instead.
- **Year of real grid data**: the selector appears on The year tab and again on Wind and demand; both are the same logical control and stay in sync.

Tap a dotted parameter name, or a dotted spelled-out term in a chart key or the summary, to read a short explanation (the bubble text is prefixed with the P number when the term is a numbered assumption). The same tap, or a tap elsewhere, closes it.

Screenshot as text, The year tab: title and version; three tabs with The year selected; system-cost chart; energy chart; wind-capacity slider; tornado; swing-against-wind chart with two-column legend; summary paragraph; settings block; parameters table with Ref column.

### Wind and demand tab
- Load-year selector, mirrored with the Main tab.
- Wind capacity factor and demand histograms, side by side on iPad and stacked on a phone.
- Histogram sliders for the 12 wind bins and 12 demand bins. Moving a slider switches the year to Custom.

Screenshot as text, Wind and demand tab: year dropdown; two histogram charts; slider table.

### Cost of one plant tab
- Levelised-cost chart of wind and combined-cycle gas against utilisation, with a marker at the typical wind capacity factor.
- Text summary of gas running cost and the utilisation where the two lines cross.
- Chart window limits are in the same parameters table on the Main tab.

Screenshot as text, Cost of one plant tab: chart filling the width; dotted terms for levelised cost of electricity and combined-cycle gas turbine; running-cost summary.

---

## 3. Inputs, Parameters & Defaults

### Parameter reference numbers (P1…P24)
Every assumption in the on-page parameters table has a fixed reference number in **table order from top to bottom**. The mapping is defined once in code (`PARAM_KEYS` in `index.html`) so the table Ref column, Figure 3 bar labels, Figure 4 legend, tap-explanation bubbles, summary sentences, and this README all use the same IDs. Figure 3 and Figure 4 use short chart names (about 35 characters with the P prefix, from `CHART_SHORT_LABELS`); the parameters table and hover/tap text keep the full names. Figure 3 lists assumptions in that fixed **P-number order** (P1 at the top) so bars stay comparable while the wind-capacity slider moves; the summary still names the top three drivers by absolute size at the selected wind capacity. Figure 4’s legend is also ordered by P number.

| Ref | HTML ID | Name |
| :--- | :--- | :--- |
| **P1** | `sys_avg_demand` | Average electricity demand |
| **P2** | `g_demand` | Demand growth (weighted towards winter) |
| **P3** | `wacc` | Weighted average cost of capital |
| **P4** | `voll` | Value of lost load |
| **P5** | `w_capex` | Wind capital cost |
| **P6** | `w_life` | Wind operating lifetime |
| **P7** | `w_fom` | Wind fixed operations and maintenance |
| **P8** | `w_vom` | Wind variable operations and maintenance |
| **P9** | `w_cf_uplift` | Extra wind output compared with the recorded year |
| **P10** | `g_capex` | Combined-cycle gas turbine capital cost |
| **P11** | `g_life` | Combined-cycle gas turbine operating lifetime |
| **P12** | `g_fom` | Combined-cycle gas turbine fixed operations and maintenance |
| **P13** | `g_vom` | Combined-cycle gas turbine variable operations and maintenance |
| **P14** | `g_eff` | Combined-cycle gas turbine efficiency |
| **P15** | `g_price` | Natural gas price / Gas price |
| **P16** | `g_carbon` | Carbon price |
| **P17** | `g_ef` | Carbon dioxide released per megawatt-hour of gas burned |
| **P18** | `g_start` | Combined-cycle gas turbine start cost |
| **P19** | `g_cycle` | Combined-cycle start cost spread over each megawatt-hour |
| **P20** | `o_capex` | Open-cycle gas turbine capital cost |
| **P21** | `o_life` | Open-cycle gas turbine operating lifetime |
| **P22** | `o_fom` | Open-cycle gas turbine fixed operations and maintenance |
| **P23** | `o_vom` | Open-cycle gas turbine variable operations and maintenance |
| **P24** | `o_eff` | Open-cycle gas turbine efficiency |

The following table details every input element in the dashboard's user interface, including its units, default value, and function:

| Parameter / Input Name | HTML ID | UI Section | Units | Default Value | Functional Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **P3 Weighted average cost of capital** | `wacc` | Parameters | % | `7` | Blended interest rate investors and lenders require. It sets the yearly capital charge through the capital recovery factor, so it hits capital-heavy wind harder than fuel-heavy gas. Placeholder. Min/Max `5` / `9`. |
| **P5 Capital cost (Wind)** | `w_capex` | Wind | £/kW | `1400` | Upfront overnight construction cost of wind capacity. |
| **P6 Lifetime (Wind)** | `w_life` | Wind | Years | `25` | Estimated economic operating lifespan of the wind assets. |
| **P7 Fixed O&M (Wind)** | `w_fom` | Wind | £/kW/yr | `30` | Annual fixed operations and maintenance costs per kW of installed wind capacity. |
| **P8 Variable O&M (Wind)** | `w_vom` | Wind | £/MWh | `5` | Operations and maintenance costs incurred per unit of generated wind energy. |
| **Wind capacity factor for the single-plant comparison** | `w_cf` | Cost of one plant | % of full output over a year | `30` | Used only on Figure 7 (single-plant LCOE). The yearly model uses real weather hours instead. Element id / URL key unchanged. |
| **P10 Capital cost (Gas)** | `g_capex` | Gas (CCGT) | £/kW | `800` | Upfront overnight construction cost of combined cycle gas turbine capacity. |
| **P11 Lifetime (Gas)** | `g_life` | Gas (CCGT) | Years | `25` | Estimated economic operating lifespan of the gas turbine assets. |
| **P12 Fixed O&M (Gas)** | `g_fom` | Gas (CCGT) | £/kW/yr | `15` | Annual fixed operations and maintenance costs per kW of gas fleet capacity. |
| **P13 Variable O&M (Gas)** | `g_vom` | Gas (CCGT) | £/MWh | `3` | Non-fuel, non-carbon variable O&M costs incurred per MWh of gas electricity. |
| **P14 Efficiency, HHV-ish** | `g_eff` | Gas (CCGT) | % | `55` | The thermal conversion efficiency of the gas fleet (converting gas fuel heat energy into electricity). |
| **P15 Gas price** | `g_price` | Gas (CCGT) | p/therm | `90` | Wholesale fuel cost of natural gas per therm. |
| **P16 Carbon price** | `g_carbon` | Gas (CCGT) | £/tCO₂ | `0` | The carbon tax or emissions trading system price per tonne of CO₂ emitted. Default `0` so carbon adds nothing unless you set a price. |
| **P17 Carbon dioxide released per megawatt-hour of gas burned** | `g_ef` | Parameters | tCO₂/MWh_gas | `0.184` | Carbon intensity of natural gas, expressed in tonnes of CO₂ per MWh of thermal fuel input. |
| **Lowest running share shown on Figure 7** | `x_min` | Cost of one plant → Chart settings | % | `5` | Left bound of the x-axis for Figure 7. Not a cost assumption. |
| **Highest running share shown on Figure 7** | `x_max` | Cost of one plant → Chart settings | % | `95` | Right bound of the x-axis for Figure 7. Not a cost assumption. |
| **Top of Figure 7** | `y_max` | Cost of one plant → Chart settings | p/kWh | `0` | Upper limit of Figure 7’s y-axis. `0` enables automatic scaling. Not a cost assumption. |
| **P1 Average electricity demand** | `sys_avg_demand` | Parameters | GW | year average (2022 is `28.51`; the fallback before a year loads is `30`) | Target average demand. Loading a historical year sets the central value to that year's average. Min/Max `26` / `31`, drawn each random simulation iteration when assumptions vary. |
| **Gas backup capacity** | `sys_gas_cap` | System Parameters | GW | `45` | Fixed installed capacity of the dispatchable backup gas fleet. Ignored (greyed out) when auto-size is on. |
| **Auto-size gas backup** | `auto_gas` | System Parameters | 0/1 | `1` (on) | When on, each scenario run chooses the smallest gas capacity that meets the reliability standard (hours/yr with residual demand above gas capacity). Encoded in the Copy-link URL. |
| **Reliability standard** | `reliability_hours` | System Parameters | hours/yr | `3` | Target loss-of-load hours per year used for auto-sizing and for the implied-VoLL calculation (GB Capacity Market standard). |
| **Wind capacity for Figures 2 and 3 and the summary** | `sys_wind_cap` | View control above Figure 3 | GW | `30` | Slider + number box above Figure 3. Sets the wind level for Figure 2, Figure 3 and the summary, and moves the red dotted markers on Figure 1 and Figure 4 so they line up. Figure 4’s curves themselves do not depend on this control. Snaps to computed wind steps (usually 5 GW). Changing it updates those views from stored per-step results without re-running the simulation and without the results-mismatch warning; it remains in the URL hash. Figure 1’s curves still sweep all wind capacities up to the chart maximum. Element id / URL key remain `sys_wind_cap`. |
| **Max wind capacity for chart** | `sys_max_wind` | System Parameters | GW | `100` | The rightmost limit of the wind capacity axis on Figure 1 and Figure 4. |
| **Random seed** | `random_seed` | Stochastic Simulation | Integer | `42` | The seed for the deterministic pseudo-random generator, ensuring reproducible random simulation runs. |
| **Iterations** | `iterations` | Stochastic Simulation | Integer | `1000` | Number of random simulation iterations (allowed range 100–5000). |
| **Vary** | `vary_mode` | Stochastic Simulation | Enum | `Both` | `Weather only`, `Assumptions only`, or `Both` — which uncertainty sources are sampled. |
| **P4 Value of lost load (VoLL)** | `voll` | Finance | £/MWh | `17000` | Central VoLL charged on unserved energy when residual demand exceeds gas capacity. Default matches the GB EMR reliability-standard methodology (~£17,000/MWh from the London Economics 2013 study). |
| **Value of lost load Min / Max** | `voll_min`, `voll_max` | Parameters | £/MWh | `6000` / `30000` | Placeholder random simulation range for the value of lost load. |
| **P9 Wind CF uplift** | `w_cf_uplift` | Wind | % | `0` | Placeholder uplift for newer/offshore turbines; applied multiplicatively to CF and capped at 100%. |
| **Wind CF uplift Min / Max** | `w_cf_uplift_min`, `w_cf_uplift_max` | Parameters | % | `0` / `20` | Placeholder random simulation range for CF uplift. |
| **P2 Demand growth (weighted towards winter)** | `g_demand` | Parameters | % | `0` | Placeholder extra demand from heat pumps/EVs; winter-weighted in hourly models. |
| **Demand growth Min / Max** | `g_demand_min`, `g_demand_max` | Parameters | % | `0` / `30` | Placeholder random simulation range for demand growth. |
| **Weighted average cost of capital Min / Max** | `wacc_min`, `wacc_max` | Parameters | % | `5` / `9` | Plus or minus two standard deviations for the random simulation normal draw. The central value still drives the deterministic and levelised-cost lines. |
| **Average demand Min / Max** | `sys_avg_demand_min`, `sys_avg_demand_max` | Parameters | GW | `26` / `31` | Normal-draw range for average demand. |
| **P18 Combined-cycle start cost** | `g_start` | Parameters | £/MW/start | `55` | Hourly-model warm-start cost. Default is the NREL Kumar 2012 Gas-CC warm-start median of $55/MW in 2011 dollars, used as pounds with that currency caveat. Min/Max `32` / `93` follow the study 25th and 75th percentiles. |
| **P19 Combined-cycle start cost spread over each megawatt-hour** | `g_cycle` | Parameters | £/MWh | `4` | Used in the Figure 1 simple curve, where the hour-by-hour order is not known, so each start cannot be counted. Flat adder on combined-cycle generation on that curve. Placeholder, because start cost per MWh depends on the operating regime. Min/Max `0` / `15`. |
| **P20 Open-cycle capital cost** | `o_capex` | Parameters | £/kW | `500` | DESNZ Electricity Generation Costs 2023 medium construction cost. Min/Max `300` / `800` are the published low and high construction costs. |
| **P21 Open-cycle lifetime** | `o_life` | Parameters | years | `25` | DESNZ 2023 lifetime. Min/Max `20` / `30` are placeholders. |
| **P22 Open-cycle fixed operations and maintenance** | `o_fom` | Parameters | £/kW/yr | `7.3` | DESNZ 2023 £7,300/MW/yr. Min/Max `5` / `12` are placeholders. |
| **P23 Open-cycle variable operations and maintenance** | `o_vom` | Parameters | £/MWh | `1` | DESNZ 2023. Min/Max `0.5` / `3` are placeholders. |
| **P24 Open-cycle efficiency** | `o_eff` | Parameters | % | `34` | DESNZ 2023. Min/Max `30` / `40` are placeholders. |
| **Wind capex Min / Max** | `w_capex_min`, `w_capex_max` | Parameters | £/kW | `1200` / `1800` | Placeholder MC range. |
| **Wind life Min / Max** | `w_life_min`, `w_life_max` | Parameters | Years | `20` / `30` | Placeholder MC range. |
| **Wind FOM Min / Max** | `w_fom_min`, `w_fom_max` | Parameters | £/kW/yr | `25` / `40` | Placeholder MC range. |
| **Wind VOM Min / Max** | `w_vom_min`, `w_vom_max` | Parameters | £/MWh | `3` / `7` | Placeholder MC range. |
| **Gas capex Min / Max** | `g_capex_min`, `g_capex_max` | Parameters | £/kW | `600` / `1000` | Placeholder MC range. |
| **Gas life Min / Max** | `g_life_min`, `g_life_max` | Parameters | Years | `20` / `30` | Placeholder MC range. |
| **Gas FOM Min / Max** | `g_fom_min`, `g_fom_max` | Parameters | £/kW/yr | `10` / `20` | Placeholder MC range. |
| **Gas VOM Min / Max** | `g_vom_min`, `g_vom_max` | Parameters | £/MWh | `2` / `5` | Placeholder MC range. |
| **Gas efficiency Min / Max** | `g_eff_min`, `g_eff_max` | Parameters | % | `50` / `60` | Placeholder MC range. |
| **Gas price Min / Max** | `g_price_min`, `g_price_max` | Parameters | p/therm | `50` / `150` | Placeholder MC range. |
| **Carbon price Min / Max** | `g_carbon_min`, `g_carbon_max` | Parameters | £/tCO₂ | `0` / `0` | Default MC range is pinned at `0` (no carbon cost). Editable; Min may equal Max (tornado swing is then zero). |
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

### Weighted average cost of capital (WACC)
The weighted average cost of capital is the blended interest rate that investors and lenders require. It sets how much every pound of capital cost adds to each year's bill, through the capital recovery factor. A higher rate therefore hits capital-heavy wind harder than fuel-heavy gas, because wind's cost is mostly upfront construction while gas cost is mostly fuel burned later. The dashboard default of 7% is an illustrative placeholder, not a sourced financing rate.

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
- **Combined-cycle power (GW)**: `CCGT = min(R, ccgtCap)`.
- **Open-cycle power (GW)**: `OCGT = min(max(0, R - CCGT), ocgtCap)`. Combined-cycle plant is dispatched first.
- **Unserved Power (GW)**: residual minus combined-cycle and open-cycle output.

#### 5. Annual Energy Totals
The state values are multiplied by state hours and integrated over all 144 states to find annual energy figures in megawatt-hours (MWh):
```
Total Annual Demand (MWh)       = sum_{i,j} (D_levels[j] * hours_state * 1000)
Total Annual Wind Used (MWh)     = sum_{i,j} (min(W * CF_i, D_levels[j]) * hours_state * 1000)
Total Annual Wind Curtailed (MWh) = sum_{i,j} ((W * CF_i - min(W * CF_i, D_levels[j])) * hours_state * 1000)
Total Annual Gas Generation (MWh) = combined-cycle generation + open-cycle generation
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
- `Combined-cycle fixed cost (£/year) = ccgtCap * 1,000,000 * (g_capex * CRF_g + g_fom)`
- `Open-cycle fixed cost (£/year) = ocgtCap * 1,000,000 * (o_capex * CRF_o + o_fom)`
- `Wind_Variable_Cost (£/year) = w_vom * Wind_Used_MWh`
- `Combined-cycle variable cost (£/year) = (g_vom + fuel_ccgt + carbon_ccgt + g_cycle) * Combined_cycle_MWh` in the histogram model. The hourly model replaces the flat cycling adder with `g_start * ccgtCap_MW * number of combined-cycle starts`.
- `Open-cycle variable cost (£/year) = (o_vom + fuel_ocgt + carbon_ocgt) * Open_cycle_MWh`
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
When **Auto-size gas backup to reliability standard** is on (default), the fixed `sys_gas_cap` input is ignored. For **every** scenario evaluation — each wind capacity on the deterministic curve, the selected-year hourly tornado runs, every random simulation iteration at each chart wind capacity, and the summary run at the selected wind capacity — the model chooses the **smallest** gas capacity such that the hours per year with residual demand (`demand − used wind`) **above** that capacity are at most the reliability standard (default **3 hours/year**).

- **Hourly samples** (selected year / random simulation): with `n` hours in the sample, the allowed hours in-sample are `reliability_hours × n / 8760`. Capacity is the residual value that leaves at most that many hours strictly above it (equivalently, the residual at index `floor(allowed)` from the top of the descending residual list). Example: for a full-year sample near 8760 hours and a 3 h/yr standard, capacity ≈ the residual with at most 3 hours/year above it.
- **Histogram model**: the same rule uses **probability-weighted** hours (`p_i × p_j × 8760`) across the 144 states.
- Capital and fixed O&M of the auto-sized fleet are included in system cost. Any remaining shortfall hours (the LOLE-tolerant hours, plus discrete-bin effects in the histogram) are still charged at VoLL and reported.
- When the switch is **off**, behaviour matches previous versions: fixed `sys_gas_cap`, and the gas-capacity warning can appear.

**GB reference.** The default 3 hours/year matches the Great Britain Capacity Market reliability standard (Loss of Load Expectation, LOLE), set by the UK government in the December 2013 Electricity Market Reform Delivery Plan and enacted for the Capacity Market in the Electricity Capacity Regulations 2014 (regulation 6):
- [EMR Delivery Plan (Dec 2013) PDF](https://assets.publishing.service.gov.uk/media/5a7b9fe0e5274a7318b8fdfa/181213_2013_EMR_Delivery_Plan_FINAL.pdf) — sets LOLE of 3 hours/year for GB.
- [Annex C: Reliability standard methodology](https://assets.publishing.service.gov.uk/media/5a7c4a16ed915d338141dd0a/Annex_C_-_reliability_standard_methodology.pdf) — LOLE = CONE / VoLL; central Gross CONE ≈ £47/kW/yr and VoLL ≈ £16,950/MWh give ≈ 2.8 h/yr, rounded to the enduring 3 h standard.
- [Electricity Capacity Regulations 2014, regulation 6](https://www.legislation.gov.uk/uksi/2014/2043/regulation/6) — statutory reliability standard of 3 hours of expected loss of load per capacity year (canonical legislation.gov.uk URL).
- Publication landing page: [Electricity Market Reform Delivery Plan – GOV.UK](https://www.gov.uk/government/publications/electricity-market-reform-delivery-plan).

### Combined-cycle and open-cycle screening split
Total gas capacity, whether auto-sized or fixed, is split with a screening curve on the residual-demand duration curve. Capacity that runs fewer hours per year than the crossover goes to the open-cycle plant. The rest goes to the combined-cycle plant.

```
crossover hours = (combined-cycle annual fixed cost − open-cycle annual fixed cost) × 1000
                  / (open-cycle running cost − combined-cycle running cost)
```

Fixed costs are in £/kW/yr and running costs are in £/MWh, so the formula multiplies by 1000 to give hours. Combined-cycle running cost includes the histogram cycling adder, so the crossover is a cost property in both models. If open-cycle plant is cheaper on both fixed and running cost, the whole fleet is open-cycle. If combined-cycle plant is cheaper on both, the whole fleet is combined-cycle.

With defaults: combined-cycle fixed cost ≈ `83.65 £/kW/yr`, open-cycle fixed cost ≈ `50.21 £/kW/yr`, combined-cycle running cost including the £4/MWh adder ≈ `62.84 £/MWh`, open-cycle running cost ≈ `91.32 £/MWh`, crossover ≈ `1174` hours/year (`13.4%`).

Open-cycle plant can start from cold in about 10–20 minutes. Combined-cycle plant backing up wind is treated as kept warm or part-loaded, and the hourly model charges the warm-start cost. Sources:
- [DESNZ Electricity Generation Costs 2023](https://www.gov.uk/government/publications/electricity-generation-costs-2023) and [Annex A](https://assets.publishing.service.gov.uk/media/6555cb6d046ed4000d8b99bb/annex-a-additional-estimates-and-key-assumptions.xlsx): open-cycle 300 MW plant, 2021 prices, commissioning 2025. Construction medium £500/kW (low £300, high £800), life 25 years, fixed operating cost £7,300/MW/yr, variable operating cost £1/MWh, efficiency 34%. Pre-development cost is not included. Combined-cycle defaults stay the earlier illustrative placeholders.
- [NREL / Kumar 2012, Power Plant Cycling Costs (OSTI)](https://www.osti.gov/biblio/1046269): Gas-CC warm start median $55/MW, 25th percentile $32, 75th percentile $93, in 2011 dollars.
- [Leigh Fisher 2016 generation cost update](https://www.gov.uk/government/publications/leigh-fisher-and-jacobs-2016-electricity-generation-cost-update): open-cycle cold start about 20 minutes; start cost cannot be stated as £/MWh without the operating regime, so the histogram adder is a placeholder.

### Implied value of lost load
The summary reports an implied value of lost load from the open-cycle plant, which is the marginal backup plant, and the reliability standard:

```
Implied value of lost load (£/MWh) = (o_capex × CRF(wacc, o_life) + o_fom) × 1000 / reliability_hours
```

With defaults (`o_capex=500`, `wacc=7%`, `o_life=25`, `o_fom=7.3`, `reliability_hours=3`): annualised open-cycle fixed cost ≈ `500 × 0.08581 + 7.3 = 50.21 £/kW/yr`, so the implied value ≈ `50.21 × 1000 / 3 ≈ £16,735/MWh`. The summary shows this next to the input value; when random simulation varies assumptions, it also reports the median and worst-case implied value.

The government derived the **3 h** standard the other way round: `LOLE ≈ net cost of new entry / VoLL`, using about £47/kW/yr central Gross CONE for a peaking plant and ~£17,000/MWh VoLL (Annex C / EMR Delivery Plan). This dashboard uses the open-cycle fixed cost and does **not** net off expected capacity-market or scarcity revenues from CONE.

**VoLL study reference.** The £17,000/MWh figure used in the EMR reliability-standard methodology comes from London Economics (2013), *The Value of Lost Load for Electricity in Great Britain*, for Ofgem/DECC (central weighted winter-peak estimate ≈ £16,940–£16,950/MWh, commonly rounded to £17,000/MWh):
- [London Economics VoLL study (GOV.UK assets PDF)](https://assets.publishing.service.gov.uk/media/5a7cc44f40f0b6629523bb04/value_lost_load_electricty_gb.pdf)
- [Same report on Ofgem](https://www.ofgem.gov.uk/sites/default/files/docs/2013/07/london-economics-value-of-lost-load-for-electricity-in-gb_0.pdf)
- Consultation page hosting the report: [Draft EMR Delivery Plan consultation – GOV.UK](https://www.gov.uk/government/consultations/consultation-on-the-draft-electricity-market-reform-delivery)

---

### Random simulation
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
- Every assumption with a Min/Max, including average demand, is drawn from a **normal** distribution when assumptions vary. The mean is `(min + max) / 2` and the standard deviation is `(max - min) / 4`, so the minimum and maximum are about plus or minus two standard deviations. Draws are clipped only to physical limits (no negatives, efficiencies between 1% and 100%, lifetimes at least 1 year, average demand at least 0.1 GW), not back to the minimum and maximum. If minimum equals maximum, that value is used. The tornado still moves one parameter at a time to its minimum and maximum.
- `g_ef` (emissions factor) stays fixed (physical).
- **Vary = Weather only**: resample weather; hold all assumptions at their central values.
- **Vary = Assumptions only**: one weather year; resample assumptions each iteration.
- **Vary = Both** (default): resample weather index and assumptions each iteration.

#### 4. CF Uplift and Winter-Weighted Demand Growth
Applied in hourly dispatch (random simulation and tornado):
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
At the current installed wind capacity, using the **selected year's real hourly series** (not the histogram): for each uncertain assumption, set it to Min then Max with all others at central, recompute system cost (p/kWh), and plot horizontal bars in fixed P-number order (including zero-length bars). The x-axis uses a fixed range taken from the overall minimum and maximum cost change across every computed wind step and assumption in the current results (with a little padding), recomputed only when defaults load or a simulation finishes.

---

## 5. Charts & Visualizations Guide

Figures are numbered in page order (Main tab, then Distributions, then Cost of one plant).

### Figure 1: Cost of electricity against installed wind capacity
Analyzes system economics as wind capacity scales from 0 to `sys_max_wind` GW. The **electricity cost** on the left axis is the **average cost over a year**: total yearly system cost divided by total yearly demand (shown in pence per kilowatt-hour).
- **Electricity cost, treating wind and demand as unrelated (solid blue line)**: That average electricity cost (p/kWh, left axis) under the deterministic independent model, which uses the specific selected year's distributions (or manual custom slider settings).
- **Gas Utilisation (dashed orange line)**: The capacity factor of the gas fleet (%, right axis) under the deterministic selected year's model.
- **Wind Share (dotted green line)**: The percentage of annual demand met by wind (%, right axis) under the deterministic selected year's model.
- **Red Dotted Vertical Line**: Highlights the current selected wind capacity (`sys_wind_cap`).
- **Random simulation overlay**: On default inputs these curves load instantly from `data/default_results.json`. They do not recompute when you edit inputs; press **Run simulation** in the sticky menu bar (chunked, with a progress indicator). If the displayed curves no longer match the form values, the menu shows a warning until you run again or restore matching inputs:
  - **Median (solid green line)**: The median electricity cost across iterations.
  - **10th to 90th percentile range (shaded area)**: Where electricity cost falls in 80% of iterations.
  - **99th percentile (dashed line)**: A high-tail percentile that is more stable than the sample maximum.
  - **Worst case (solid red line)**: The maximum cost among all iterations — always shown.

### Figure 2: Where the year’s electricity comes from
A vertical stacked bar chart that visually audits energy balances:
- **Left Bar (Demand)**: Represents the total annual energy demanded by the system (in TWh/year).
- **Right Bar (System Energy)**: Stacked bar showing how demand was satisfied. It stacks **Wind Used**, **combined-cycle backup**, and **open-cycle backup**. **Curtailed Wind** is stacked on top; since curtailed wind was not delivered to meet demand, it exceeds the demand bar.

### Figure 3: How much each assumption moves the yearly cost
Tornado chart below Figure 2 on The year tab; no-zoom / touch-to-read like the other Plotly charts. The chart title names the selected wind capacity, the usual (central) yearly cost, and — when a random simulation is available — the **possible range** (lowest to highest yearly cost across all simulated years at that wind capacity), updating instantly as the wind-capacity slider moves. Each assumption is shown as two overlaid bars from the usual (central) cost: one for the assumption at its **minimum** and one for the assumption at its **maximum**, with a legend and hover/tap text that include those min and max values and the resulting costs. Thin **whiskers with end caps** on each colour show how far that side’s cost change ranges across **all** computed wind capacities, so you can see where the selected wind capacity sits within the range. Bars stay in fixed **P-number order** (P1 at the top through the ranged assumptions) so the chart does not reshuffle when the wind-capacity slider above it moves, and zero-swing rows (for example carbon price when Min equals Max) remain visible. The x-axis range is fixed from the overall minimum and maximum cost change across **all** computed wind steps and assumptions in the current results (with a little padding), and is recomputed only when precomputed defaults load or **Run simulation** finishes — not as the slider moves. Y-axis labels use the short chart names (for example `P19 Combined-cycle start cost per MWh`); hover/tap text still uses the full assumption name and states the whisker ranges. On very narrow phones the label may shorten further (for example `P19 Start/MWh`). The chart-box height follows the Plotly layout height so the bottom rows, x-axis and legend are not clipped. Default-input tornado values are stored per wind step in `data/default_results.json` (drawn from the Figure 4 min/max cost series). At the default inputs the fixed x-axis span is about **−2.83 to +4.05** pence per kilowatt-hour (5% padding on the raw overall min/max of about −2.51 to +3.74).

### Figure 4: How much each assumption moves the cost at different amounts of wind
Band chart directly under Figure 3 on The year tab. Controls above the chart set which parameters are drawn: **Show top N** (0–24, default 6) by absolute min-to-max swing at the selected wind capacity, plus **Select all** and **Select none**; the legend still toggles individuals afterward (`legend.groupclick: togglegroup`). The wind-capacity view control sits above Figure 3; moving it still shifts this chart’s red dotted marker so it lines up with Figures 1–3, and refreshes which parameters count as the current top N when that mode is active. For each assumption with a Min/Max range it plots a **shaded band** between (cost with the assumption at its minimum minus the usual cost) and (cost with it at its maximum minus the usual cost) against installed wind capacity from 0 GW to `sys_max_wind`, using the same selected-year hourly method as Figure 3. The band edges are thin lines in that parameter’s colour — **dashed** for the minimum side, **solid** for the maximum side — with a clear zero line. The y-axis title is *Change in cost from usual (p/kWh)*; the caption under the chart spells out the full meaning. Each of the 24 parameters has a distinct colour (`SWING_LINE_COLORS`). The default sweep uses a 5 GW step for speed (the same step as the random-simulation overlay on Figure 1). The legend is ordered by **P number** and laid out in **two columns**. Legend names use the short P-prefixed chart labels; hover text still uses the full assumption name. Like the random-simulation overlay, these curves load from `data/default_results.json` on default inputs and recompute only when **Run simulation** is pressed (chunked and cancellable, with a progress indicator).

At the default inputs (2022 weather, 30 GW selected wind, auto-sized gas backup), a headless regenerate of `data/default_results.json` shows:

- **Drivers that grow with wind**: wind capital cost’s signed effect (max minus min) rises from about **0.00** p/kWh at 0 GW to **0.62** at 30 GW, **1.24** at 60 GW and **1.86** at 90 GW (raising wind capital always raises cost once wind is installed). The cost of capital rises from about **0.43** at 0 GW to **0.89**, **1.37** and **1.86** p/kWh over the same points, as more of the bill is capital recovery on wind. Wind fixed O&M and a longer wind lifetime (which *lowers* cost when raised) also become larger in absolute size as wind capacity grows.
- **Drivers that shrink with wind**: gas price remains the largest absolute driver at low and medium wind, but its signed effect falls from about **6.25** p/kWh at 0 GW to **3.98** at 30 GW, **2.24** at 60 GW and **1.46** at 90 GW as gas generates a smaller share of energy. Combined-cycle efficiency (raising it *lowers* cost) shrinks from about **−1.01** to **−0.63**, **−0.33** and **−0.19** p/kWh. Combined-cycle capital cost similarly fades from about **0.52** to **0.37**, **0.28** and **0.23** p/kWh.
- **Demand-side sign flip**: demand growth is near zero at low wind (**−0.02** at 0 GW, **+0.05** at 30 GW) but becomes a large *negative* effect at high wind (**−0.28** at 60 GW, **−0.83** at 90 GW). Average demand follows the same pattern (**0.00**, **+0.04**, **−0.26**, **−0.66** p/kWh). When the effect is negative, raising demand lowers the cost *per kilowatt-hour* because fixed build and keep-ready costs — especially wind capital at high installed capacity — are spread over more electricity, while gas backup is auto-sized to the reliability standard rather than held fixed. At the default 30 GW point the demand-growth effect is still a small cost increase.
- **Top six by absolute size at 30 GW** (the default selection drawn on load): **P15** gas price (**+3.98**); **P3** cost of capital (**+0.88**); **P14** combined-cycle efficiency (**−0.63**); **P5** wind capital cost (**+0.62**); **P9** extra wind output (**−0.39**); **P10** combined-cycle capital cost (**+0.37**). So raising gas price, the cost of capital, wind capital or combined-cycle capital raises the yearly cost; raising combined-cycle efficiency or extra wind output lowers it.

### Figures 5–6: Wind and demand distributions
These small bar charts (Wind and demand tab) plot the normalised relative frequencies (y-axis, %) against the bin values (x-axis). Figure 5 is wind capacity-factor midpoints; Figure 6 is demand as a percentage of average demand.

### Figure 7: Cost of generating electricity against how fully the plant runs
Plots the levelised cost of electricity (p/kWh) against utilization factor (5% to 95%):
- **Wind Curve (green line)**: Shows wind LCOE. Because wind has zero fuel/carbon costs, its LCOE is purely capital-driven and falls in a hyperbola `1/u` as utilization increases.
- **Gas Curve (orange line)**: Shows gas LCOE. Even at low utilization, gas is bound by fuel, carbon, and variable O&M costs (with the default carbon price of `£0/t`, the horizontal asymptote is the running marginal cost of £58.84/MWh or 5.88p/kWh).
- **Single-plant capacity-factor marker**: A green circular marker at `w_cf` (Wind capacity factor for the single-plant comparison), highlighting the cost at that share of full output.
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
   The deterministic 144-state model assumes wind output and demand are mathematically independent. While this is a useful simplification for plotting a fast, continuous baseline (the System Cost line on Figure 1), the stochastic random simulation is the one to trust because it preserves the actual chronological paired hours from the grid data, maintaining real-world weather and demand correlations.
5. **Precomputed Historical GB Grid Data**:
   Actual GB power grid data from NESO and DUKES for the years 2012–2025 is precomputed and saved directly into the repository (`data/uk_data.json`) by a script rather than fetched live from APIs. This guarantees page speed, makes the application completely robust against remote API downtime, and provides an auditable, unchangeable historical record.
5a. **Precomputed Default Simulation Results**:
   Default-input random simulation curves, summary numbers, the tornado, and Figure 4 swing curves are stored in `data/default_results.json` and drawn instantly on load when the current inputs match those defaults (including a same-version URL hash that only carries defaults). The file is fetched with a cache-busting `?v=APP_VERSION` query and `cache: 'no-store'`. It records `app_version` and a fingerprint of the `DEFAULTS` object; if either does not match the running page, or the live inputs differ from the stored snapshot, the cache is skipped and the page **runs the simulation once at startup** (with the progress indicator) so results always appear. After that first load, editing an input never auto-runs again: the sticky top menu holds **How it works**, **Run simulation**, and **Reset to defaults**, then the tab strip, and shows *Displayed results do not match the values set. Press Run simulation to update.* until a run finishes for the current inputs or the inputs are set back to match. The URL hash includes `v=APP_VERSION`; a missing or mismatched version clears the hash and loads defaults. Runs stay chunked and cancellable with a percent progress indicator (random simulation, then sensitivity curves). Regenerate with `node scripts/precompute_defaults.mjs` so the stored file always comes from `index.html`'s own model code.
6. **Weekly Block Bootstrapping**:
   The random simulation model builds synthetic years from whole-week (168-hour) blocks (up to 200 weather years, reused across iterations). Sampling whole weeks as unbroken blocks preserves the physical duration of wind calm spells and the chronological daily/weekly correlations between wind speeds and grid demand.
7. **Weeks Drawn from All Historical Years**:
   Synthetic weeks are drawn from the pool of *all* available historical years (2012–2025), rather than just the selected dropdown year. This ensures that the simulation captures realistic year-to-year variation and weather risk, rather than simply reshuffling a single calendar year's events.
8. **Seasonal, Calendar-Matched Bootstrap Blocks**:
   The block bootstrap is strictly seasonal: synthetic week `k` (where `k = 0..51`) is drawn at random only from historical weeks within a calendar-matched window of `[k - 1, k, k + 1]`. This ensures the simulation preserves seasonal characteristics, since both wind speeds and grid demand are significantly higher during winter than in summer.
9. **Per-Year Demand Normalisation**:
   Each week's hourly demand is normalized relative to its source year's average demand (demand / sourceYearMean) before assembling the blocks. Since GB electricity demand fell by about 20% between 2012 (~35.7 GW average) and 2025 (~28 GW average), mixing raw-GW weeks from different eras would artificially inflate the worst-case peak demand. Testing showed that this fix reduced the worst-case peak residual from ~50 GW to ~44.46 GW (at 30 GW wind and 28.51 GW average).
10. **Worst-Case Cost Line and Unserved Demand Warnings**:
    Figure 1 always plots the sample-maximum (worst-case) cost curve alongside the 10th to 90th percentile range and the 99th percentile, and the summary reports worst-case firm capacity, unserved energy, and warnings. Because "the lights must not go out," the power system must be designed for extreme stress events, not just median conditions.
11. **Fixed, Editable Random Seed**:
    The stochastic simulation uses a fixed, user-editable random seed (defaulting to `42`) driving a deterministic pseudo-random number generator (Mulberry32). This guarantees that simulation results are perfectly reproducible across different devices, allowing users to share and verify exact results.
12. **Placeholder Cost Defaults**:
    The default cost inputs (e.g., £1400/kW wind capex, £800/kW gas capex) are illustrative placeholders rather than official, sourced statistical figures. This design is intended to prevent bias and encourage debating users to research, enter, and agree on their own shared cost assumptions.
13. **Early-Year Data Caveat (Pre-2015)**:
    The documentation highlights an early-year data caveat for 2012–2013 where hourly capacity factors occasionally approach `98%`. This occurs because DUKES transmission capacity was recorded on Dec 31 of each year (understating active capacity earlier in the year) and NESO datasets occasionally count localized generation exceeding the DUKES baseline. Therefore, the years 2015 onwards provide the most reliable historical baseline.
14. **Normal Min/Max Assumption Uncertainty**:
    random simulation uncertainty uses independent normal draws. The minimum and maximum are treated as about plus or minus two standard deviations around their midpoint. Draws are clipped only to physical limits, not to the entered range. The tornado still uses the minimum and maximum, one parameter at a time.
15. **Dispatch/Cost Decoupling**:
    Energy dispatch is computed from weather and physics-like inputs, then costs (including VoLL) are applied to stored energy totals. This keeps 1000-iteration runs responsive on phones.
16. **Default 1000 Iterations with Weather Reuse**:
    With more uncertain inputs, 100 iterations under-samples the tails. The default is 1000 iterations; up to 200 synthetic weather years are reused across cost draws when needed.
17. **P99 Alongside Always-Reported Worst Case**:
    The chart and summaries always include the sample maximum (worst case). P99 is added because the raw max moves with iteration count; both are shown, never P99 instead of max.
18. **Value of Lost Load (VoLL)**:
    When residual demand exceeds gas capacity, unserved energy is charged at the input value of lost load and reported (median and worst-case MWh/yr and hours/yr). The summary also shows the implied value of lost load from open-cycle fixed cost ÷ reliability hours, alongside the input value.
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

### 3. Simple yearly model (Year: 2022, Wind: 30 GW, automatic gas size at 3 hours a year, Average Demand: 28.51 GW)
Loading the 2022 historical grid profile into the simple yearly model (with the page's automatic average demand of 28.51 GW) and the default automatic gas size:
- **Total demand**: `249.75 TWh`
- **Wind used**: `92.36 TWh` (meeting `36.98%` of demand)
- **Gas generation**: `157.39 TWh`, of which combined-cycle `151.91 TWh` and open-cycle `5.48 TWh`
- **Wind that could not be used**: `0.24 TWh` (`0.26%` of available wind)
- **Gas backup chosen**: `40.7 GW`, split into combined-cycle `27.7 GW` and open-cycle `13.0 GW`
- **Cost split**: plants that would run fewer than `1174` hours a year (`13.4%` of the year) go to open-cycle gas
- **How fully the gas plants run**: `44.15%`
- **Yearly cost**: `7.20 p/kWh`
- **Wind capacity with the lowest yearly cost**: `41 GW` at `7.13 p/kWh`
- **Highest demand**: `41.82 GW`
- **Value of lost load entered**: `£17,000/MWh`; **value implied by open-cycle backup**: `£16,735/MWh` at 3 hours a year

### 4. Random simulation (defaults on page, automatic gas size on, starting number 42, 1000 simulated years, Wind 30 GW)
Numbers below were read from a headless run of the page after load (2022 patterns, 28.51 GW average demand, automatic gas size on, reliability hours 3) with the default minimum and maximum ranges, including carbon fixed at `0`.

#### Weather and assumptions (200 weather years)
- **10th percentile / median / 90th percentile / 99th percentile / worst case**: `6.13` / `7.55` / `8.92` / `10.08` / `10.63` p/kWh
- **How fully the gas plants ran**: `37.1% – 52.1%`
- **Demand that could not be met**: median `908 MWh/yr` (`2` hours); worst case `4,216 MWh/yr` (`2` hours)
- **Largest gap between demand and wind**: `64.3 GW`
- **Gas backup size**: median `47.5 GW`; worst case `62.7 GW`
- **Combined-cycle capacity**: median `31.2 GW`; worst case `56.3 GW`
- **Open-cycle capacity**: median `15.8 GW`; worst case `51.6 GW`
- **Implied value of lost load**: median `£18,514/MWh`; worst case `£32,334/MWh`

#### Weather only
- **10th percentile / median / 90th percentile / 99th percentile / worst case**: `6.93` / `7.06` / `7.20` / `7.29` / `7.31` p/kWh
- **Demand that could not be met**: median `950 MWh/yr` (`2` hours); worst case `3,316 MWh/yr` (`2` hours)
- **Largest gap between demand and wind**: `44.5 GW`
- **Gas backup size**: median `41.6 GW`; worst case `43.6 GW`
- **Combined-cycle capacity**: median `26.7 GW`; worst case `28.8 GW`
- **Open-cycle capacity**: median `14.7 GW`; worst case `17.0 GW`
- **Implied value of lost load**: `£16,735/MWh` (assumptions held at the usual values)

#### Assumptions only
- **10th percentile / median / 90th percentile / 99th percentile / worst case**: `6.15` / `7.54` / `9.09` / `10.53` / `11.34` p/kWh
- **Demand that could not be met**: median `3,658 MWh/yr` (`2` hours); worst case `4,374 MWh/yr` (`2` hours)
- **Largest gap between demand and wind**: `60.1 GW`
- **Gas backup size**: median `45.0 GW`; worst case `58.4 GW`
- **Combined-cycle capacity**: median `30.9 GW`; worst case `58.4 GW`
- **Open-cycle capacity**: median `13.6 GW`; worst case `50.2 GW`
- **Implied value of lost load**: median `£18,991/MWh`; worst case `£31,571/MWh`

#### Which assumptions move the yearly cost (2022 hourly weather at 30 GW; usual cost about 6.99 p/kWh)
The three largest changes: **P15 Gas price** (`3.98` p/kWh), **P3 weighted average cost of capital** (`0.88` p/kWh), **P14 combined-cycle efficiency** (`0.63` p/kWh). **P16** Carbon price changes the cost by `0.00` p/kWh while its minimum and maximum are both `0`. The worst case across all the simulated years is the figure to plan for, because the lights must stay on even in the worst year.

---

## 10. How to Contribute

If you would like to improve the model or change its assumptions:
1. Fork the repository on GitHub: [https://github.com/pjwinstone/wind-vs-gas](https://github.com/pjwinstone/wind-vs-gas)
2. Clone your fork locally:
   ```bash
   git clone https://github.com/pjwinstone/wind-vs-gas.git
   ```
3. Create a feature branch for your changes:
   ```bash
   git checkout -b feature/my-cool-improvement
   ```
4. If modifying parameters or adding features, edit the core code in `index.html`.
5. If updating historical data processing:
   - Edit the pipeline script in `scripts/build_data.py`.
   - Run the script with `python3 scripts/build_data.py` to regenerate `data/uk_data.json`.
6. After changing defaults, the simulation model, tornado logic, or Figure 4 swing curves, regenerate the instant-load cache:
   ```bash
   npx playwright install chromium
   node scripts/precompute_defaults.mjs
   ```
   That writes `data/default_results.json` from the page’s own model so the stored curves cannot drift from `index.html`.
7. Test your changes locally by opening `index.html` in any web browser and checking the browser's developer console for errors. Optional headless check: `node scripts/headless_mc_test.mjs` (requires Playwright as above).
8. Bump `APP_VERSION` in `index.html` and add a newest-first entry under [Version History (Changelog)](#version-history-changelog) describing what changed.
9. Commit your changes with descriptive commit messages, push them to your fork, and submit a Pull Request (PR) against the `main` branch.

---

## Version History (Changelog)

### Version 1.9.4 (2 Jan 2027)
- Figure 3 title now appends the simulation **possible range** (lowest to highest yearly cost across all runs) after the usual cost at the selected wind capacity, for example `Usual cost 6.99 pence per kilowatt-hour; possible range 4.23 to 10.63.` The range comes from stored `min_line` / `max_line` per wind step and updates with the wind-capacity slider without re-running the simulation; if no simulation results are loaded, the range is omitted.
- Summary yearly-cost line also names the possible minimum alongside the simulation worst case when random-simulation results are present.

### Version 1.9.3 (2 Jan 2027)
- Figure 3 (tornado) now keeps a **fixed P-number y-axis order** (P1 at the top) and keeps every ranged assumption row visible even when its bar is zero, so bars can be compared while the wind-capacity slider redraws the chart.
- Figure 3’s **x-axis range is fixed** to the overall minimum and maximum cost change across all computed wind steps and assumptions in the current results (with a little padding). That range is set when precomputed defaults load or a simulation finishes, not when the wind-capacity slider moves.
- Figure 3 bars still show the selected wind capacity; thin **whiskers** show each colour’s range of cost change across all computed wind capacities. Caption, hover/tap text and this README explain the whiskers. Summary still names the top three drivers by absolute size at the selected wind capacity.
- Gave every assumption a short chart label (`CHART_SHORT_LABELS`, about 35 characters with the P prefix) for the Figure 3 y-axis and Figure 4 legend, so long names such as P19 no longer wrap over neighbouring rows; the parameters table and hover/tap text keep the full names.
- Sized the Figure 3 chart-box to the Plotly layout height (and stopped clipping with `overflow: hidden`) so rows P19–P24, the x-axis, and the min/max legend stay visible.
- Figure 4 now draws a **shaded band** per parameter between cost-at-minimum and cost-at-maximum (minus usual cost), with a dashed minimum-side edge, a solid maximum-side edge, a zero line, and y-axis title **Change in cost from usual (p/kWh)**. Each parameter has a distinct colour.
- Added Figure 4 controls above the chart: **Show top N** (0–24, default 6 by absolute swing at the selected wind), **Select all**, and **Select none**; the legend still toggles individuals.

### Version 1.9.2 (2 Jan 2027)
- Moved the wind-capacity view control from above Figure 2 to directly above Figure 3 (the tornado), and relabelled it **Wind capacity for Figures 2 and 3 and the summary**. Figure 4’s curves do not depend on this control; moving it still updates Figures 2 and 3 and the summary from stored per-step results without re-running the simulation, and still moves the red dotted markers on Figures 1 and 4 so they line up.
- Updated the on-page note, tap explanation, and README layout wording to match the new position and label.

### Version 1.9.1 (2 Jan 2027)
- Gave every Assumptions-table parameter a fixed reference number **P1…P24** from a single `PARAM_KEYS` list (table order). The Ref column, Figure 3 labels, Figure 4 legend/hover text, tap bubbles, summary sentences, and README use the same mapping. (From 1.9.3, Figure 3 itself also uses fixed P-number order rather than sorting by size.)
- Laid out the Figure 4 legend in two columns (`entrywidthmode: fraction`, `entrywidth: 0.5`) and ordered legend entries by P number.
- Moved **Wind capacity for Figures 2 to 4 and the summary** (`sys_wind_cap`) out of the parameters table to a slider + number box directly above Figure 2. It snaps to computed wind steps (usually 5 GW), stays in the URL hash, and is excluded from the results-mismatch check.
- Changing that control updates Figures 1–4 and the summary instantly from stored per-step results (energy breakdown, gas split, tornado min/max costs from Figure 4, and simulation percentiles) without re-running the simulation. Extended `data/default_results.json` with `energy_by_wind`, `summaries_by_wind`, and swing `baseCosts` / per-series `cMin`/`cMax`.

### Version 1.9 (2 Jan 2027)
- Added **Figure 4** under the tornado on The year tab: signed tornado effect (cost at assumption max minus cost at min) against installed wind capacity, with a zero line, a dotted line at the selected wind capacity, top-six absolute effects drawn by default, and other assumptions available from the legend.
- Made **Figure 3** show direction with separate colours for the assumption at its minimum and at its maximum, a legend, and min/max values in the hover/tap text.
- Renumbered later charts (distributions are Figures 5–6; single-plant LCOE is Figure 7) and updated page and README references, including wind capacity for Figures 2 to 4.
- Extended `data/default_results.json` with the new swing curves (regenerate via `node scripts/precompute_defaults.mjs`); recomputed only on **Run simulation**, chunked and cancellable like the random simulation.
- Summary and README now state whether raising each top driver raises or lowers cost, and explain the demand-growth / average-demand sign pattern at high wind using numbers from a headless default run.

### Version 1.8.2 (2 Jan 2027)
- Put `v=APP_VERSION` in the URL hash. On load, a missing or mismatched hash version is ignored and cleared so old bookmarks (for example from 1.7) no longer leave inputs out of sync with `data/default_results.json`. Same-version hashes still restore saved inputs; missing keys take defaults.
- Fetch `default_results.json` with `?v=APP_VERSION` and `cache: 'no-store'` to avoid a stale cached file whose `app_version` fails the match check.
- If precomputed defaults cannot be applied at startup for any reason (including a shared link with non-default inputs), run the simulation automatically once with the progress indicator so results always show on load. Later input edits still only set the mismatch warning until **Run simulation**.
- Added **Reset to defaults** to the sticky top menu bar.
- Restyled the menu so action buttons are compact solid controls (**Run simulation** primary) and the tabs are a classic underlined / raised strip with a clear divider between the two rows; tap targets stay at least 44 px.
- Tightened Figure 3 tornado labels and left margin / bar height at phone width, and gave Figure 2 a little more right margin so it is not clipped at 390 px.
- Renamed the page title (and this README) to *The cost of electricity for different amounts of installed wind capacity*, relabelled Figure 1’s left axis and matching legend wording to **Electricity cost**, and documented that the chart’s electricity cost is the average over a year (total yearly system cost ÷ total yearly demand).
- Renamed the `sys_wind_cap` input label to **Wind capacity for Figures 2 and 3 and the summary (gigawatts)** and updated its tap explanation: it sets the red dotted marker on Figure 1 and the wind level for Figure 2, Figure 3 and the summary, while Figure 1’s curves still sweep all wind capacities. Element id and URL hash key unchanged.
- Moved `w_cf` onto the Cost of one plant tab as **Wind capacity factor for the single-plant comparison (percent of full output over a year)**, and moved `x_min` / `x_max` / `y_max` there under **Chart settings** (axis settings, not assumptions). Renamed `g_cycle`, `g_demand`, and `g_ef`; removed “yearly pattern model” phrasing from the page in favour of explaining the Figure 1 simple curve. Clarified that the Year of real grid data control on Wind and demand stays in sync with The year tab. Element ids and URL keys unchanged.

### Version 1.8.1 (2 Jan 2027)
- Made every Plotly chart fit the page width on phones: responsive sizing, autosize, 100% container width, and relayout on resize and tab switch.
- Stacked legends below the plots, wrapped long titles onto two lines on narrow screens, and wrapped tornado labels so Figure 1 and Figure 3 are no longer clipped at 390 px.

### Version 1.8 (2 Jan 2027)
- Added an open-cycle gas turbine peaker, a combined-cycle start cost, and a histogram cycling adder, with sourced defaults where a public figure exists and placeholders labelled where it does not.
- Split total gas capacity between combined-cycle and open-cycle plant with a screening curve, dispatched combined-cycle first, and reported the crossover, the capacity split, and separate energy totals.
- Computed the implied value of lost load from the open-cycle fixed cost.
- Added a minimum and maximum for average demand, and drew every ranged assumption from a normal distribution whose minimum and maximum are about plus or minus two standard deviations.
- Replaced the sidebar and separate uncertainty panel with three tabs and one parameters table. Parameter names and spelled-out terms open a tap explanation on iPad and iPhone.
- Rewrote the on-page labels, chart legends, summary and explanations in plain English, and re-derived the worked example and random simulation numbers from a headless default run. Corrected the clone URL.
- Numbered the charts Figure 1–6 in page order and matched those numbers in this README.
- Precomputed default-input simulation curves, summary numbers, and tornado into `data/default_results.json` for instant load when inputs match defaults, with version/fingerprint checks. Simulation does not auto-run when inputs change: a sticky top menu holds How it works, Run simulation, and the tabs, with a mismatch warning and chunked runs that show progress. Added `scripts/precompute_defaults.mjs` to regenerate the cache from the page model.

### Version 1.7 (2 Jan 2027)
- Default **Auto-size gas backup to reliability standard** (3 h/yr LOLE), with a UI switch and editable reliability hours; fixed gas capacity is ignored when the switch is on and remains available when off.
- Auto-sizes gas for every deterministic wind point, selected-year hourly/tornado evaluation, and random simulation iteration; includes that capacity's capital and fixed O&M in cost; still charges remaining shortfall at VoLL.
- Summary reports auto-sized gas capacity (selected wind; MC median and worst-case max) and implied VoLL next to input VoLL (deterministic plus MC median/worst case when assumptions vary).
- Documented the GB 3 h LOLE standard and £17,000/MWh VoLL primary sources, and re-derived the worked-example / random simulation numbers from a headless default run.

### Version 1.6 (2 Jan 2027)
- Added a visible app version near the page title and in a small footer (`APP_VERSION = "1.6"`).
- Documented version history in this README and required a version/changelog update on every future change.
- Set the default carbon price to `£0/tCO₂` with stochastic Min/Max both `0`, so carbon adds nothing unless edited (Min=Max remains valid; carbon tornado swing is zero).

### Version 1.5 (2 Jan 2027) — PR #6
- Added uniform Min/Max uncertainty ranges on all cost and finance assumptions, with Vary modes (Weather only / Assumptions only / Both).
- Raised the default random simulation run to 1000 iterations and reported P99 plus the sample worst-case maximum everywhere.
- Added Value of Lost Load (VoLL) with unserved-energy reporting, a selected-year tornado chart, wind CF uplift, and winter-weighted demand growth.

### Version 1.4 (1 Jan 2027) — PR #5
- Rewrote the README into a full operational guide and added a **How it works** button on the dashboard.
- Switched the random simulation weather model to an all-years seasonal block bootstrap.
- Normalised each historical week's demand by its source-year average before stitching synthetic years.

### Version 1.3 (1 Jan 2027) — PR #4
- Loaded real UK hourly wind and demand data for 2012–2025 into the dashboard.
- Added a seeded stochastic random simulation alongside the deterministic system charts.

### Version 1.2 (1 Jan 2027) — PR #3
- Added the System over a Year histogram model with wind and demand sliders.
- Introduced the 144-state joint-probability dispatch view and system cost vs wind capacity chart.

### Version 1.1 (1 Jan 2027) — PR #2
- Converted all cost displays from £/MWh to pence per kWh (p/kWh).
- Disabled chart zoom/pan so touch and hover reliably show x/y values.

### Version 1.0 (1 Jan 2027) — PR #1
- Shipped the initial interactive wind vs gas LCOE chart.
- Added the first README covering purpose, inputs, method, and link sharing.
