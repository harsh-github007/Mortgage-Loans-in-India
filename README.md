# Mortgage Loans in India

[![Tests](https://github.com/harsh-github007/Mortgage-Loans-in-India/actions/workflows/tests.yml/badge.svg)](https://github.com/harsh-github007/Mortgage-Loans-in-India/actions/workflows/tests.yml)

Compare home loan costs in rupees. Track housing credit in India. Compare seven banks and test losses on four home loan portfolios.

[Project site](https://harsh-github007.github.io/Mortgage-Loans-in-India/) · [Data sources and checks](research/data-sources.md) · [Research paper](research/home-loans-in-india.pdf) · [Survey results](survey/results.md)

![Mortgage stress test with recovery assumptions and unrecovered balances](assets/stress-test.png)

## Start here

| Task | Select | Result |
| --- | --- | --- |
| Check a loan offer | **Loan planner** → **Overview** | Monthly payment, total interest and repayment schedule |
| Check credit growth | **Market & bank health** → **Housing credit** | Reported growth and the effect of the 2023 bank merger |
| Compare lenders | **Market & bank health** → **Bank health** | Two years of bank ratios and the gap to the seven-bank median |
| Test a loss scenario | **Market & bank health** → **Mortgage stress test** | Unrecovered balances for four lenders under the same assumptions |

The dashboard uses historical data. Each market view shows its reporting dates. Select **Export CSV** to save the results for the active view.

## Run the dashboard locally

Use Python 3 to serve the project directory. The browser loads two local data files over HTTP.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [the loan planner](http://127.0.0.1:8000/#overview), [housing credit](http://127.0.0.1:8000/#market), [bank health](http://127.0.0.1:8000/#banks) or the [mortgage stress test](http://127.0.0.1:8000/#stress).

The browser does all calculations. The dashboard does not send your loan details to a server. The project includes [Chart.js](assets/vendor/chart.js-LICENSE.md). No build step or API key is necessary.

## Check the market data

| View | Coverage | Use |
| --- | --- | --- |
| Housing credit → March history | March 2013 to March 2026 | Compare housing balances for 14 March reporting dates. |
| Housing credit → Monthly | July 2025 to May 2026 | Compare balances for 11 consecutive reporting months. |
| Bank health | 31 March 2025 and 31 March 2026 | Compare each bank with its previous results and the seven-bank median. |
| Mortgage stress test | Home loan balances on 31 March 2026 | Apply the same impairment and recovery assumptions to four portfolios. |

The [housing file](assets/housing.json) contains 24 reporting dates. March 2026 occurs in both views. The Reserve Bank of India (RBI) reports outstanding balances for selected banks. The series excludes independent housing finance companies. Priority sector housing forms part of the housing total.

**Why did credit rise sharply in 2024?** Reported housing credit grew by 36.54% in the year to March 2024. Growth was 17.11% after adjustment for a bank merger. [RBI Table 45](https://www.rbi.org.in/scripts/PublicationsView.aspx?id=23219) gives both sets of balances.

**Does a bank’s overall ratio describe its mortgages?** In March 2026, State Bank of India (SBI) reported gross non-performing assets of 1.49% across all advances. Its home loan ratio was 0.60%. See the [bank results](https://sbi.bank.in/documents/17836/53469043/SBI%2BPress%2BRelease%2BQ4FY26.pdf#page=2) and the [home loan disclosure](https://sbi.bank.in/documents/17836/53469043/SBI%2BAnalyst%2BPresentation%2BQ4FY26.pdf/42112857-ac47-31a1-4d7d-4eb4f74d9598?t=1778230228279#page=10).

The [bank file](assets/banks.json) covers Axis Bank, Bank of Baroda, HDFC Bank, ICICI Bank, Kotak Mahindra Bank, Punjab National Bank and SBI. The comparison uses standalone results.

- **Gross NPA** measures gross non-performing assets as a share of gross advances.
- **Net NPA** measures net non-performing assets as a share of net advances.
- **Capital adequacy** measures regulatory capital as a share of risk-weighted assets.

Each bank has equal weight in the median. Changes in ratios use percentage points. A dash in the table or a blank CSV field indicates a missing value. Do not treat it as zero.

### Check a bank against its peers

1. Open **Bank health**.
2. Select **State Bank of India** under **Bank to inspect**.
3. Select **Gross NPA**.
4. Check **Peer comparison**. The March 2026 ratio is 1.49% for SBI. The median is 1.40%. The gap is 0.09 percentage points.
5. Select **SBI disclosure** to check the bank's figures.

## Test a mortgage portfolio

1. Open **Mortgage stress test**.
2. Select **State Bank of India** under **Home loan portfolio**.
3. Set **New impairment** to 50 basis points.
4. Set **Amount recovered** to 60%.
5. Check that **Unrecovered** shows ₹1,888.42 crore.
6. Select a cell in the table to test another combination.
7. Select **Export CSV** to save all scenarios.
8. Filter the `Scenario` column for `Selected` to compare the four banks under the current assumptions.

With the initial settings, 0.5% of SBI’s ₹9,44,210 crore portfolio becomes impaired. This gives ₹4,721.05 crore of new impairment. Recovery of 60% leaves **₹1,888.42 crore** unrecovered.

```text
New impairment = home loan balance × shock in basis points / 10,000
Unrecovered amount = new impairment × (1 − recovery percentage / 100)
```

This example holds balances constant. It excludes provisions, taxes and recovery delays. It does not forecast defaults or a change in regulatory capital.

Only Axis Bank, Bank of Baroda, Punjab National Bank and SBI have separate home loan balances in this dataset. The banks classify loans differently. Do not add these balances to estimate market size.

## Compare loan choices

![Loan planner with a payment schedule and prepayment comparison](assets/screenshot.png)

1. Open **Loan planner**.
2. Enter the loan amount, annual interest rate and term.
3. Select a calculator.
4. Change one assumption at a time.
5. Check the results and the table.
6. Select **Export CSV** to save the results.

For **Rent or buy**, enter the home price and down payment. The calculator uses these values to set the loan amount.

The default example uses ₹50 lakh at 7.55% for 20 years. The equated monthly instalment (EMI) is ₹40,433.

| Calculator | What to check |
| --- | --- |
| Overview | Check interest and principal by year. Select **Monthly** for individual payments. |
| Prepayment | Pay ₹5 lakh after payment 36. Keep the EMI to save about ₹10.90 lakh and 39 months. |
| Rate changes | Change the rate after a selected payment. Compare a fixed payment with a fixed end date. |
| Refinance | Compare payment savings, transfer fees and the balance due at exit. |
| Affordability | Set an income limit for all instalments. Test the effect of a higher rate. |
| Rent or buy | Compare home equity with the renter’s investment balance. Find the home price growth that gives equal wealth. |
| Income tax | Compare the two tax regimes for an eligible salaried resident in 2026–27. |

**Refinance example.** After 36 payments, change the rate to 6.90%. Keep the original end date. Use ₹30,000 in fees and a 6% annual discount rate. The transfer breaks even in month 13. The net saving at month 60 is ₹91,361. The comparison includes the difference in balances at exit.

The loan model uses a monthly reducing balance. It rounds the displayed results. The nine lender rates come from the September 2026 study. Check the rate, fees and reset terms in your own offer.

The tax example assumes a self-occupied home and ordinary salary up to ₹50 lakh. Check eligibility in the [Income-tax Act as amended in 2026](https://www.incometaxindia.gov.in/documents/d/guest/income_tax_act_2025_as_amended_by_fa_act_2026-pdf) and the [budget memorandum](https://www.indiabudget.gov.in/doc/memo.pdf#page=9).

## Supply payment events

When you call [`schedule`](assets/loan.js), give each event a whole month from 1 to 1,200. Enter the annual rate as a percentage. For example, use `8.5` for 8.5%.

The model applies a rate reset before the instalment and adds all extra payments for that month after the instalment. It rejects negative amounts and different rates for the same month. A repeated copy of the same rate has no additional effect. A valid event after the loan closes has no effect.

## Verify the calculations

Use Node.js 22 to run the same command as the test workflow.

```sh
npm test
```

The tests check amortisation, early payments, rate resets, transfer costs, affordability, rent, tax, data coverage and stress scenarios. The data tests check stored values and source references. They do not download new disclosures.

Use the [source notes](research/data-sources.md) to update the historical data. Check the reporting dates before you compare periods.

## Reproduce the study

The [Springer Nature paper](research/home-loans-in-india.pdf) uses a convenience sample of 120 borrowers. Each of four lender groups has 30 responses. The [survey analysis](survey/results.md) uses permutation tests for 11 questions. Two differences remain significant after the Holm adjustment. The sample cannot represent all Indian borrowers.

To repeat the [survey analysis](survey/analyze.py), use Python with NumPy, pandas and Matplotlib.

```sh
python3 survey/analyze.py
```

To build the [paper](research/home-loans-in-india.tex), use TeX Live and latexmk.

```sh
cd research
latexmk -pdf home-loans-in-india.tex
```

Use these estimates for analysis. Confirm loan and tax decisions with a qualified adviser.
