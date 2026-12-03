import numpy as np
import pandas as pd
import plotly.graph_objects as go
import streamlit as st
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, mean_absolute_percentage_error

# ---------------------------------------------------------
# Page Setup
# ---------------------------------------------------------
st.set_page_config(
    page_title="FMCG Demand Forecasting & Inventory Optimization",
    page_icon="📦",
    layout="wide",
)

st.title("Machine Learning Based Demand Forecasting and Inventory Optimization")
st.caption("Simple FMCG Inventory Planner — Ready for Streamlit Cloud")


# ---------------------------------------------------------
# Sample FMCG Dataset Generator (used if no CSV is uploaded)
# ---------------------------------------------------------
@st.cache_data
def generate_sample_fmcg_data() -> pd.DataFrame:
    np.random.seed(42)
    dates = pd.date_range(end=pd.Timestamp.today().normalize(), periods=120, freq="D")

    skus = [
        {
            "sku": "MILK-1L-UHT",
            "product_name": "Fresh UHT Milk 1L",
            "category": "Dairy",
            "base_demand": 145,
            "trend": 0.25,
            "weekend_boost": 1.18,
            "unit_cost": 1.40,
            "current_stock": 620,
            "lead_time_days": 4,
        },
        {
            "sku": "COLA-500ML",
            "product_name": "Sparkling Cola 500ml",
            "category": "Beverages",
            "base_demand": 210,
            "trend": 0.35,
            "weekend_boost": 1.32,
            "unit_cost": 0.65,
            "current_stock": 1850,
            "lead_time_days": 5,
        },
        {
            "sku": "CHIPS-150G",
            "product_name": "Classic Salted Chips 150g",
            "category": "Snacks",
            "base_demand": 120,
            "trend": 0.15,
            "weekend_boost": 1.28,
            "unit_cost": 0.90,
            "current_stock": 410,
            "lead_time_days": 6,
        },
        {
            "sku": "SOAP-3PACK",
            "product_name": "Herbal Bath Soap 3-Pack",
            "category": "Personal Care",
            "base_demand": 85,
            "trend": 0.10,
            "weekend_boost": 1.10,
            "unit_cost": 1.85,
            "current_stock": 940,
            "lead_time_days": 7,
        },
        {
            "sku": "DETERGENT-2KG",
            "product_name": "Laundry Detergent 2kg",
            "category": "Household",
            "base_demand": 68,
            "trend": 0.12,
            "weekend_boost": 1.15,
            "unit_cost": 3.20,
            "current_stock": 210,
            "lead_time_days": 7,
        },
    ]

    rows = []
    for item in skus:
        for idx, d in enumerate(dates):
            is_weekend = 1 if d.dayofweek in (4, 5, 6) else 0
            seasonal = 1.0 + 0.08 * np.sin(2 * np.pi * idx / 30.0)
            noise = np.random.normal(0, item["base_demand"] * 0.09)
            sales = max(
                5,
                int(
                    round(
                        (item["base_demand"] + item["trend"] * idx)
                        * seasonal
                        * (item["weekend_boost"] if is_weekend else 1.0)
                        + noise
                    )
                ),
            )
            rows.append(
                {
                    "date": d.strftime("%Y-%m-%d"),
                    "sku": item["sku"],
                    "product_name": item["product_name"],
                    "category": item["category"],
                    "sales": sales,
                    "unit_cost": item["unit_cost"],
                    "current_stock": item["current_stock"],
                    "lead_time_days": item["lead_time_days"],
                }
            )
    return pd.DataFrame(rows)


# ---------------------------------------------------------
# Feature Engineering & ML Forecasting
# ---------------------------------------------------------
def build_features(df_sku: pd.DataFrame) -> pd.DataFrame:
    data = df_sku.sort_values("date").copy().reset_index(drop=True)
    data["day_idx"] = np.arange(len(data))
    data["dayofweek"] = data["date"].dt.dayofweek
    data["is_weekend"] = data["dayofweek"].isin([4, 5, 6]).astype(int)
    data["sin_month"] = np.sin(2 * np.pi * data["day_idx"] / 30.0)
    data["cos_month"] = np.cos(2 * np.pi * data["day_idx"] / 30.0)
    return data


def forecast_sku(
    df_sku: pd.DataFrame,
    horizon_days: int,
    model_name: str,
    service_level_z: float,
    ordering_cost: float,
    holding_rate: float,
):
    data = build_features(df_sku)
    feature_cols = ["day_idx", "dayofweek", "is_weekend", "sin_month", "cos_month"]

    X = data[feature_cols]
    y = data["sales"].values

    # Train/test split on last 14 days for honest accuracy check
    split_idx = max(14, len(data) - 14)
    X_train, X_test = X.iloc[:split_idx], X.iloc[split_idx:]
    y_train, y_test = y[:split_idx], y[split_idx:]

    if model_name == "Random Forest":
        model = RandomForestRegressor(n_estimators=120, max_depth=8, random_state=42)
        model.fit(X_train, y_train)
        test_pred = model.predict(X_test)
        model.fit(X, y)
    elif model_name == "Linear Regression":
        model = LinearRegression()
        model.fit(X_train, y_train)
        test_pred = model.predict(X_test)
        model.fit(X, y)
    else:
        # 7-Day Moving Average baseline
        ma_val = float(np.mean(y_train[-7:]))
        test_pred = np.full(len(y_test), ma_val)
        model = None

    mae = float(mean_absolute_error(y_test, test_pred)) if len(y_test) > 0 else 0.0
    mape = float(mean_absolute_percentage_error(y_test, test_pred) * 100) if len(y_test) > 0 else 0.0

    # Generate future dates & predictions
    last_date = data["date"].max()
    future_dates = pd.date_range(start=last_date + pd.Timedelta(days=1), periods=horizon_days, freq="D")
    start_idx = len(data)
    future_df = pd.DataFrame({"date": future_dates})
    future_df["day_idx"] = np.arange(start_idx, start_idx + horizon_days)
    future_df["dayofweek"] = future_df["date"].dt.dayofweek
    future_df["is_weekend"] = future_df["dayofweek"].isin([4, 5, 6]).astype(int)
    future_df["sin_month"] = np.sin(2 * np.pi * future_df["day_idx"] / 30.0)
    future_df["cos_month"] = np.cos(2 * np.pi * future_df["day_idx"] / 30.0)

    if model is not None:
        future_sales = np.maximum(0, model.predict(future_df[feature_cols]))
    else:
        future_sales = np.full(horizon_days, float(np.mean(y[-7:])))

    future_df["forecast"] = np.round(future_sales, 1)

    # Inventory Optimization Math
    avg_daily_demand = float(np.mean(future_sales))
    demand_std = float(np.std(y[-30:])) if len(y) >= 7 else float(np.std(y))
    lead_time = float(data["lead_time_days"].iloc[-1])
    current_stock = float(data["current_stock"].iloc[-1])
    unit_cost = float(data["unit_cost"].iloc[-1])

    safety_stock = service_level_z * demand_std * np.sqrt(max(1.0, lead_time))
    reorder_point = (avg_daily_demand * lead_time) + safety_stock

    annual_demand = avg_daily_demand * 365.0
    holding_cost_per_unit = max(0.05, unit_cost * holding_rate)
    eoq = np.sqrt((2.0 * annual_demand * ordering_cost) / holding_cost_per_unit)

    forecast_total = float(np.sum(future_sales))
    days_of_cover = current_stock / max(0.1, avg_daily_demand)

    if current_stock <= reorder_point:
        status = "Reorder Now"
    elif current_stock <= reorder_point * 1.25:
        status = "Low Stock"
    elif days_of_cover > horizon_days * 2.2:
        status = "Overstock"
    else:
        status = "Optimal"

    recommended_order = max(0, int(round(eoq))) if status in ("Reorder Now", "Low Stock") else 0

    return {
        "history": data,
        "future": future_df,
        "mae": round(mae, 1),
        "mape": round(mape, 1),
        "avg_daily_demand": round(avg_daily_demand, 1),
        "forecast_total": int(round(forecast_total)),
        "current_stock": int(round(current_stock)),
        "lead_time_days": int(round(lead_time)),
        "safety_stock": int(round(safety_stock)),
        "reorder_point": int(round(reorder_point)),
        "eoq": int(round(eoq)),
        "days_of_cover": round(days_of_cover, 1),
        "recommended_order": recommended_order,
        "status": status,
    }


# ---------------------------------------------------------
# Sidebar Controls
# ---------------------------------------------------------
with st.sidebar:
    st.header("1. Upload FMCG Data")
    uploaded_file = st.file_uploader("Upload CSV file", type=["csv"])
    st.caption(
        "Required columns: date, sku, sales. Optional: product_name, category, current_stock, lead_time_days, unit_cost."
    )

    st.header("2. ML & Inventory Settings")
    model_choice = st.selectbox(
        "Forecasting Model",
        ["Random Forest", "Linear Regression", "7-Day Moving Average"],
        index=0,
    )
    horizon_days = st.slider("Forecast Horizon (Days)", min_value=7, max_value=60, value=30, step=1)
    service_level_label = st.selectbox(
        "Target Service Level",
        ["90% (Z = 1.28)", "95% (Z = 1.65)", "99% (Z = 2.33)"],
        index=1,
    )
    z_map = {"90% (Z = 1.28)": 1.28, "95% (Z = 1.65)": 1.65, "99% (Z = 2.33)": 2.33}
    service_z = z_map[service_level_label]

    ordering_cost = st.number_input("Ordering Cost per PO ($)", min_value=10.0, max_value=500.0, value=45.0, step=5.0)
    holding_rate = st.slider("Annual Holding Cost (% of Unit Cost)", min_value=10, max_value=40, value=20, step=5) / 100.0

# ---------------------------------------------------------
# Load & Validate Data
# ---------------------------------------------------------
if uploaded_file is not None:
    df = pd.read_csv(uploaded_file)
else:
    df = generate_sample_fmcg_data()

df.columns = [c.strip().lower() for c in df.columns]
if not {"date", "sku", "sales"}.issubset(df.columns):
    st.error("CSV must contain at least `date`, `sku`, and `sales` columns.")
    st.stop()

df["date"] = pd.to_datetime(df["date"])
if "product_name" not in df.columns:
    df["product_name"] = df["sku"]
if "category" not in df.columns:
    df["category"] = "FMCG"
if "current_stock" not in df.columns:
    df["current_stock"] = 300
if "lead_time_days" not in df.columns:
    df["lead_time_days"] = 5
if "unit_cost" not in df.columns:
    df["unit_cost"] = 1.50

# Run forecast for every SKU
all_results = {}
summary_rows = []
for sku_id, group in df.groupby("sku"):
    res = forecast_sku(group, horizon_days, model_choice, service_z, ordering_cost, holding_rate)
    all_results[sku_id] = res
    summary_rows.append(
        {
            "SKU": sku_id,
            "Product": group["product_name"].iloc[-1],
            "Category": group["category"].iloc[-1],
            "Current Stock": res["current_stock"],
            "Avg Daily Demand": res["avg_daily_demand"],
            f"{horizon_days}d Forecast": res["forecast_total"],
            "Safety Stock": res["safety_stock"],
            "Reorder Point": res["reorder_point"],
            "EOQ (Units)": res["eoq"],
            "Recommended Order": res["recommended_order"],
            "Days Cover": res["days_of_cover"],
            "Status": res["status"],
        }
    )

summary_df = pd.DataFrame(summary_rows)

# ---------------------------------------------------------
# Top KPI Summary
# ---------------------------------------------------------
col1, col2, col3, col4 = st.columns(4)
col1.metric("Total SKUs Tracked", len(summary_df))
col2.metric(f"Total {horizon_days}d Forecast", f"{summary_df[f'{horizon_days}d Forecast'].sum():,} units")
col3.metric("SKUs Needing Reorder", int((summary_df["Status"].isin(["Reorder Now", "Low Stock"])).sum()))
col4.metric("Recommended Order Qty", f"{summary_df['Recommended Order'].sum():,} units")

st.divider()

# ---------------------------------------------------------
# SKU Deep-Dive Chart
# ---------------------------------------------------------
selected_sku = st.selectbox("Select SKU to Inspect Forecast & Reorder Level", list(all_results.keys()))
sku_res = all_results[selected_sku]

m1, m2, m3, m4, m5 = st.columns(5)
m1.metric("Current Stock", f"{sku_res['current_stock']:,}")
m2.metric("Reorder Point", f"{sku_res['reorder_point']:,}")
m3.metric("Safety Stock", f"{sku_res['safety_stock']:,}")
m4.metric("Optimal Order (EOQ)", f"{sku_res['eoq']:,}")
m5.metric("Validation MAPE", f"{sku_res['mape']}%")

fig = go.Figure()
fig.add_trace(
    go.Scatter(
        x=sku_res["history"]["date"],
        y=sku_res["history"]["sales"],
        mode="lines",
        name="Historical Sales",
        line=dict(color="#1E293B", width=2),
    )
)
fig.add_trace(
    go.Scatter(
        x=sku_res["future"]["date"],
        y=sku_res["future"]["forecast"],
        mode="lines+markers",
        name=f"{model_choice} Forecast",
        line=dict(color="#0F766E", width=2.5, dash="dash"),
    )
)
fig.add_hline(
    y=sku_res["avg_daily_demand"],
    line_dash="dot",
    line_color="#D97706",
    annotation_text=f"Avg Forecast: {sku_res['avg_daily_demand']} units/day",
)
fig.update_layout(
    title=f"Daily Demand Forecast — {selected_sku}",
    xaxis_title="Date",
    yaxis_title="Units Sold / Day",
    height=400,
    margin=dict(l=20, r=20, t=50, b=20),
    legend=dict(orientation="h", yanchor="bottom", y=1.02, xanchor="right", x=1),
)
st.plotly_chart(fig, use_container_width=True)

# ---------------------------------------------------------
# Replenishment Action Table & CSV Download
# ---------------------------------------------------------
st.subheader("Inventory Replenishment Plan")
st.dataframe(summary_df, use_container_width=True, hide_index=True)

csv_bytes = summary_df.to_csv(index=False).encode("utf-8")
st.download_button(
    label="Download Replenishment Plan (CSV)",
    data=csv_bytes,
    file_name="fmcg_replenishment_plan.csv",
    mime="text/csv",
)
