# Personal Financial Planning Scenario Planner

A welcoming, beginner-friendly website for exploring a simplified personal financial plan. It compares conservative, moderate, and optimistic assumptions and shows how savings might change year by year through age 95.

This is an educational workshop demonstration, not financial advice. It intentionally avoids accounts, databases, tracking, paid services, and API keys. Everything runs privately in the visitor's browser, and no entered information is stored or transmitted.

## What the app includes

- Inputs for age, retirement timing, income, savings, contributions, expenses, retirement spending, and one optional future expense
- Three editable scenario presets with different return, income-growth, and inflation assumptions
- Automatic input validation with plain-language messages
- Estimated savings at retirement and immediately after the major expense
- Inflation-adjusted first-year retirement spending
- A simple 4% guideline check with an estimated gap or surplus
- A responsive year-by-year chart and an accessible data-table version
- Side-by-side comparison of all three scenarios
- Reset, example, and browser print/save-as-PDF controls
- Keyboard-friendly controls, visible focus styles, strong contrast, reduced-motion support, and mobile layouts

## Project files

```text
.
├── index.html                 Main page and accessible content structure
├── styles.css                 Visual design, mobile layout, and print styles
├── app.js                     Validation, calculations, chart, and interactions
├── favicon.svg                Small browser-tab icon
├── tests/
│   └── calculations.test.js   Dependency-free calculation checks
├── README.md                  This beginner-friendly guide
├── LICENSE                    MIT open-source license
├── .gitignore                 Files Git should ignore
└── .nojekyll                  Tells GitHub Pages to serve files as-is
```

No installation or build step is required.

## Preview the website locally

### Easiest option

1. Open this project folder on your computer.
2. Double-click `index.html`.
3. The planner will open in your usual web browser.

The site is designed to work directly from a local file. If your browser has unusually strict local-file settings, use the small local-server option below.

### Optional local-server option

If Python is already installed:

1. Open a Terminal or Command Prompt in this project folder.
2. Run:

   ```bash
   python3 -m http.server 8000
   ```

   On Windows, `python -m http.server 8000` may be the correct command.

3. Visit [http://localhost:8000](http://localhost:8000) in a browser.
4. Press `Ctrl+C` in the terminal when finished.

## Test the app

### Workshop-friendly manual check

1. Open the site and confirm that example results appear immediately.
2. Change current savings and confirm that all result cards, the chart, and the comparison table update.
3. Select Conservative, Moderate, and Optimistic and confirm that the highlighted scenario and assumptions change.
4. Edit an assumption, switch to another scenario, and switch back. Your edit should still be present for that scenario.
5. Enter a retirement age earlier than the current age. A clear validation message should appear.
6. Enter a major expense and switch its timing between age and year.
7. Select **Load example**, then **Reset planner**.
8. Select **Print / Save PDF** and confirm that the browser's print preview contains the results but not the long input form.
9. Narrow the browser window or use its responsive/mobile preview. Inputs and cards should become a single readable column.
10. Press `Tab` repeatedly. Every control should be reachable, and the focused control should have a visible gold outline.

### Automated calculation checks (optional)

If Node.js is installed, run this from the project folder:

```bash
node tests/calculations.test.js
```

The checks cover flat-growth math, contribution limits, inflation, major expenses, post-retirement expense reserves, scenario ordering, and validation. They use only Node's built-in tools; there are no packages to install.

## Publish it free with GitHub Pages

The easiest route needs only a free GitHub account and a web browser.

### 1. Create a GitHub repository

1. Sign in at [github.com](https://github.com/).
2. Select the **+** menu in the upper-right corner, then **New repository**.
3. In **Repository name**, enter `financial-scenario-planner`.
4. Add an optional description such as “An educational personal finance scenario planner.”
5. Choose **Public**. GitHub Pages is available for public repositories on the free plan.
6. Leave **Add a README file**, **Add .gitignore**, and **Choose a license** unchecked because this project already contains those files.
7. Select **Create repository**.

### 2. Upload the project files

1. On the new, empty repository page, select **uploading an existing file**. If that link is not visible, select **Add file** and then **Upload files**.
2. Drag all project files and folders into the upload area. Include hidden files `.gitignore` and `.nojekyll` if your computer shows them.
3. Confirm that `index.html` is at the top level of the upload—not inside an extra project folder.
4. In **Commit changes**, enter `Add financial scenario planner`.
5. Select **Commit changes**.

### 3. Enable GitHub Pages

1. In the repository, select the **Settings** tab.
2. In the left sidebar, select **Pages** under **Code and automation**.
3. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
4. Under **Branch**, choose `main` and the folder `/(root)`.
5. Select **Save**.
6. Wait a minute or two, then refresh the Pages settings screen. GitHub will show a message that the site is live.

### 4. Find the public URL

For a repository named `financial-scenario-planner`, the URL normally follows this pattern:

```text
https://YOUR-GITHUB-USERNAME.github.io/financial-scenario-planner/
```

Replace `YOUR-GITHUB-USERNAME` with the account name shown in GitHub. The exact clickable address also appears at the top of **Settings → Pages** after publishing finishes.

### Optional: publish with Git commands instead

After creating an empty GitHub repository, open a terminal in this project folder and run the commands GitHub shows under “push an existing repository from the command line.” They usually look like this:

```bash
git init
git add .
git commit -m "Add financial scenario planner"
git branch -M main
git remote add origin https://github.com/YOUR-GITHUB-USERNAME/financial-scenario-planner.git
git push -u origin main
```

Then follow the GitHub Pages steps above. Git and GitHub authentication must already be set up for this route.

## Make future changes with Codex

1. Keep a backup or commit the current version in Git.
2. Open this project folder in Codex.
3. Describe the change in everyday language. For example:

   > Change the example current age to 40, add a short explanation below the comparison table, and keep the site accessible and compatible with GitHub Pages.

4. Ask Codex to update the actual files and run the calculation checks—not merely show sample code.
5. Open the site locally and review the change.
6. Upload the changed files to GitHub, or commit and push them. GitHub Pages will publish the new version automatically.

Specific requests produce safer changes. Mention what should change, what should stay the same, and how you want it tested.

## Calculation assumptions and limitations

The model is intentionally understandable rather than comprehensive:

1. It works in whole one-year steps and applies one steady investment return each year. Actual returns vary and losses can occur.
2. The retirement-age balance includes the final modeled working-year contribution. Retirement withdrawals begin in the next annual step.
3. Income and the planned contribution grow with the selected income-growth rate. Expenses and today-dollar goals grow with inflation.
4. Contributions are capped at modeled income minus modeled expenses. Taxes are not modeled, so this is only a rough budget check.
5. The optional major expense is entered in today's dollars, increased with inflation, and subtracted once. Savings do not go below $0; the app does not create or model debt for an unfunded expense.
6. The retirement guideline target is first-year retirement spending divided by 4%. If the major expense occurs after retirement, its estimated value at retirement is added to the target as a reserve.
7. “Appears on track” means projected savings meet that simplified target. “Getting close” means at least 80% of it. These labels are educational, not personalized recommendations.
8. Retirement spending is withdrawn annually through age 95. Longevity beyond 95 is not modeled.
9. The app does not model taxes, Social Security or other public benefits, pensions, debt, health or long-term-care costs, account types, employer matching, investment fees, sequence-of-return risk, emergency funds, estate plans, or changing life circumstances.
10. All displayed amounts are nominal future dollars unless the interface explicitly says “today's dollars.” Rounding may make displayed totals differ by a few dollars from the internal calculation.

## Privacy and compatibility

- No form submission occurs.
- No information is saved to local storage, cookies, a server, or a database.
- No analytics, fonts, scripts, images, or APIs are loaded from other websites.
- The site uses relative file paths, so it works at a GitHub Pages repository URL as well as locally.
- It supports current versions of Chrome, Edge, Firefox, and Safari.

## License

This project is available under the [MIT License](LICENSE). You may reuse and adapt it, including for workshops and teaching, while keeping the license notice.
