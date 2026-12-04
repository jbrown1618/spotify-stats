from datetime import date

from data.repository import DataRepository
from routes.utils import to_json


def rolling_rankings_payload(entity, args, filters):
    if entity not in ("tracks", "artists"):
        return {"error": "Rankings are available for tracks and artists only."}, 400

    try:
        start = date.fromisoformat(args.get("start_date", ""))
        end = date.fromisoformat(args.get("end_date", ""))
    except ValueError:
        return {"error": "Start and end dates must be valid ISO dates."}, 400
    if start >= end:
        return {"error": "Start date must be before end date."}, 400

    rows = DataRepository().rolling_rankings(filters, entity, start, end)
    return {
        "start_date": start.isoformat(),
        "end_date": end.isoformat(),
        "items": to_json(rows),
    }
