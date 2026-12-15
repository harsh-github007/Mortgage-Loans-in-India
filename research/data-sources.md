# Data sources and checks

## Housing credit

[Housing data](../assets/housing.json) contains 24 observations from the Reserve Bank of India (RBI). Each amount is an outstanding balance in ₹ crore. One crore equals ten million rupees. The balances include existing loans. They cannot measure new lending.

| Source index | RBI publication | Observation dates | Personal loans | Housing | Priority sector housing |
| --- | --- | --- | --- | --- | --- |
| 0 | [Table 46, 18 September 2020](https://www.rbi.org.in/scripts/PublicationsView.aspx?id=19779) | Last reporting Friday each March, 2013–2020 | 4 | 4.2 | 5.3 |
| 1 | [Table 45, 29 August 2025](https://www.rbi.org.in/scripts/PublicationsView.aspx?id=23219) | Last reporting Friday each March, 2021–2025 | 4 | 4.2 | 5.4 |
| 2 | [Table 168, 31 July 2026](https://www.rbi.org.in/scripts/PublicationsView.aspx?id=23993) | 25 July 2025 to 31 May 2026, both panels | 4 | 4.2 | 5.4 |

The last three columns give row numbers. The `source` field points to the table by index. Row 4 includes row 4.2. Row 4.2 already includes priority sector housing. Housing share equals housing divided by personal loans, expressed as a percentage.

The recent RBI sample covers about 95% of non-food credit from scheduled commercial banks. It excludes direct lending by independent housing finance companies. Coverage varies over time. Table 45 records reporting corrections from December 2021. Recent figures are provisional.

Compare March with the prior March. Compare monthly balances with the preceding reporting date. March 2026 appears in both views. The monthly series starts in July 2025. From 31 December 2025, the RBI uses calendar month ends. Intervals vary.

A merger changed the reporting base on 28 July 2023. Table 45 gives balances excluding the merger in parentheses below row 4.2. Use `housingExMerger` for March 2024 and 2025 only. Compare March 2024 with reported March 2023. Compare adjusted March 2025 with adjusted March 2024.

## Bank ratios

[Bank data](../assets/banks.json) compares seven standalone banks on 31 March 2026 and 31 March 2025. Each bank has equal weight in the sample median. Changes in ratios use percentage points.

- **GNPA** divides gross non-performing assets by gross advances.
- **NNPA** divides net non-performing assets by net advances.
- **CRAR** divides total Basel III regulatory capital by risk-weighted assets.

| Bank | Source for bank ratios | Home loan coverage |
| --- | --- | --- |
| Axis Bank | [Key Metrics for Q4FY26, note 9](https://www.axis.bank.in/quarterly-results/2025-2026/q4/index.html) | [Retail home loans, p. 25](https://www.axis.bank.in/docs/default-source/shareholders/financial-results-and-other-information/investor-presentations/2025---2026/investor-presentation-for-the-quarter-ended-31st-march-2026.pdf#page=25). Loans against property are separate. |
| Bank of Baroda | [Capital adequacy and key ratios, pp. 2–4](https://bankofbaroda.bank.in/-/media/Project/BOB/CountryWebsites/India/pdfs2/2026/26-05/Press-Release#page=4) | [Domestic home loans, p. 14](https://nsearchives.nseindia.com/corporate/BANKBARODA_08052026164019_presentationfinal.pdf#page=14) and [housing GNPA, p. 24](https://nsearchives.nseindia.com/corporate/BANKBARODA_08052026164019_presentationfinal.pdf#page=24) exclude purchased pools. Exclude the separate mortgage category. |
| HDFC Bank | [Standalone results, p. 4, item 17(ii) and (iv)](https://www.hdfc.bank.in/content/dam/hdfcbankpws/in/en/personal-banking/about-us/stakeholders-information/disclosures/other-stock-exchange-disclosure/2026/apr/18/financial-results.pdf#page=4) | No separate balance used. |
| ICICI Bank | Asset quality and capital adequacy in [FY26](https://www.icici.bank.in/about-us/news-room/2026/performance-review-quarter-ended-march-31-2026) and [FY25](https://www.icici.bank.in/about-us/article/performance-review-quarter-ended-march-31-2025) | No separate balance used. |
| Kotak Mahindra Bank | [Standalone results, p. 8, item 17(ii) and (iv)](https://www.kotak.bank.in/content/dam/Kotak/investor-relation/Financial-Result/QuarterlyReport/FY-2026/q4/press-table/Q4FY26_Press-Table.pdf#page=8) | [Page 13](https://www.kotak.bank.in/content/dam/Kotak/investor-relation/governance/governance-sebi-tab/2026/fy26-audited-financial-results-earnings-call/investor-presentation-0205-2026signed.pdf#page=13) combines home loans and loans against property. Exclude this total. |
| Punjab National Bank | [Highlights and advances, pp. 2–3](https://pnb.bank.in/downloadprocess.aspx?fid=OqZ9sWrUXV+hK1ZiLmk+1Q%3D%3D#page=2) | Housing loans within core retail credit. |
| State Bank of India | [Balance sheet and ratios, p. 2](https://sbi.bank.in/documents/17836/53469043/SBI%2BPress%2BRelease%2BQ4FY26.pdf#page=2) | [Domestic home loans, p. 10](https://sbi.bank.in/documents/17836/53469043/SBI%2BAnalyst%2BPresentation%2BQ4FY26.pdf/42112857-ac47-31a1-4d7d-4eb4f74d9598?t=1778230228279#page=10). [Annual report, p. 52](https://sbi.bank.in/documents/17836/58092042/Annual%2BReport%2BFY2026.pdf/0f165880-8752-4d67-6d87-422984f5cc3f?t=1778164340579#page=52) gives both years’ housing GNPA. |

A `null` housing balance means no separate amount was used. Keep it blank. Bank classifications differ. Do not sum these balances to estimate market size.

## Sector ratios

The [June 2026 RBI Financial Stability Report](https://www.rbi.org.in/Scripts/PublicationReportDetails.aspx?ID=1325), chapter II, paragraph 2.6 and notes 1–2, covers domestic operations of public, private, foreign and small finance banks. The March figures were provisional on 11 June 2026.

[Chart 2.3](https://www.rbi.org.in/scripts/images/C2Financial_300626_27.jpg) gives GNPA for personal loans in panel (a) and housing by bank group in panel (b). Housing GNPA was 0.8%, compared with 1.0% for personal loans and 1.8% for all advances. These figures measure impaired balances. They cannot predict individual defaults. The credit tables use a different sample. Do not multiply the two series.

## Manual update

1. Record the RBI publication date, URL and row labels. Match each balance to its reporting date. Keep one entry per month. Check revisions against the previous release.
2. Select a common year-end for all seven banks. Copy both years’ standalone percentages. Save links and page numbers. Verify home loan figures separately.
3. Check the RBI sector date, coverage and chart labels. Update the source notes and dashboard dates.
4. Compare every changed value with its source. Update the expected dates and values in [the market tests](../tests/market.test.mjs). Run `node --test tests/market.test.mjs` from the project root. Check the CSV exports for housing, bank ratios and mortgage stress.
