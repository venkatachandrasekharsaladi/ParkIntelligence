# ParkIntelligence

A clean-light React + TypeScript dashboard for a historical-data smart parking prototype. The frontend is static and designed for GitHub Pages; it does not use Streamlit or a Python server.

## Architecture

- **Google Colab:** data retrieval, cleaning, feature engineering, Random Forest training, and execution of the three specialised agents.
- **JSON exports:** transfer notebook outputs into `public/data/`.
- **React + Vite:** renders six dashboard sections and an interactive agent workflow.
- **GitHub Pages:** hosts the static production build.

## 1. Export data from Colab

Run the notebook through the agent execution and export sections, then run the following cell. It creates seven JSON files matching the frontend's expected schema.

```python
import numpy as np
from pathlib import Path

EXPORT_DIR = Path("/content/parkintelligence_export")
EXPORT_DIR.mkdir(parents=True, exist_ok=True)

exports = {
    "latest_segments": latest_predictions,
    "segment_info": segment_info,
    "test_predictions": comparison_df,
    "parking_data": parking_detailed_df,
    "model_metrics": results,
    "recommendations": agent_recommendations,
    "monitoring_summary": monitoring_summary,
}

for name, frame in exports.items():
    export_frame = frame.copy()
    # Pandas to_json serialises timestamps and NaN values safely for JSON.
    export_frame.to_json(
        EXPORT_DIR / f"{name}.json",
        orient="records",
        date_format="iso",
        indent=2,
    )

print("Exported:", sorted(p.name for p in EXPORT_DIR.glob("*.json")))
```

Download those seven files from Colab and copy them into this project's `public/data/` directory. The expected filenames are:

- `latest_segments.json`
- `segment_info.json`
- `test_predictions.json`
- `parking_data.json`
- `model_metrics.json`
- `recommendations.json`
- `monitoring_summary.json`

**Do not commit private or sensitive data.** The Seattle open-data sample is public, but review the exported contents before publishing.

## 2. Run locally in VS Code

Install Node.js 20 or newer, open this folder in VS Code, then run:

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (usually `http://localhost:5173`).

Before deploying, run:

```bash
npm run build
npm run preview
```

## 3. Push to GitHub

Create an empty GitHub repository (for example, `ParkIntelligence`), then run in this folder:

```bash
git init
git add .
git commit -m "Build ParkIntelligence static dashboard"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/ParkIntelligence.git
git push -u origin main
```

Replace `YOUR_USERNAME` with your GitHub username. If Git is already configured, use the existing repository instead of running `git init` again.

## 4. Enable GitHub Pages

1. Open the GitHub repository.
2. Go to **Settings → Pages**.
3. Under **Build and deployment → Source**, select **GitHub Actions**.
4. Push to `main` or manually run the workflow from the **Actions** tab.
5. When the workflow succeeds, open the published URL shown in the Pages deployment.

The included workflow builds `dist/` and publishes it to GitHub Pages. Vite's `base: './'` setting makes assets resolve correctly under a repository subpath.

## Dashboard sections

1. **Overview:** project KPIs, forecast snapshot, model comparison, and leading recommendations.
2. **Prediction Agent:** latest segment predictions and feature explanation.
3. **Recommendation Agent:** area filter, ranked segments, available-space estimates and occupancy rates.
4. **Monitoring Agent:** MAE/RMSE, actual-versus-predicted chart, segment status.
5. **Agent Workflow:** clickable six-stage pipeline and explanations of each agent.
6. **Dataset Explorer:** searchable records and capacity-violation review.

## Important project limitations

- This is a historical snapshot, not a live parking availability service.
- The browser displays predictions exported from Colab; it does not execute the Random Forest model or retrain it.
- Recommendation ranking uses predicted occupancy rate only. It does not account for driver location, route distance, travel time, or parking price.
- Monitoring is retrospective; there is no live alerting, drift detection, or automatic retraining.
- The notebook's persistence baseline may outperform Random Forest. Present the measured results honestly.
- The frontend intentionally shows a missing-data message until the seven JSON exports are added.

## Data size note

`parking_data.json` contains the detailed sample and can increase repository and browser load time. If the dashboard feels slow, export a reduced explorer sample or split the file into smaller date/segment chunks and load them on demand. Do not remove test observations needed by the Monitoring Agent.
