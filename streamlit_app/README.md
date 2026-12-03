# Machine Learning Based Demand Forecasting and Inventory Optimization

A simple, production-ready **Streamlit** inventory planner built for the **FMCG industry**, designed for 1-click deployment on **Streamlit Community Cloud**.

## Quick Deploy to Streamlit Cloud

1. Push the `streamlit_app/` folder contents (`app.py` and `requirements.txt`) to a GitHub repository.
2. Go to [share.streamlit.io](https://share.streamlit.io) and sign in with GitHub.
3. Click **New app**, select your repository and branch, and set **Main file path** to `app.py` (or `streamlit_app/app.py`).
4. Click **Deploy**.

## Run Locally

```bash
pip install -r requirements.txt
streamlit run app.py
```

## CSV Upload Format

Required columns:
- `date` (`YYYY-MM-DD`)
- `sku` (SKU code)
- `sales` (daily units sold)

Optional columns:
- `product_name`
- `category`
- `current_stock`
- `lead_time_days`
- `unit_cost`
