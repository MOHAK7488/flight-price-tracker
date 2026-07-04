"""
Thin client for Meta's WhatsApp Cloud API.

Docs: https://developers.facebook.com/docs/whatsapp/cloud-api

Sends a pre-approved message TEMPLATE (not free-form text) because this
script sends messages proactively, outside any 24-hour customer-service
window - the Cloud API requires an approved template for that. See the
README for how to create and get the "flight_price_alert" template approved.

GRAPH_API_VERSION below was current as of early 2026. Graph API versions get
retired on a rolling schedule, so if calls start failing with a version
error, check https://developers.facebook.com/docs/graph-api/changelog
and bump this string.
"""

from __future__ import annotations

import requests

GRAPH_API_VERSION = "v21.0"
_REQUEST_TIMEOUT = 20


def send_price_alert(
    phone_number_id: str,
    access_token: str,
    to_number: str,
    template_name: str,
    route_text: str,
    fare_text: str,
    threshold_text: str,
) -> dict:
    """
    Send the flight_price_alert template with three body variables:
    {{1}} = route ("BLR -> DEL"), {{2}} = current fare, {{3}} = your threshold.

    to_number must be the full number with country code and no leading
    '+' or '0', e.g. "919876543210" for an Indian mobile number.
    """
    url = f"https://graph.facebook.com/{GRAPH_API_VERSION}/{phone_number_id}/messages"
    payload = {
        "messaging_product": "whatsapp",
        "to": to_number,
        "type": "template",
        "template": {
            "name": template_name,
            "language": {"code": "en"},
            "components": [
                {
                    "type": "body",
                    "parameters": [
                        {"type": "text", "text": route_text},
                        {"type": "text", "text": fare_text},
                        {"type": "text", "text": threshold_text},
                    ],
                }
            ],
        },
    }
    resp = requests.post(
        url,
        headers={
            "Authorization": f"Bearer {access_token}",
            "Content-Type": "application/json",
        },
        json=payload,
        timeout=_REQUEST_TIMEOUT,
    )
    resp.raise_for_status()
    return resp.json()
