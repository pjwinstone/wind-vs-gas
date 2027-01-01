# Wind vs Gas: Levelised Cost of Electricity

This interactive, self-contained chart compares the levelised cost of electricity in pence per kilowatt-hour (p/kWh) of wind and gas (CCGT) against utilisation/capacity factor. Touch or hover on the chart to read off the values.

Once GitHub Pages is enabled (on the `main` branch, root directory), the page is hosted at [https://pjwinstone.github.io/wind-vs-gas/](https://pjwinstone.github.io/wind-vs-gas/).

### Inputs
* **Finance**: Discount rate / WACC (%)
* **Wind**: Capital cost (£/kW), Lifetime (years), Fixed O&M (£/kW/yr), Variable O&M (£/MWh), Typical capacity factor (%)
* **Gas (CCGT)**: All the above, plus Efficiency (%), Gas price (p/therm), Carbon price (£/tCO₂), and Emissions factor (tCO₂/MWh of gas)

### Methodology
* **Cost in p/kWh** = `cost per MWh ÷ 10`
* **Cost per MWh** = `(capex × CRF + fixed O&M) ÷ (8.76 × utilisation) + variable O&M + fuel + carbon`
* **CRF (Capital Recovery Factor)** = `r(1+r)^n ÷ ((1+r)^n - 1)`
* **Conversions & Scaling**: 1 therm = 29.3071 kWh. Fuel and carbon costs are divided by efficiency.

### Exclusions & Defaults
* Default inputs are example placeholders, not sourced figures.
* The simplified model excludes system costs (backup, balancing, grid), curtailment, decommissioning, taxes, and subsidies.
* The chart shows generation cost, not a retail price: household bills also add network charges, supplier costs, policy levies and 5% VAT.
* Use the **'Copy link'** button to share scenarios, encoding assumptions in the URL hash.
