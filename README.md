# Wind vs Gas: Levelised Cost of Electricity

This interactive, self-contained dashboard compares the levelised cost of electricity in pence per kilowatt-hour (p/kWh) of wind and gas (CCGT) against utilisation/capacity factor, and models a simplified power system over a full year using frequency distributions (histograms) for wind output and electricity demand.

Once GitHub Pages is enabled (on the `main` branch, root directory), the page is hosted at [https://pjwinstone.github.io/wind-vs-gas/](https://pjwinstone.github.io/wind-vs-gas/).

## 1. System over a Year Analysis

This section models variable wind output and electricity demand throughout the year using relative frequency distributions across 12 bins each.

### Inputs & Parameters
* **System Parameters**: Average demand (GW), Gas backup capacity (GW), Installed wind capacity (GW), and Max wind capacity plotted on the chart (GW).
* **Wind Output Histogram**: 12 sliders covering capacity-factor bins from 0% to 90% in 7.5% increments (midpoints 3.75% to 86.25%). Values specify relative hours in each bin, which are normalised to sum to 100%.
* **Demand Histogram**: 12 sliders covering demand index bins from 60% to 150% of the average demand in 7.5% increments (midpoints 63.75% to 146.25%). Values are normalised and demand levels are rescaled so that the weighted mean demand exactly matches the input average demand.

### Methodology
* **Independence assumption**: Wind output and demand are assumed mathematically independent.
* **144-State Simulation**: For every pair of wind bin $i$ and demand bin $j$, the joint probability $p_{i,j} = w_i \times d_j$ defines the hours in that state ($p_{i,j} \times 8760$).
* **System dispatch**: 
  * Available wind $A_i = W \times CF_i$
  * Used wind $U_{i,j} = \min(A_i, D_j)$
  * Curtailed wind $C_{i,j} = A_i - U_{i,j}$
  * Gas required $G_{i,j} = D_j - U_{i,j}$
* **Metrics**:
  * **Gas utilisation** = Total gas energy (MWh) $\div$ (Gas Backup Capacity (GW) $\times 8760 \times 1000$).
  * **System Cost (p/kWh)** = Total annual costs (including annualised capital and fixed O&M for wind and gas, variable O&M, and fuel + carbon costs for gas generation) $\div$ Total annual demand (MWh) $\div 10$.
  * **Optimal wind capacity**: The installed wind capacity (0 to Max wind capacity) that results in the lowest overall system cost.

### Exclusions & Caveats
* Wind and demand are treated as independent, hiding seasonal/daily correlations (e.g., higher wind and demand in winter).
* Chronological duration of calm spells is ignored, meaning no energy storage or storage-backed dispatch is modeled.
* Gas backup capacity is assumed to be sized to cover peak demand; a warning is displayed if gas backup capacity is below the peak demand level.

## 2. Single Point Analysis (LCOE vs Utilisation)

This section provides a traditional levelised cost of electricity (LCOE) comparison of wind and gas against capacity factor.

### Inputs
* **Finance**: Discount rate / WACC (%)
* **Wind**: Capital cost (£/kW), Lifetime (years), Fixed O&M (£/kW/yr), Variable O&M (£/MWh), Typical capacity factor (%)
* **Gas (CCGT)**: All the above, plus Efficiency (%), Gas price (p/therm), Carbon price (£/tCO₂), and Emissions factor (tCO₂/MWh of gas)

### Methodology
* **Cost in p/kWh** = `cost per MWh ÷ 10`
* **Cost per MWh** = `(capex × CRF + fixed O&M) ÷ (8.76 × utilisation) + variable O&M + fuel + carbon`
* **CRF (Capital Recovery Factor)** = `r(1+r)^n ÷ ((1+r)^n - 1)`
* **Conversions & Scaling**: 1 therm = 29.3071 kWh. Fuel and carbon costs are divided by efficiency.

### General Exclusions
* Default inputs are illustrative example placeholders, not sourced figures.
* The model excludes decommissioning, taxes, subsidies, and transmission grid costs.
* The chart shows generation/system levelised cost, not retail household prices.
* Current assumptions are encoded in the URL hash and can be shared via the **'Copy link'** button.
