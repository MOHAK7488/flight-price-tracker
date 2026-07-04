"""
Thin client for the Amadeus Self-Service Flight Offers Search API.

Docs: https://developers.amadeus.com/self-service/category/flights/api-doc/flight-offers-search
NOTE: Amadeus API versions and quota limits change over time - if this stops
working, check the current docs above before assuming the code is wrong.

This uses the TEST environment (test.api.amadeus.com), which is what
self-service free-tier keys authenticate against. Test-env data is a subset
of real fares and may not cover every route/date combination - if a route
you care about consistently returns no data, that's the most likely reason.
"""

from __future__ import annotations

import requests

AMADEUS_BASE_URL = "https://test.api.amadeus.com"
TOKEN_URL = f"{AMADEUS_BASE_URL}/v1/security/oauth2/token"
FLIGHT_OFFERS_URL = f"{AMADEUS_BASE_URL}/v2/shopping/flight-offers"

_REQUEST_TIMEOUT = 20


def get_access_token(client_id: str, client_secret: str) -> str:
    """Exchange client credentials for a short-lived OAuth2 access token."""
    resp = requests.post(
        TOKEN_URL,
        data={
            "grant_type": "client_credentials",
            "client_id": client_id,
            "client_secret": client_secret,
        },
        timeout=_REQUEST_TIMEOUT,
    )
    resp.raise_for_status()
    return resp.json()["access_token"]


def get_cheapest_fare(
    token: str,
    origin: str,
    destination: str,
    depart_date: str,
    return_date: str | None = None,
    currency: str = "INR",
    max_results: int = 5,
) -> float | None:
    """
    Return the cheapest total fare (as a float) for the given route/date,
    or None if no offers were found.

    origin/destination: 3-letter IATA airport codes, e.g. "BLR", "DEL"
    depart_date/return_date: "YYYY-MM-DD"
    """
    params = {
        "originLocationCode": origin,
        "destinationLocationCode": destination,
        "departureDate": depart_date,
        "adults": 1,
        "currencyCode": currency,
        "max": max_results,
    }
    if return_date:
        params["returnDate"] = return_date

    resp = requests.get(
        FLIGHT_OFFERS_URL,
        headers={"Authorization": f"Bearer {token}"},
        params=params,
        timeout=_REQUEST_TIMEOUT,
    )
    resp.raise_for_status()
    offers = resp.json().get("data", [])
    if not offers:
        return None

    cheapest = min(offers, key=lambda o: float(o["price"]["total"]))
    return float(cheapest["price"]["total"])
