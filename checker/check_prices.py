"""
Entry point run by .github/workflows/check-prices.yml on a cron schedule.

For every active route in Supabase:
  1. Look up the cheapest current fare via Amadeus.
  2. Write it back to the row (last_checked_price/last_checked_at) so the
     website always shows a fresh number.
  3. If the fare is at or below the route's threshold AND we haven't
     already alerted at this-or-a-lower price, send a WhatsApp alert and
     record it (last_alerted_price/last_alerted_at).

The "haven't already alerted at this-or-a-lower price" rule is the dedupe
logic - it stops you getting the same alert every few hours once a fare
drops below target, but still notifies you again if it drops further.
Resetting last_alerted_price to null on a route (via the website, or
directly in Supabase) makes it eligible to alert again at the same price.
"""

from __future__ import annotations

import os
import sys
from datetime import datetime, timezone

from supabase import create_client

from amadeus_client import get_access_token, get_cheapest_fare
from whatsapp_client import send_price_alert


def env(name: str) -> str:
    value = os.environ.get(name)
    if not value:
        print(f"Missing required environment variable: {name}", file=sys.stderr)
        sys.exit(1)
    return value


def main() -> None:
    supabase_url = env("SUPABASE_URL")
    supabase_service_key = env("SUPABASE_SERVICE_KEY")
    amadeus_client_id = env("AMADEUS_CLIENT_ID")
    amadeus_client_secret = env("AMADEUS_CLIENT_SECRET")
    wa_phone_number_id = env("WHATSAPP_PHONE_NUMBER_ID")
    wa_access_token = env("WHATSAPP_ACCESS_TOKEN")
    wa_to_number = env("WHATSAPP_TO_NUMBER")
    wa_template_name = os.environ.get("WHATSAPP_TEMPLATE_NAME", "flight_price_alert")

    supabase = create_client(supabase_url, supabase_service_key)

    routes = (
        supabase.table("routes")
        .select("*")
        .eq("active", True)
        .execute()
        .data
    )

    if not routes:
        print("No active routes to check.")
        return

    token = get_access_token(amadeus_client_id, amadeus_client_secret)
    now = datetime.now(timezone.utc).isoformat()

    for route in routes:
        label = f"{route['origin']} -> {route['destination']} on {route['depart_date']}"
        try:
            price = get_cheapest_fare(
                token,
                route["origin"],
                route["destination"],
                route["depart_date"],
                route.get("return_date"),
                route.get("currency", "INR"),
            )
        except Exception as exc:  # noqa: BLE001 - log and keep checking other routes
            print(f"[error] {label}: {exc}")
            continue

        if price is None:
            print(f"[no offers] {label}")
            supabase.table("routes").update({"last_checked_at": now}).eq(
                "id", route["id"]
            ).execute()
            continue

        print(f"[checked] {label}: {route.get('currency', 'INR')} {price}")
        update = {"last_checked_price": price, "last_checked_at": now}

        threshold = float(route["threshold_price"])
        if price <= threshold:
            last_alerted_price = route.get("last_alerted_price")
            already_alerted_at_this_price = (
                last_alerted_price is not None and price >= float(last_alerted_price)
            )
            if not already_alerted_at_this_price:
                currency = route.get("currency", "INR")
                try:
                    send_price_alert(
                        wa_phone_number_id,
                        wa_access_token,
                        wa_to_number,
                        wa_template_name,
                        route_text=f"{route['origin']} \u2192 {route['destination']}",
                        fare_text=f"{currency} {price:,.0f}",
                        threshold_text=f"{currency} {threshold:,.0f}",
                    )
                    update["last_alerted_price"] = price
                    update["last_alerted_at"] = now
                    print(f"[alert sent] {label} at {currency} {price}")
                except Exception as exc:  # noqa: BLE001
                    print(f"[alert failed] {label}: {exc}")

        supabase.table("routes").update(update).eq("id", route["id"]).execute()


if __name__ == "__main__":
    main()
